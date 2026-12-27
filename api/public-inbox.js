function sendJson(res, status, data) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");

  return res.status(status).json(data);
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");

    return sendJson(res, 405, {
      success: false,
      error: "Method not allowed.",
    });
  }

  const slug = typeof req.query?.slug === "string" ? req.query.slug.trim() : "";

  if (!/^[a-z0-9-]{3,40}$/.test(slug)) {
    return sendJson(res, 400, {
      success: false,
      error: "Invalid inbox link.",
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

  const endpoint =
    `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/public-inbox` +
    `?slug=${encodeURIComponent(slug)}`;

  let upstream;

  try {
    upstream = await fetch(endpoint, {
      method: "GET",
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${publishableKey}`,
        "x-spillr-proxy-secret": proxySecret,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
  } catch (error) {
    console.error("[Spillr public-inbox] Network error", {
      name: error?.name,
      message: error?.message,
      causeCode: error?.cause?.code,
    });

    return sendJson(res, 502, {
      success: false,
      error: "Unable to reach the inbox service.",
    });
  }

  let result;

  try {
    result = await upstream.json();
  } catch {
    return sendJson(res, 502, {
      success: false,
      error: "The inbox service returned an invalid response.",
    });
  }

  if (!upstream.ok) {
    return sendJson(res, upstream.status, {
      success: false,
      error:
        typeof result.error === "string"
          ? result.error
          : "Unable to retrieve this inbox.",
    });
  }

  if (
    result.success !== true ||
    typeof result.inbox?.nickname !== "string" ||
    typeof result.inbox?.theme !== "string" ||
    typeof result.inbox?.customPrompt !== "string"
  ) {
    return sendJson(res, 502, {
      success: false,
      error: "The inbox service returned incomplete data.",
    });
  }

  return sendJson(res, 200, result);
}
