import { randomUUID } from "node:crypto";

const MAX_BODY_BYTES = 2048;
const REQUEST_TIMEOUT_MS = 12000;

function getHeader(req, name) {
  const value = req.headers[name.toLowerCase()];

  if (Array.isArray(value)) return value[0] || "";

  return typeof value === "string" ? value : "";
}

function sendJson(res, status, data) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");

  return res.status(status).json(data);
}

function diagnostic(requestId, stage, details = {}) {
  console.info("[Spillr creator-inbox API]", {
    requestId,
    stage,
    ...details,
  });
}

function validateSameOrigin(req) {
  const origin = getHeader(req, "origin") || getHeader(req, "referer");

  const host = getHeader(req, "x-forwarded-host") || getHeader(req, "host");

  const forwardedProto = getHeader(req, "x-forwarded-proto")
    .split(",")[0]
    .trim()
    .toLowerCase();

  const protocol = forwardedProto || (req.socket?.encrypted ? "https" : "http");

  if (!origin || !host) return false;

  if (protocol !== "https" && protocol !== "http") {
    return false;
  }

  try {
    const parsedOrigin = new URL(origin);
    const expectedOrigin = new URL(`${protocol}://${host}`);

    return (
      (parsedOrigin.protocol === "https:" ||
        parsedOrigin.protocol === "http:") &&
      parsedOrigin.origin === expectedOrigin.origin
    );
  } catch {
    return false;
  }
}

function getCookie(req, cookieName) {
  const cookieHeader = getHeader(req, "cookie");

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");

    if (separator < 0) continue;

    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();

    if (name === cookieName) return value;
  }

  return "";
}

function getOwnerToken(req) {
  // Prefer the secure production cookie.
  const secureToken = getCookie(req, "__Host-spillr_session");

  if (secureToken) return secureToken;

  return getCookie(req, "spillr_session");
}

function getRequestBody(req) {
  let body = req.body;

  if (Buffer.isBuffer(body)) {
    body = body.toString("utf8");
  }

  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      return null;
    }
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return null;
  }

  return body;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  const requestId = randomUUID();

  try {
    const method = String(req.method || "").toUpperCase();

    diagnostic(requestId, "request_received", { method });

    if (!["GET", "PATCH", "DELETE"].includes(method)) {
      res.setHeader("Allow", "GET, PATCH, DELETE");

      return sendJson(res, 405, {
        success: false,
        error: "Method not allowed.",
        code: "METHOD_NOT_ALLOWED",
        requestId,
      });
    }

    if (!validateSameOrigin(req)) {
      diagnostic(requestId, "origin_rejected");

      return sendJson(res, 403, {
        success: false,
        error: "Request origin not allowed.",
        code: "ORIGIN_REJECTED",
        requestId,
      });
    }

    const ownerToken = getOwnerToken(req);

    if (!ownerToken || !/^[A-Za-z0-9_-]{43}$/.test(ownerToken)) {
      diagnostic(requestId, "creator_cookie_missing_or_invalid");

      return sendJson(res, 401, {
        success: false,
        error: "Your creator session is missing. Please recover your inbox.",
        code: "SESSION_COOKIE_MISSING",
        requestId,
      });
    }

    let body;

    if (method !== "GET") {
      const contentType = getHeader(req, "content-type").toLowerCase();

      if (!contentType.startsWith("application/json")) {
        return sendJson(res, 415, {
          success: false,
          error: "Content-Type must be application/json.",
          code: "INVALID_CONTENT_TYPE",
          requestId,
        });
      }

      body = getRequestBody(req);

      if (!body) {
        return sendJson(res, 400, {
          success: false,
          error: "Invalid JSON request.",
          code: "INVALID_JSON",
          requestId,
        });
      }

      if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) {
        return sendJson(res, 413, {
          success: false,
          error: "Request body is too large.",
          code: "BODY_TOO_LARGE",
          requestId,
        });
      }

      if (!UUID_PATTERN.test(body.messageId || "")) {
        return sendJson(res, 400, {
          success: false,
          error: "A valid message ID is required.",
          code: "INVALID_MESSAGE_ID",
          requestId,
        });
      }

      if (method === "PATCH" && body.action !== "mark_read") {
        return sendJson(res, 400, {
          success: false,
          error: "Unsupported message action.",
          code: "INVALID_ACTION",
          requestId,
        });
      }
    }

    const supabaseUrl = process.env.SPILLR_SUPABASE_URL;
    const publishableKey = process.env.SPILLR_SUPABASE_PUBLISHABLE_KEY;
    const proxySecret = process.env.SPILLR_PROXY_SECRET;

    if (!supabaseUrl || !publishableKey || !proxySecret) {
      diagnostic(requestId, "server_configuration_missing", {
        supabaseUrl: Boolean(supabaseUrl),
        publishableKey: Boolean(publishableKey),
        proxySecret: Boolean(proxySecret),
      });

      return sendJson(res, 500, {
        success: false,
        error: "Server configuration is incomplete.",
        code: "SERVER_CONFIGURATION_MISSING",
        requestId,
      });
    }

    if (proxySecret.length < 32) {
      diagnostic(requestId, "proxy_secret_invalid");

      return sendJson(res, 500, {
        success: false,
        error: "Server security configuration is invalid.",
        code: "INVALID_SERVER_SECURITY",
        requestId,
      });
    }

    const isSyncRequest = method === "GET" && req.query?.sync === "1";

    const endpoint =
      `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/creator-inbox` +
      (isSyncRequest ? "?sync=1" : "");

    diagnostic(requestId, "upstream_request_starting");

    let upstream;

    try {
      upstream = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          apikey: publishableKey,
          Authorization: `Bearer ${publishableKey}`,
          "x-spillr-proxy-secret": proxySecret,
          "x-spillr-owner-token": ownerToken,
          "x-spillr-request-id": requestId,
        },
        ...(method !== "GET" ? { body: JSON.stringify(body) } : {}),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      const timedOut =
        error?.name === "TimeoutError" || error?.name === "AbortError";

      diagnostic(requestId, "upstream_request_failed", {
        name: error?.name,
        message: error?.message,
        causeCode: error?.cause?.code,
        timedOut,
      });

      return sendJson(res, timedOut ? 504 : 502, {
        success: false,
        error: timedOut
          ? "The creator service took too long to respond."
          : "Unable to reach the creator service.",
        code: timedOut ? "UPSTREAM_TIMEOUT" : "UPSTREAM_NETWORK_ERROR",
        requestId,
      });
    }

    diagnostic(requestId, "upstream_response_received", {
      status: upstream.status,
      ok: upstream.ok,
      contentType: upstream.headers.get("content-type") || "unknown",
    });

    const responseText = await upstream.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch (error) {
      diagnostic(requestId, "upstream_invalid_json", {
        status: upstream.status,
        responseLength: responseText.length,
        parseError: error instanceof Error ? error.message : String(error),
      });

      return sendJson(res, 502, {
        success: false,
        error: "The creator service returned an invalid response.",
        code: "UPSTREAM_INVALID_JSON",
        requestId,
      });
    }

    if (!upstream.ok) {
      diagnostic(requestId, "upstream_rejected_request", {
        status: upstream.status,
        code: result?.code || "UNKNOWN",
        error:
          typeof result?.error === "string"
            ? result.error.slice(0, 180)
            : "Unspecified upstream error",
      });

      return sendJson(res, upstream.status, {
        success: false,
        error:
          typeof result?.error === "string"
            ? result.error
            : "The creator operation failed.",
        code:
          typeof result?.code === "string" ? result.code : "UPSTREAM_REJECTED",
        requestId,
      });
    }

    if (result?.success !== true) {
      diagnostic(requestId, "upstream_success_validation_failed");

      return sendJson(res, 502, {
        success: false,
        error: "The creator service returned an unexpected response.",
        code: "UPSTREAM_RESPONSE_INVALID",
        requestId,
      });
    }

    if (
      method === "GET" &&
      (isSyncRequest
        ? typeof result.sync !== "object" ||
          result.sync === null ||
          typeof result.sync.total !== "number" ||
          typeof result.sync.unread !== "number"
        : typeof result.inbox !== "object" ||
          result.inbox === null ||
          !Array.isArray(result.messages))
    ) {
      diagnostic(requestId, "inbox_response_validation_failed");

      return sendJson(res, 502, {
        success: false,
        error: "The creator service returned incomplete inbox data.",
        code: "INCOMPLETE_INBOX_RESPONSE",
        requestId,
      });
    }

    diagnostic(requestId, "request_completed");

    return sendJson(res, 200, {
      ...result,
      requestId,
    });
  } catch (error) {
    diagnostic(requestId, "unexpected_proxy_exception", {
      name: error?.name || "UnknownError",
      message: String(error?.message || "Unknown error").slice(0, 250),
      causeCode: error?.cause?.code,
    });

    if (res.headersSent) {
      return res.end();
    }

    return sendJson(res, 500, {
      success: false,
      error: "An unexpected creator API error occurred.",
      code: "UNEXPECTED_PROXY_EXCEPTION",
      requestId,
    });
  }
}
