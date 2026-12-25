
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const MAX_MESSAGE_LENGTH = 500;
const MAX_BODY_BYTES = 2048;

const encoder = new TextEncoder();

function jsonResponse(
  data: Record<string, unknown>,
  status = 200,
): Response {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Pragma": "no-cache",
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

async function hmacHex(
  secret: string,
  context: string,
  value: string,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${context}:${value}`),
  );

  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export default {
  fetch: withSupabase(
    { auth: "publishable" },
    async (req, ctx) => {
      if (req.method !== "POST") {
        return jsonResponse(
          { error: "Method not allowed." },
          405,
        );
      }

      // Only the trusted Vercel proxy can call this function.
      const proxySecret = Deno.env.get("SPILLR_PROXY_SECRET");
      const suppliedSecret = req.headers.get(
        "x-spillr-proxy-secret",
      );

      if (
        !proxySecret ||
        proxySecret.length < 32 ||
        !suppliedSecret ||
        !constantTimeEqual(proxySecret, suppliedSecret)
      ) {
        return jsonResponse(
          { error: "Unauthorized request." },
          401,
        );
      }

      const rawBody = await req.text();

      if (encoder.encode(rawBody).byteLength > MAX_BODY_BYTES) {
        return jsonResponse(
          { error: "Request body is too large." },
          413,
        );
      }

      let payload: unknown;

      try {
        payload = JSON.parse(rawBody);
      } catch {
        return jsonResponse(
          { error: "Invalid JSON request." },
          400,
        );
      }

      if (
        typeof payload !== "object" ||
        payload === null ||
        Array.isArray(payload)
      ) {
        return jsonResponse(
          { error: "Invalid request body." },
          400,
        );
      }

      const body = payload as Record<string, unknown>;

      const slug =
        typeof body.slug === "string" ? body.slug.trim() : "";

      const message =
        typeof body.message === "string"
          ? body.message.trim()
          : "";

      if (!/^[a-z0-9-]{3,40}$/.test(slug)) {
        return jsonResponse(
          { error: "Invalid inbox link." },
          400,
        );
      }

      if (
        message.length < 1 ||
        message.length > MAX_MESSAGE_LENGTH
      ) {
        return jsonResponse(
          { error: "Message must contain between 1 and 500 characters." },
          400,
        );
      }

      const serverSecret = Deno.env.get("SPILLR_SERVER_SECRET");

      if (!serverSecret || serverSecret.length < 32) {
        return jsonResponse(
          { error: "Server security configuration is incomplete." },
          500,
        );
      }

      const ip = req.headers
        .get("x-forwarded-for")
        ?.split(",")[0]
        ?.trim();

      if (!ip) {
        return jsonResponse(
          { error: "Unable to validate this request." },
          503,
        );
      }

     
      // Resolve the public inbox.
      console.info("[submit-message] inbox_lookup_started", {
        slug,
      });

      let inbox: { id: string } | null = null;
      let inboxError: {
        code?: string;
        message?: string;
        details?: string;
        hint?: string;
      } | null = null;

      try {
        const result = await ctx.supabaseAdmin
          .from("inboxes")
          .select("id")
          .eq("slug", slug)
          .maybeSingle();

        inbox = result.data;
        inboxError = result.error;

        console.info("[submit-message] inbox_lookup_completed", {
          found: Boolean(inbox),
          error: inboxError
            ? {
                code: inboxError.code,
                message: inboxError.message,
                details: inboxError.details,
                hint: inboxError.hint,
              }
            : null,
        });
      } catch (error) {
        console.error("[submit-message] inbox_lookup_exception", {
          name: error instanceof Error ? error.name : "UnknownError",
          message: error instanceof Error
            ? error.message
            : String(error),
        });

        return jsonResponse(
          { error: "Unable to locate this inbox." },
          500,
        );
      }

      if (inboxError) {
        console.error("[submit-message] inbox_database_error", {
          code: inboxError.code,
          message: inboxError.message,
          details: inboxError.details,
          hint: inboxError.hint,
        });

        return jsonResponse(
          { error: "Unable to locate this inbox." },
          500,
        );
      }

      if (!inbox) {
        console.warn("[submit-message] inbox_not_found", {
          slug,
        });

        return jsonResponse(
          { error: "This Spillr link does not exist." },
          404,
        );
      }


      // Hash the IP before storing anything.
      const ipHash = await hmacHex(
        serverSecret,
        "spillr-message-rate-limit-v1",
        ip,
      );

      const { data: allowed, error: rateLimitError } =
        await ctx.supabaseAdmin.rpc(
          "consume_spillr_message_rate_limit",
          { p_ip_hash: ipHash },
        );

      if (rateLimitError) {
        return jsonResponse(
          { error: "Unable to process your message right now." },
          500,
        );
      }

      if (allowed !== true) {
        return jsonResponse(
          {
            error: "Too many messages. Please try again later.",
            code: "RATE_LIMITED",
          },
          429,
        );
      }

      // Save the anonymous message.
      const { error: insertError } =
        await ctx.supabaseAdmin
          .from("messages")
          .insert({
            inbox_id: inbox.id,
            body: message,
          });

      if (insertError) {
        return jsonResponse(
          { error: "Your message could not be saved. Please retry." },
          500,
        );
      }

      return jsonResponse(
        {
          success: true,
          message: "Your anonymous message has been sent.",
        },
        201,
      );
    },
  ),
};
