
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const encoder = new TextEncoder();
const MAX_BODY_BYTES = 512;
const GRANT_DURATION_MS = 4 * 60 * 60 * 1000;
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

async function getAccess(
  admin: any,
  inboxId: string,
) {
  const { data, error } = await admin.rpc(
    "get_spillr_diamond_access",
    { p_inbox_id: inboxId },
  );

  if (error) {
    throw new Error("ENTITLEMENT_LOOKUP_FAILED");
  }

  const row = Array.isArray(data) ? data[0] : data;

  return {
    hasAccess: row?.has_access === true,
    source: row?.access_source || "none",
    expiresAt: row?.access_expires_at || null,
  };
}

export default {
  fetch: withSupabase(
    { auth: "publishable" },
    async (req, ctx) => {
      const requestId = crypto.randomUUID();
      const method = req.method.toUpperCase();

      if (!["GET", "POST", "DELETE"].includes(method)) {
        return jsonResponse({
          success: false,
          code: "METHOD_NOT_ALLOWED",
          requestId,
        }, 405);
      }

      // Authenticate the trusted Vercel proxy.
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

      // Require an existing creator session.
      const ownerToken =
        req.headers.get("x-spillr-owner-token") || "";

      if (!TOKEN_PATTERN.test(ownerToken)) {
        return jsonResponse({
          success: false,
          code: "INVALID_SESSION",
          requestId,
        }, 401);
      }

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
        return jsonResponse({
          success: false,
          code: "OWNER_LOOKUP_FAILED",
          requestId,
        }, 500);
      }

      if (!lookup.data) {
        return jsonResponse({
          success: false,
          code: "SESSION_EXPIRED",
          requestId,
        }, 401);
      }

      const inboxId = lookup.data.id;

      try {
        // GET: return the current Diamond entitlement.
        if (method === "GET") {
          const access = await getAccess(
            ctx.supabaseAdmin,
            inboxId,
          );

          return jsonResponse({
            success: true,
            access,
            requestId,
          });
        }

        // DELETE: revoke active developer grants.
        if (method === "DELETE") {
          const now = new Date().toISOString();

          const { data, error } = await ctx.supabaseAdmin
            .from("spillr_developer_grants")
            .update({ revoked_at: now })
            .eq("inbox_id", inboxId)
            .is("revoked_at", null)
            .gt("expires_at", now)
            .select("id");

          if (error) {
            throw new Error("GRANT_REVOCATION_FAILED");
          }

          const access = await getAccess(
            ctx.supabaseAdmin,
            inboxId,
          );

          return jsonResponse({
            success: true,
            revokedCount: data?.length ?? 0,
            access,
            requestId,
          });
        }

        // POST: activate a temporary developer grant.
        if (
          Deno.env.get("SPILLR_DEVELOPER_ACCESS_ENABLED")
          !== "true"
        ) {
          return jsonResponse({
            success: false,
            code: "DEVELOPER_ACCESS_DISABLED",
            requestId,
          }, 403);
        }

        const expectedCode =
          Deno.env.get("SPILLR_DEVELOPER_ACCESS_CODE");

        if (!expectedCode || expectedCode.length < 32) {
          throw new Error("DEVELOPER_CONFIGURATION_INVALID");
        }

        const rawBody = await req.text();

        if (
          encoder.encode(rawBody).byteLength >
          MAX_BODY_BYTES
        ) {
          return jsonResponse({
            success: false,
            code: "BODY_TOO_LARGE",
            requestId,
          }, 413);
        }

        let payload: unknown;

        try {
          payload = JSON.parse(rawBody);
        } catch {
          return jsonResponse({
            success: false,
            code: "INVALID_JSON",
            requestId,
          }, 400);
        }

        if (
          typeof payload !== "object" ||
          payload === null ||
          Array.isArray(payload)
        ) {
          return jsonResponse({
            success: false,
            code: "INVALID_BODY",
            requestId,
          }, 400);
        }

        const suppliedCode =
          typeof (payload as Record<string, unknown>).code === "string"
            ? (payload as Record<string, string>).code
            : "";

        if (
          !suppliedCode ||
          !constantTimeEqual(expectedCode, suppliedCode)
        ) {
          return jsonResponse({
            success: false,
            code: "INVALID_DEVELOPER_CODE",
            requestId,
          }, 401);
        }

        const expiresAt = new Date(
          Date.now() + GRANT_DURATION_MS,
        ).toISOString();

        const { data: grant, error: grantError } =
          await ctx.supabaseAdmin
            .from("spillr_developer_grants")
            .insert({
              inbox_id: inboxId,
              expires_at: expiresAt,
            })
            .select("id, granted_at, expires_at")
            .single();

        if (grantError) {
          throw new Error("GRANT_CREATION_FAILED");
        }

        const access = await getAccess(
          ctx.supabaseAdmin,
          inboxId,
        );

        return jsonResponse({
          success: true,
          message: "Temporary developer access activated.",
          grant,
          access,
          requestId,
        });
      } catch (error) {
        console.error("[Spillr developer-access]", {
          requestId,
          error: error instanceof Error
            ? error.message
            : "Unknown error",
        });

        return jsonResponse({
          success: false,
          code: "DEVELOPER_ACCESS_ERROR",
          requestId,
        }, 500);
      }
    },
  ),
};
