import { randomUUID } from "node:crypto";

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

export default async function handler(req, res) {
  const requestId = randomUUID();

  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");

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
      `${supabaseUrl.replace(/\/+$/, "")}` +
      "/functions/v1/claim-diamond-trial";

    let upstream;

    try {
      upstream = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: publishableKey,
          Authorization: `Bearer ${publishableKey}`,
          "x-spillr-proxy-secret": proxySecret,
          "x-spillr-owner-token": ownerToken,
          "x-spillr-request-id": requestId,
        },
        body: "{}",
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
    console.error("[Spillr claim-diamond-trial API]", {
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
