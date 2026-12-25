import { isIP } from "node:net";

const MAX_BODY_BYTES = 2048;
const MAX_MESSAGE_LENGTH = 500;

function getHeader(req, name) {
  const value = req.headers[name.toLowerCase()];

  if (Array.isArray(value)) return value[0] || "";

  return typeof value === "string" ? value : "";
}

function sendJson(res, status, data) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");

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
    const parsed = new URL(origin);

    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      parsed.host.toLowerCase() === host.toLowerCase() &&
      parsed.origin === `${protocol}://${host}`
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
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");

    return sendJson(res, 405, {
      success: false,
      error: "Method not allowed.",
    });
  }

  if (!validateSameOrigin(req)) {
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

  const slug = typeof body.slug === "string" ? body.slug.trim() : "";

  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!/^[a-z0-9-]{3,40}$/.test(slug)) {
    return sendJson(res, 400, {
      success: false,
      error: "Invalid inbox link.",
    });
  }

  if (message.length < 1 || message.length > MAX_MESSAGE_LENGTH) {
    return sendJson(res, 400, {
      success: false,
      error: "Message must contain between 1 and 500 characters.",
    });
  }

  const supabaseUrl = process.env.SPILLR_SUPABASE_URL;
  const publishableKey = process.env.SPILLR_SUPABASE_PUBLISHABLE_KEY;
  const proxySecret = process.env.SPILLR_PROXY_SECRET;

  if (!supabaseUrl || !publishableKey || !proxySecret) {
    return sendJson(res, 500, {
      success: false,
      error: "Server configuration is incomplete.",
    });
  }

  if (proxySecret.length < 32) {
    return sendJson(res, 500, {
      success: false,
      error: "Server security configuration is invalid.",
    });
  }

  const clientIp = getTrustedClientIp(req);

  if (!clientIp) {
    return sendJson(res, 503, {
      success: false,
      error: "Unable to validate this request.",
    });
  }

  const endpoint = `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/submit-message`;

  let upstream;

  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: publishableKey,
        Authorization: `Bearer ${publishableKey}`,
        "x-spillr-proxy-secret": proxySecret,
        "x-forwarded-for": clientIp,
      },
      body: JSON.stringify({ slug, message }),
      cache: "no-store",
    });
  } catch (error) {
    console.error("[Spillr submit-message] Network error", {
      name: error?.name,
      message: error?.message,
      causeCode: error?.cause?.code,
    });

    return sendJson(res, 502, {
      success: false,
      error: "Unable to reach the message service. Please retry.",
    });
  }

  let result;

  try {
    result = await upstream.json();
  } catch {
    return sendJson(res, 502, {
      success: false,
      error: "The message service returned an invalid response.",
    });
  }

  if (!upstream.ok) {
    return sendJson(res, upstream.status, {
      success: false,
      error:
        typeof result.error === "string"
          ? result.error
          : "Message submission failed.",
      ...(typeof result.code === "string" ? { code: result.code } : {}),
    });
  }

  if (result.success !== true) {
    return sendJson(res, 502, {
      success: false,
      error: "Unexpected message service response.",
    });
  }

  return sendJson(res, 201, {
    success: true,
    message: result.message,
  });
}
