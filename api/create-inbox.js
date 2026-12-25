import { isIP } from "node:net";

const MAX_BODY_BYTES = 4096;
const MAX_NICKNAME_LENGTH = 24;
const MAX_PROMPT_LENGTH = 120;

const THEMES = ["wrapped26", "rate26", "before27", "xmas26"];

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
  const origin = getHeader(req, "origin");
  const host = getHeader(req, "x-forwarded-host") || getHeader(req, "host");

  const forwardedProto = getHeader(req, "x-forwarded-proto")
    .split(",")[0]
    .trim();

  const protocol = forwardedProto || (req.socket?.encrypted ? "https" : "http");

  if (!origin || !host) return false;

  try {
    const parsedOrigin = new URL(origin);

    return (
      (parsedOrigin.protocol === "https:" ||
        parsedOrigin.protocol === "http:") &&
      parsedOrigin.host.toLowerCase() === host.toLowerCase() &&
      parsedOrigin.origin === `${protocol}://${host}`
    );
  } catch {
    return false;
  }
}

function getTrustedClientIp(req) {
  const forwarded = getHeader(req, "x-forwarded-for");

  const addresses = forwarded
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  for (let i = addresses.length - 1; i >= 0; i--) {
    if (isIP(addresses[i])) return addresses[i];
  }

  return null;
}

function getRequestBody(req) {
  let body = req.body;

  if (Buffer.isBuffer(body)) body = body.toString("utf8");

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

function diagnostic(stage, details = {}) {
  // Only log explicitly supplied, non-sensitive diagnostic metadata.
  console.info("[Spillr create-inbox]", stage, details);
}

export default async function handler(req, res) {
  try {
    diagnostic("request_received", { method: req.method });

    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");

      return sendJson(res, 405, {
        success: false,
        error: "Method not allowed.",
      });
    }

    if (!validateSameOrigin(req)) {
      diagnostic("origin_rejected");

      return sendJson(res, 403, {
        success: false,
        error: "Request origin not allowed.",
      });
    }

    const contentType = getHeader(req, "content-type").toLowerCase();

    if (!contentType.startsWith("application/json")) {
      return sendJson(res, 415, {
        success: false,
        error: "Content-Type must be application/json.",
      });
    }

    const contentLength = Number(getHeader(req, "content-length") || 0);

    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return sendJson(res, 413, {
        success: false,
        error: "Request body is too large.",
      });
    }

    const body = getRequestBody(req);

    if (!body) {
      return sendJson(res, 400, {
        success: false,
        error: "Invalid JSON request.",
      });
    }

    if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) {
      return sendJson(res, 413, {
        success: false,
        error: "Request body is too large.",
      });
    }

    const nickname =
      typeof body.nickname === "string" ? body.nickname.trim() : "";

    const theme = body.theme;

    const customPrompt =
      typeof body.customPrompt === "string" ? body.customPrompt.trim() : "";

    if (nickname.length < 1 || nickname.length > MAX_NICKNAME_LENGTH) {
      return sendJson(res, 400, {
        success: false,
        error: "Nickname must be between 1 and 24 characters.",
      });
    }

    if (!THEMES.includes(theme)) {
      return sendJson(res, 400, {
        success: false,
        error: "Please select a valid theme.",
      });
    }

    if (customPrompt.length > MAX_PROMPT_LENGTH) {
      return sendJson(res, 400, {
        success: false,
        error: "Your question must not exceed 120 characters.",
      });
    }

    const idempotencyKey = getHeader(req, "idempotency-key");

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(idempotencyKey)) {
      return sendJson(res, 400, {
        success: false,
        error: "A valid request identifier is required.",
      });
    }

    const supabaseUrl = process.env.SPILLR_SUPABASE_URL;
    const publishableKey = process.env.SPILLR_SUPABASE_PUBLISHABLE_KEY;
    const proxySecret = process.env.SPILLR_PROXY_SECRET;

    if (!supabaseUrl || !publishableKey || !proxySecret) {
      diagnostic("server_configuration_missing", {
        supabaseUrl: Boolean(supabaseUrl),
        publishableKey: Boolean(publishableKey),
        proxySecret: Boolean(proxySecret),
      });

      return sendJson(res, 500, {
        success: false,
        error: "Server configuration is incomplete.",
      });
    }

    if (proxySecret.length < 32) {
      diagnostic("proxy_secret_invalid");

      return sendJson(res, 500, {
        success: false,
        error: "Server security configuration is invalid.",
      });
    }

    const clientIp = getTrustedClientIp(req);

    if (!clientIp) {
      diagnostic("client_ip_unavailable");

      return sendJson(res, 503, {
        success: false,
        error: "Unable to validate this request.",
      });
    }

    const endpoint = `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/create-inbox`;

    diagnostic("upstream_request_starting");

    let upstream;

    try {
      upstream = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: publishableKey,
          Authorization: `Bearer ${publishableKey}`,
          "x-spillr-proxy-secret": proxySecret,
          "Idempotency-Key": idempotencyKey,
          "x-forwarded-for": clientIp,
        },
        body: JSON.stringify({
          nickname,
          theme,
          customPrompt,
        }),
        cache: "no-store",
      });
    } catch (error) {
      diagnostic("upstream_network_error", {
        name: error?.name,
        message: error?.message,
        causeName: error?.cause?.name,
        causeCode: error?.cause?.code,
        causeMessage: error?.cause?.message,
      });

      return sendJson(res, 502, {
        success: false,
        error: "Unable to reach the creation service. Please retry.",
      });
    }

    diagnostic("upstream_response_received", {
      status: upstream.status,
      ok: upstream.ok,
      contentType: upstream.headers.get("content-type") || "unknown",
    });

    let result;

    try {
      result = await upstream.json();
    } catch {
      diagnostic("upstream_invalid_json", {
        status: upstream.status,
      });

      return sendJson(res, 502, {
        success: false,
        error: "The creation service returned an invalid response.",
      });
    }

    if (!upstream.ok) {
      diagnostic("upstream_rejected_request", {
        status: upstream.status,
        code: typeof result.code === "string" ? result.code : "none",
        error:
          typeof result.error === "string"
            ? result.error.slice(0, 180)
            : "Unspecified upstream error",
      });

      return sendJson(res, upstream.status, {
        success: false,
        error:
          typeof result.error === "string"
            ? result.error
            : "Inbox creation failed. Please try again.",
        ...(typeof result.code === "string" ? { code: result.code } : {}),
      });
    }

    if (
      result.success !== true ||
      typeof result.ownerToken !== "string" ||
      !/^[A-Za-z0-9_-]{43}$/.test(result.ownerToken) ||
      typeof result.recoveryPin !== "string" ||
      !/^\d{6}$/.test(result.recoveryPin) ||
      typeof result.inbox !== "object" ||
      result.inbox === null ||
      typeof result.inbox.slug !== "string" ||
      typeof result.inbox.nickname !== "string" ||
      typeof result.inbox.theme !== "string" ||
      typeof result.inbox.customPrompt !== "string"
    ) {
      diagnostic("upstream_response_validation_failed");

      return sendJson(res, 502, {
        success: false,
        error: "The creation service returned an incomplete response.",
      });
    }

    const forwardedProto = getHeader(req, "x-forwarded-proto")
      .split(",")[0]
      .trim();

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

    diagnostic("creation_successful");

    return sendJson(res, 201, {
      success: true,
      inbox: result.inbox,
      recoveryPin: result.recoveryPin,
    });
  } catch (error) {
    diagnostic("unexpected_proxy_error", {
      name: error?.name || "UnknownError",
      message: String(error?.message || "Unknown error").slice(0, 250),
    });

    if (res.headersSent) {
      return res.end();
    }

    return sendJson(res, 500, {
      success: false,
      error: "An unexpected server error occurred.",
    });
  }
}
