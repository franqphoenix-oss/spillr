
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const encoder = new TextEncoder();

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

export default {
  fetch: withSupabase(
    { auth: "publishable" },
    async (req, ctx) => {
      if (req.method !== "GET") {
        return jsonResponse(
          {
            success: false,
            error: "Method not allowed.",
          },
          405,
        );
      }

      const expectedSecret = Deno.env.get("SPILLR_PROXY_SECRET");
      const suppliedSecret = req.headers.get(
        "x-spillr-proxy-secret",
      );

      if (
        !expectedSecret ||
        expectedSecret.length < 32 ||
        !suppliedSecret ||
        !constantTimeEqual(expectedSecret, suppliedSecret)
      ) {
        return jsonResponse(
          {
            success: false,
            error: "Unauthorized request.",
          },
          401,
        );
      }

      const slug = new URL(req.url).searchParams.get("slug")?.trim() ?? "";

      if (!/^[a-z0-9-]{3,40}$/.test(slug)) {
        return jsonResponse(
          {
            success: false,
            error: "Invalid inbox link.",
          },
          400,
        );
      }

      const { data, error } = await ctx.supabaseAdmin
        .from("inboxes")
        .select("nickname, theme, custom_prompt")
        .eq("slug", slug)
        .maybeSingle();

      if (error) {
        console.error("[Spillr public-inbox] Database lookup failed", {
          code: error.code,
          message: error.message,
        });

        return jsonResponse(
          {
            success: false,
            error: "Unable to retrieve this Spillr inbox.",
          },
          500,
        );
      }

      if (!data) {
        return jsonResponse(
          {
            success: false,
            error: "This Spillr link does not exist.",
          },
          404,
        );
      }

      return jsonResponse({
        success: true,
        inbox: {
          nickname: data.nickname,
          theme: data.theme,
          customPrompt: data.custom_prompt ?? "",
        },
      });
    },
  ),
};
