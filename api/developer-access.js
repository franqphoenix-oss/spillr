import { randomUUID } from "node:crypto";

const REQUEST_TIMEOUT_MS = 12000;
const MAX_BODY_BYTES = 512;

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

  try {
    const parsedOrigin = new URL(origin);

    return (
      ["https:", "http:"].includes(parsedOrigin.protocol) &&
      parsedOrigin.origin === `${protocol}://${host}`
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
  return (
    getCookie(req, "__Host-spillr_session") || getCookie(req, "spillr_session")
  );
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
    const method = String(req.method || "").toUpperCase();

    if (!["GET", "POST", "DELETE"].includes(method)) {
      res.setHeader("Allow", "GET, POST, DELETE");

      return sendJson(res, 405, {
        success: false,
        code: "METHOD_NOT_ALLOWED",
        requestId,
      });
    }

    if (!validateSameOrigin(req)) {
      return sendJson(res, 403, {
        success: false,
        code: "ORIGIN_REJECTED",
        requestId,
      });
    }

    const ownerToken = getOwnerToken(req);

    if (!/^[A-Za-z0-9_-]{43}$/.test(ownerToken)) {
      return sendJson(res, 401, {
        success: false,
        code: "SESSION_COOKIE_MISSING",
        requestId,
      });
    }

    let body;

    if (method === "POST") {
      const contentType = getHeader(req, "content-type").toLowerCase();

      if (!contentType.startsWith("application/json")) {
        return sendJson(res, 415, {
          success: false,
          code: "INVALID_CONTENT_TYPE",
          requestId,
        });
      }

      body = getRequestBody(req);

      if (!body || typeof body.code !== "string") {
        return sendJson(res, 400, {
          success: false,
          code: "INVALID_BODY",
          requestId,
        });
      }

      if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) {
        return sendJson(res, 413, {
          success: false,
          code: "BODY_TOO_LARGE",
          requestId,
        });
      }

      if (body.code.length < 32 || body.code.length > 256) {
        return sendJson(res, 400, {
          success: false,
          code: "INVALID_DEVELOPER_CODE",
          requestId,
        });
      }
    }

    const supabaseUrl = process.env.SPILLR_SUPABASE_URL;
    const publishableKey = process.env.SPILLR_SUPABASE_PUBLISHABLE_KEY;
    const proxySecret = process.env.SPILLR_PROXY_SECRET;

    if (
      !supabaseUrl ||
      !publishableKey ||
      !proxySecret ||
      proxySecret.length < 32
    ) {
      return sendJson(res, 500, {
        success: false,
        code: "SERVER_CONFIGURATION_MISSING",
        requestId,
      });
    }

    const endpoint =
      `${supabaseUrl.replace(/\/+$/, "")}` + "/functions/v1/developer-access";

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
        ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      return sendJson(res, 502, {
        success: false,
        code: "UPSTREAM_NETWORK_ERROR",
        requestId,
      });
    }

    let result;

    try {
      result = await upstream.json();
    } catch {
      return sendJson(res, 502, {
        success: false,
        code: "UPSTREAM_INVALID_JSON",
        requestId,
      });
    }

    return sendJson(res, upstream.status, {
      ...result,
      requestId,
    });
  } catch (error) {
    console.error("[Spillr developer-access API]", {
      requestId,
      message: error instanceof Error ? error.message : "Unknown error",
    });

    return sendJson(res, 500, {
      success: false,
      code: "UNEXPECTED_PROXY_ERROR",
      requestId,
    });
  }
}
