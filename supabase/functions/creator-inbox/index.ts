
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const encoder = new TextEncoder();

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

function diagnostic(
  requestId: string,
  stage: string,
  details: Record<string, unknown> = {},
) {
  console.info("[Spillr creator-inbox]", {
    requestId,
    stage,
    ...details,
  });
}

function reportDatabaseError(
  requestId: string,
  stage: string,
  error: {
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
  },
) {
  console.error("[Spillr creator-inbox]", {
    requestId,
    stage,
    databaseError: {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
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

async function handleRequest(
  req: Request,
  ctx: {
    supabaseAdmin: any;
  },
): Promise<Response> {
  const requestId =
    req.headers.get("x-spillr-request-id") || crypto.randomUUID();

  const method = req.method.toUpperCase();

  diagnostic(requestId, "request_received", { method });

  if (!["GET", "PATCH", "DELETE"].includes(method)) {
    return jsonResponse(
      {
        success: false,
        error: "Method not allowed.",
        code: "METHOD_NOT_ALLOWED",
        requestId,
      },
      405,
    );
  }

  // Only the trusted Vercel API can call this function.
  const expectedSecret = Deno.env.get("SPILLR_PROXY_SECRET");
  const suppliedSecret = req.headers.get("x-spillr-proxy-secret");

  if (
    !expectedSecret ||
    expectedSecret.length < 32 ||
    !suppliedSecret ||
    !constantTimeEqual(expectedSecret, suppliedSecret)
  ) {
    diagnostic(requestId, "proxy_authentication_failed");

    return jsonResponse(
      {
        success: false,
        error: "Unauthorized request.",
        code: "PROXY_AUTH_FAILED",
        requestId,
      },
      401,
    );
  }

  diagnostic(requestId, "proxy_authenticated");

  // The owner token arrives from Vercel, never directly
  // from frontend JavaScript.
  const ownerToken = req.headers.get("x-spillr-owner-token");

  if (!ownerToken || !TOKEN_PATTERN.test(ownerToken)) {
    diagnostic(requestId, "owner_token_missing_or_invalid");

    return jsonResponse(
      {
        success: false,
        error: "Your creator session is missing or invalid.",
        code: "INVALID_SESSION",
        requestId,
      },
      401,
    );
  }

  let ownerTokenHash: string;

  try {
    ownerTokenHash = await sha256Hex(ownerToken);
    diagnostic(requestId, "owner_token_hash_generated");
  } catch (error) {
    console.error("[Spillr creator-inbox]", {
      requestId,
      stage: "owner_token_hash_failed",
      message: error instanceof Error ? error.message : String(error),
    });

    return jsonResponse(
      {
        success: false,
        error: "Unable to verify your creator session.",
        code: "SESSION_HASH_FAILED",
        requestId,
      },
      500,
    );
  }

  // Resolve the owner using the stored hash.
  // Expired and rotated tokens cannot authenticate.
  diagnostic(requestId, "owner_lookup_started");

  let inbox: any;

  try {
    const result = await ctx.supabaseAdmin
      .from("inboxes")
      .select(
        "id, slug, nickname, theme, custom_prompt, created_at, owner_token_version",
      )
      .eq("owner_token_hash", ownerTokenHash)
      .gt("owner_token_expires_at", new Date().toISOString())
      .maybeSingle();

    if (result.error) {
      reportDatabaseError(
        requestId,
        "owner_lookup_failed",
        result.error,
      );

      return jsonResponse(
        {
          success: false,
          error: "Unable to verify your inbox ownership.",
          code: "OWNER_LOOKUP_FAILED",
          requestId,
        },
        500,
      );
    }

    inbox = result.data;

    diagnostic(requestId, "owner_lookup_completed", {
      found: Boolean(inbox),
    });
  } catch (error) {
    console.error("[Spillr creator-inbox]", {
      requestId,
      stage: "owner_lookup_exception",
      message: error instanceof Error ? error.message : String(error),
    });

    return jsonResponse(
      {
        success: false,
        error: "An error occurred while verifying your session.",
        code: "OWNER_LOOKUP_EXCEPTION",
        requestId,
      },
      500,
    );
  }

  if (!inbox) {
    return jsonResponse(
      {
        success: false,
        error: "Your creator session has expired or is invalid.",
        code: "SESSION_EXPIRED",
        requestId,
      },
      401,
    );
  }

  // All subsequent message operations use this inbox ID.
  // The browser cannot override it.
   if (method === "GET") {
    const url = new URL(req.url);

    if (url.searchParams.get("sync") === "1") {
      try {
        const [totalResult, unreadResult, latestResult] = await Promise.all([
          ctx.supabaseAdmin
            .from("messages")
            .select("id", { count: "exact", head: true })
            .eq("inbox_id", inbox.id),

          ctx.supabaseAdmin
            .from("messages")
            .select("id", { count: "exact", head: true })
            .eq("inbox_id", inbox.id)
            .eq("is_read", false),

          ctx.supabaseAdmin
            .from("messages")
            .select("created_at")
            .eq("inbox_id", inbox.id)
            .order("created_at", { ascending: false })
            .limit(1),
        ]);

        const error =
          totalResult.error ||
          unreadResult.error ||
          latestResult.error;

        if (error) {
          reportDatabaseError(requestId, "inbox_sync_failed", error);

          return jsonResponse({
            success: false,
            error: "Unable to check inbox updates.",
            code: "INBOX_SYNC_FAILED",
            requestId,
          }, 500);
        }

        return jsonResponse({
          success: true,
          requestId,
          sync: {
            total: totalResult.count ?? 0,
            unread: unreadResult.count ?? 0,
            latestCreatedAt: latestResult.data?.[0]?.created_at ?? null,
          },
        });
      } catch (error) {
        console.error("[Spillr creator-inbox]", {
          requestId,
          stage: "inbox_sync_exception",
          message: error instanceof Error ? error.message : String(error),
        });

        return jsonResponse({
          success: false,
          error: "Unable to check inbox updates.",
          code: "INBOX_SYNC_EXCEPTION",
          requestId,
        }, 500);
      }
    }

    diagnostic(requestId, "messages_query_started", {
      inboxId: inbox.id,
    });

    try {
      const result = await ctx.supabaseAdmin
        .from("messages")
        .select("id, body, is_read, created_at")
        .eq("inbox_id", inbox.id)
        .order("created_at", { ascending: false })
        .limit(1000);

      if (result.error) {
        reportDatabaseError(
          requestId,
          "messages_query_failed",
          result.error,
        );

        return jsonResponse({
          success: false,
          error: "Unable to retrieve your messages.",
          code: "MESSAGES_QUERY_FAILED",
          requestId,
        }, 500);
      }

      const messages = result.data ?? [];

      return jsonResponse({
        success: true,
        requestId,
        inbox: {
          id: inbox.id,
          slug: inbox.slug,
          nickname: inbox.nickname,
          theme: inbox.theme,
          customPrompt: inbox.custom_prompt ?? "",
          createdAt: inbox.created_at,
        },
        sync: {
          total: messages.length,
          unread: messages.filter((message: any) => !message.is_read).length,
          latestCreatedAt: messages[0]?.created_at ?? null,
        },
        messages,
      });
    } catch (error) {
      console.error("[Spillr creator-inbox]", {
        requestId,
        stage: "messages_query_exception",
        message: error instanceof Error ? error.message : String(error),
      });

      return jsonResponse({
        success: false,
        error: "An unexpected error occurred while retrieving messages.",
        code: "MESSAGES_QUERY_EXCEPTION",
        requestId,
      }, 500);
    }
  }

    try {
      const result = await ctx.supabaseAdmin
        .from("messages")
        .select("id, body, is_read, created_at")
        .eq("inbox_id", inbox.id)
        .order("created_at", { ascending: false })
        .limit(1000);

      if (result.error) {
        reportDatabaseError(
          requestId,
          "messages_query_failed",
          result.error,
        );

        return jsonResponse(
          {
            success: false,
            error: "Unable to retrieve your messages.",
            code: "MESSAGES_QUERY_FAILED",
            requestId,
          },
          500,
        );
      }

      diagnostic(requestId, "messages_query_completed", {
        count: result.data?.length ?? 0,
      });

      return jsonResponse({
        success: true,
        requestId,
        inbox: {
          id: inbox.id,
          slug: inbox.slug,
          nickname: inbox.nickname,
          theme: inbox.theme,
          customPrompt: inbox.custom_prompt ?? "",
          createdAt: inbox.created_at,
        },
        messages: result.data ?? [],
      });
    } catch (error) {
      console.error("[Spillr creator-inbox]", {
        requestId,
        stage: "messages_query_exception",
        message: error instanceof Error ? error.message : String(error),
      });

      return jsonResponse(
        {
          success: false,
          error: "An unexpected error occurred while retrieving messages.",
          code: "MESSAGES_QUERY_EXCEPTION",
          requestId,
        },
        500,
      );
    }
  }

  // PATCH and DELETE require a JSON message ID.
  let payload: unknown;

  try {
    const rawBody = await req.text();

    if (encoder.encode(rawBody).byteLength > 2048) {
      return jsonResponse(
        {
          success: false,
          error: "Request body is too large.",
          code: "BODY_TOO_LARGE",
          requestId,
        },
        413,
      );
    }

    payload = JSON.parse(rawBody);
  } catch (error) {
    diagnostic(requestId, "request_body_parse_failed", {
      message: error instanceof Error ? error.message : String(error),
    });

    return jsonResponse(
      {
        success: false,
        error: "A valid JSON request body is required.",
        code: "INVALID_JSON",
        requestId,
      },
      400,
    );
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    Array.isArray(payload)
  ) {
    return jsonResponse(
      {
        success: false,
        error: "Invalid request body.",
        code: "INVALID_BODY",
        requestId,
      },
      400,
    );
  }

  const body = payload as Record<string, unknown>;
  const messageId =
    typeof body.messageId === "string" ? body.messageId : "";

  if (!UUID_PATTERN.test(messageId)) {
    return jsonResponse(
      {
        success: false,
        error: "A valid message ID is required.",
        code: "INVALID_MESSAGE_ID",
        requestId,
      },
      400,
    );
  }

  if (method === "PATCH") {
    if (body.action !== "mark_read") {
      return jsonResponse(
        {
          success: false,
          error: "Unsupported message action.",
          code: "INVALID_ACTION",
          requestId,
        },
        400,
      );
    }

    diagnostic(requestId, "mark_read_started", {
      inboxId: inbox.id,
      messageId,
    });

    try {
      const result = await ctx.supabaseAdmin
        .from("messages")
        .update({ is_read: true })
        .eq("id", messageId)
        .eq("inbox_id", inbox.id)
        .select("id, is_read")
        .maybeSingle();

      if (result.error) {
        reportDatabaseError(
          requestId,
          "mark_read_database_failed",
          result.error,
        );

        return jsonResponse(
          {
            success: false,
            error: "Unable to update this message.",
            code: "MARK_READ_FAILED",
            requestId,
          },
          500,
        );
      }

      if (!result.data) {
        return jsonResponse(
          {
            success: false,
            error: "Message not found in your inbox.",
            code: "MESSAGE_NOT_FOUND",
            requestId,
          },
          404,
        );
      }

      diagnostic(requestId, "mark_read_completed", {
        messageId,
      });

      return jsonResponse({
        success: true,
        message: "Message marked as read.",
        messageId,
        is_read: true,
        requestId,
      });
    } catch (error) {
      console.error("[Spillr creator-inbox]", {
        requestId,
        stage: "mark_read_exception",
        message: error instanceof Error ? error.message : String(error),
      });

      return jsonResponse(
        {
          success: false,
          error: "An unexpected error occurred while updating the message.",
          code: "MARK_READ_EXCEPTION",
          requestId,
        },
        500,
      );
    }
  }

  if (method === "DELETE") {
    diagnostic(requestId, "delete_message_started", {
      inboxId: inbox.id,
      messageId,
    });

    try {
      const result = await ctx.supabaseAdmin
        .from("messages")
        .delete()
        .eq("id", messageId)
        .eq("inbox_id", inbox.id)
        .select("id")
        .maybeSingle();

      if (result.error) {
        reportDatabaseError(
          requestId,
          "delete_message_database_failed",
          result.error,
        );

        return jsonResponse(
          {
            success: false,
            error: "Unable to delete this message.",
            code: "DELETE_MESSAGE_FAILED",
            requestId,
          },
          500,
        );
      }

      if (!result.data) {
        return jsonResponse(
          {
            success: false,
            error: "Message not found in your inbox.",
            code: "MESSAGE_NOT_FOUND",
            requestId,
          },
          404,
        );
      }

      diagnostic(requestId, "delete_message_completed", {
        messageId,
      });

      return jsonResponse({
        success: true,
        message: "Message deleted successfully.",
        messageId,
        requestId,
      });
    } catch (error) {
      console.error("[Spillr creator-inbox]", {
        requestId,
        stage: "delete_message_exception",
        message: error instanceof Error ? error.message : String(error),
      });

      return jsonResponse(
        {
          success: false,
          error: "An unexpected error occurred while deleting the message.",
          code: "DELETE_MESSAGE_EXCEPTION",
          requestId,
        },
        500,
      );
    }
  }

  return jsonResponse(
    {
      success: false,
      error: "Unsupported operation.",
      code: "UNSUPPORTED_OPERATION",
      requestId,
    },
    405,
  );
}

export default {
  fetch: withSupabase(
    { auth: "publishable" },
    async (req, ctx) => {
      try {
        return await handleRequest(req, ctx);
      } catch (error) {
        const requestId =
          req.headers.get("x-spillr-request-id") || "unknown";

        console.error("[Spillr creator-inbox]", {
          requestId,
          stage: "unhandled_function_exception",
          name: error instanceof Error ? error.name : "UnknownError",
          message: error instanceof Error ? error.message : String(error),
          stack:
            error instanceof Error
              ? error.stack?.slice(0, 1500)
              : undefined,
        });

        return jsonResponse(
          {
            success: false,
            error: "An unexpected backend error occurred.",
            code: "UNHANDLED_FUNCTION_EXCEPTION",
            requestId,
          },
          500,
        );
      }
    },
  ),
};
