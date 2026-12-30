
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const encoder = new TextEncoder();
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function jsonResponse(
  data: Record<string, unknown>,
  status = 200,
): Response {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      Pragma: "no-cache",
    },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  const left = encoder.encode(a);
  const right = encoder.encode(b);

  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);

  for (let i = 0; i < length; i++) {
    difference |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }

  return difference === 0;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(value),
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export default {
  fetch: withSupabase(
    { auth: "publishable" },
    async (req, ctx) => {
      const requestId = crypto.randomUUID();

      if (req.method !== "POST") {
        return jsonResponse({
          success: false,
          code: "METHOD_NOT_ALLOWED",
          requestId,
        }, 405);
      }

      const expectedProxySecret =
        Deno.env.get("SPILLR_PROXY_SECRET");

      const suppliedProxySecret =
        req.headers.get("x-spillr-proxy-secret");

      if (
        !expectedProxySecret ||
        expectedProxySecret.length < 32 ||
        !suppliedProxySecret ||
        !constantTimeEqual(
          expectedProxySecret,
          suppliedProxySecret,
        )
      ) {
        return jsonResponse({
          success: false,
          code: "PROXY_AUTH_FAILED",
          requestId,
        }, 401);
      }

      const ownerToken =
        req.headers.get("x-spillr-owner-token") || "";

      if (!TOKEN_PATTERN.test(ownerToken)) {
        return jsonResponse({
          success: false,
          code: "INVALID_SESSION",
          requestId,
        }, 401);
      }

      try {
        const ownerTokenHash = await sha256Hex(ownerToken);

        const lookup = await ctx.supabaseAdmin
          .from("inboxes")
          .select("id")
          .eq("owner_token_hash", ownerTokenHash)
          .gt(
            "owner_token_expires_at",
            new Date().toISOString(),
          )
          .maybeSingle();

        if (lookup.error) {
          throw new Error("OWNER_LOOKUP_FAILED");
        }

        if (!lookup.data) {
          return jsonResponse({
            success: false,
            code: "SESSION_EXPIRED",
            requestId,
          }, 401);
        }

        const { data, error } = await ctx.supabaseAdmin.rpc(
          "claim_spillr_diamond_trial",
          {
            p_inbox_id: lookup.data.id,
          },
        );

        if (error) {
          throw new Error("TRIAL_CLAIM_FAILED");
        }

        const result = Array.isArray(data) ? data[0] : data;

        if (!result) {
          throw new Error("TRIAL_RESULT_MISSING");
        }

        const accessResult = await ctx.supabaseAdmin.rpc(
          "get_spillr_diamond_access",
          {
            p_inbox_id: lookup.data.id,
          },
        );

        if (accessResult.error) {
          throw new Error("ENTITLEMENT_LOOKUP_FAILED");
        }

        const accessRow = Array.isArray(accessResult.data)
          ? accessResult.data[0]
          : accessResult.data;

        return jsonResponse({
          success: true,
          claimed: result.claimed_now === true,
          trial: {
            startedAt: result.trial_started_at || null,
            expiresAt: result.trial_expires_at || null,
          },
          access: {
            hasAccess: accessRow?.has_access === true,
            source: accessRow?.access_source || "none",
            expiresAt: accessRow?.access_expires_at || null,
          },
          requestId,
        });
      } catch (error) {
        console.error("[Spillr claim-diamond-trial]", {
          requestId,
          error: error instanceof Error
            ? error.message
            : "Unknown error",
        });

        return jsonResponse({
          success: false,
          code: "TRIAL_CLAIM_FAILED",
          requestId,
        }, 500);
      }
    },
  ),
};
