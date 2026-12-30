import { randomUUID } from "node:crypto";

const MAX_BODY_BYTES = 2048;
const REQUEST_TIMEOUT_MS = 15000;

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

function validateSameOrigin(req) {
  const origin = getHeader(req, "origin") || getHeader(req, "referer");
  const host = getHeader(req, "x-forwarded-host") || getHeader(req, "host");

  const forwardedProto = getHeader(req, "x-forwarded-proto")
    .split(",")[0]
    .trim()
    .toLowerCase();

  const protocol = forwardedProto || (req.socket?.encrypted ? "https" : "http");

  if (!origin || !host) return false;
  if (protocol !== "https" && protocol !== "http") return false;

  try {
    const parsedOrigin = new URL(origin);

    return (
      (parsedOrigin.protocol === "https:" ||
        parsedOrigin.protocol === "http:") &&
      parsedOrigin.origin === `${protocol}://${host}`
    );
  } catch {
    return false;
  }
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

export default async function handler(req, res) {
  const requestId = randomUUID();

  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");

      return sendJson(res, 405, {
        success: false,
        error: "Method not allowed.",
        code: "METHOD_NOT_ALLOWED",
        requestId,
      });
    }

    if (!validateSameOrigin(req)) {
      return sendJson(res, 403, {
        success: false,
        error: "Request origin not allowed.",
        code: "ORIGIN_REJECTED",
        requestId,
      });
    }

    const contentType = getHeader(req, "content-type").toLowerCase();

    if (!contentType.startsWith("application/json")) {
      return sendJson(res, 415, {
        success: false,
        error: "Content-Type must be application/json.",
        code: "INVALID_CONTENT_TYPE",
        requestId,
      });
    }

    const body = getRequestBody(req);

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

    const slug =
      typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";

    const pin = typeof body.pin === "string" ? body.pin.trim() : "";

    if (
      slug.length < 1 ||
      slug.length > 64 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      !/^\d{6}$/.test(pin)
    ) {
      return sendJson(res, 400, {
        success: false,
        error: "Enter a valid inbox link and six-digit PIN.",
        code: "INVALID_RECOVERY_INPUT",
        requestId,
      });
    }

    const supabaseUrl = process.env.SPILLR_SUPABASE_URL;
    const publishableKey = process.env.SPILLR_SUPABASE_PUBLISHABLE_KEY;
    const proxySecret = process.env.SPILLR_PROXY_SECRET;

    if (!supabaseUrl || !publishableKey || !proxySecret) {
      return sendJson(res, 500, {
        success: false,
        error: "Server configuration is incomplete.",
        code: "SERVER_CONFIGURATION_MISSING",
        requestId,
      });
    }

    if (proxySecret.length < 32) {
      return sendJson(res, 500, {
        success: false,
        error: "Server security configuration is invalid.",
        code: "INVALID_SERVER_SECURITY",
        requestId,
      });
    }

    const endpoint = `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/recover-inbox`;

    let upstream;

    try {
      upstream = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: publishableKey,
          Authorization: `Bearer ${publishableKey}`,
          "x-spillr-proxy-secret": proxySecret,
          "x-spillr-request-id": requestId,
        },
        body: JSON.stringify({ slug, pin }),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      const timedOut =
        error?.name === "TimeoutError" || error?.name === "AbortError";

      console.error("[Spillr recover-inbox API]", {
        requestId,
        stage: "upstream_request_failed",
        name: error?.name,
        timedOut,
      });

      return sendJson(res, timedOut ? 504 : 502, {
        success: false,
        error: timedOut
          ? "Recovery service took too long to respond."
          : "Unable to reach the recovery service.",
        code: timedOut ? "UPSTREAM_TIMEOUT" : "UPSTREAM_NETWORK_ERROR",
        requestId,
      });
    }

    let result;

    try {
      result = await upstream.json();
    } catch {
      return sendJson(res, 502, {
        success: false,
        error: "The recovery service returned an invalid response.",
        code: "UPSTREAM_INVALID_JSON",
        requestId,
      });
    }

    if (!upstream.ok) {
      return sendJson(res, upstream.status, {
        success: false,
        error:
          typeof result?.error === "string"
            ? result.error
            : "Inbox recovery failed.",
        code:
          typeof result?.code === "string" ? result.code : "UPSTREAM_REJECTED",
        requestId,
      });
    }

    if (
      result?.success !== true ||
      typeof result.ownerToken !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(result.ownerToken) ||
      typeof result.recoveryPin !== "string" ||
      !/^\d{6}$/.test(result.recoveryPin) ||
      !Number.isInteger(result.ownerTokenVersion)
    ) {
      return sendJson(res, 502, {
        success: false,
        error: "The recovery service returned an incomplete response.",
        code: "UPSTREAM_RESPONSE_INVALID",
        requestId,
      });
    }

    const forwardedProto = getHeader(req, "x-forwarded-proto")
      .split(",")[0]
      .trim()
      .toLowerCase();

    const isSecure =
      forwardedProto === "https" || Boolean(req.socket?.encrypted);

    const cookieName = isSecure ? "__Host-spillr_session" : "spillr_session";

    const cookieParts = [
      `${cookieName}=${result.ownerToken}`,
      "HttpOnly",
      "SameSite=Lax",
      "Path=/",
      "Max-Age=2592000",
    ];

    if (isSecure) cookieParts.push("Secure");

    res.setHeader("Set-Cookie", cookieParts.join("; "));

    // Never expose the raw owner token to the browser.
    return sendJson(res, 200, {
      success: true,
      recoveryPin: result.recoveryPin,
      ownerTokenVersion: result.ownerTokenVersion,
      requestId,
    });
  } catch (error) {
    console.error("[Spillr recover-inbox API]", {
      requestId,
      stage: "unexpected_proxy_error",
      name: error?.name || "UnknownError",
    });

    if (res.headersSent) return res.end();

    return sendJson(res, 500, {
      success: false,
      error: "An unexpected recovery error occurred.",
      code: "UNEXPECTED_PROXY_ERROR",
      requestId,
    });
  }
}
