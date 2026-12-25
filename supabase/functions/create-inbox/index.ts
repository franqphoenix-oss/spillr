
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const MAX_NICKNAME_LENGTH = 24;
const MAX_PROMPT_LENGTH = 120;
const MAX_BODY_LENGTH = 4096;
const PIN_ITERATIONS = 310_000;

const THEMES: Record<string, string> = {
  wrapped26: "Be honest: what was my biggest highlight or L in 2026?",
  rate26: "Rate my 2026 vibes from 1–10 and tell me why (no cap).",
  before27: "Tell me one thing you never had the mind to tell me in 2026.",
  xmas26: "Drop an anonymous Christmas wish, roast, or secret for me.",
};

const encoder = new TextEncoder();

type CreationResponse = {
  success: true;
  inbox: {
    slug: string;
    nickname: string;
    theme: string;
    customPrompt: string;
  };
  recoveryPin: string;
  ownerToken: string;
};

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

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const padded = base64.padEnd(
    Math.ceil(base64.length / 4) * 4,
    "=",
  );

  const binary = atob(padded);

  return Uint8Array.from(
    binary,
    (character) => character.charCodeAt(0),
  );
}

// Constant-time comparison for the proxy authentication secret.
function constantTimeEqual(a: string, b: string): boolean {
  const left = encoder.encode(a);
  const right = encoder.encode(b);

  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);

  for (let i = 0; i < length; i++) {
    difference |=
      (left[i] ?? 0) ^ (right[i] ?? 0);
  }

  return difference === 0;
}

// Rejection sampling avoids modulo bias.
function randomInteger(max: number): number {
  const range = 0x1_0000_0000;
  const limit = Math.floor(range / max) * max;

  while (true) {
    const sample = new Uint32Array(1);
    crypto.getRandomValues(sample);

    if (sample[0] < limit) {
      return sample[0] % max;
    }
  }
}

function generateRecoveryPin(): string {
  return randomInteger(1_000_000)
    .toString()
    .padStart(6, "0");
}

function generateOwnerToken(): string {
  return toBase64Url(randomBytes(32));
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(value),
  );

  return toHex(new Uint8Array(digest));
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

  return toHex(new Uint8Array(signature));
}

async function hashRecoveryPin(
  pin: string,
  serverSecret: string,
): Promise<string> {
  const protectedPin = await hmacHex(
    serverSecret,
    "spillr-pin-v1",
    pin,
  );

  const salt = randomBytes(16);

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(protectedPin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: PIN_ITERATIONS,
      hash: "SHA-256",
    },
    key,
    256,
  );

  return [
    "pbkdf2-hmac-sha256",
    PIN_ITERATIONS.toString(),
    toBase64Url(salt),
    toHex(new Uint8Array(derivedBits)),
  ].join("$");
}

function generateSlug(nickname: string): string {
  const base = nickname
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24)
    .replace(/-+$/g, "") || "spillr";

  return `${base}-${toHex(randomBytes(4))}`;
}

function getRequestIp(req: Request): string | null {
  const forwarded = req.headers.get("x-forwarded-for");

  return (
    req.headers.get("cf-connecting-ip")?.trim() ||
    forwarded?.split(",")[0]?.trim() ||
    null
  );
}

// Derive a dedicated AES-GCM key from the existing server secret.
// Do not rotate SPILLR_SERVER_SECRET while unexpired encrypted
// creation records or existing PIN hashes depend on it.
async function getEncryptionKey(
  serverSecret: string,
): Promise<CryptoKey> {
  const material = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(
      `spillr-creation-response-encryption-v1:${serverSecret}`,
    ),
  );

  return crypto.subtle.importKey(
    "raw",
    material,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

async function encryptResponse(
  response: CreationResponse,
  serverSecret: string,
): Promise<string> {
  const key = await getEncryptionKey(serverSecret);
  const iv = randomBytes(12);

  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      tagLength: 128,
    },
    key,
    encoder.encode(JSON.stringify(response)),
  );

  return [
    "v1",
    toBase64Url(iv),
    toBase64Url(new Uint8Array(encrypted)),
  ].join(".");
}

async function decryptResponse(
  ciphertext: string,
  serverSecret: string,
): Promise<CreationResponse> {
  const parts = ciphertext.split(".");

  if (parts.length !== 3 || parts[0] !== "v1") {
    throw new Error("Invalid encrypted response format");
  }

  const key = await getEncryptionKey(serverSecret);
  const iv = fromBase64Url(parts[1]);
  const encrypted = fromBase64Url(parts[2]);

  if (iv.length !== 12 || encrypted.length < 17) {
    throw new Error("Invalid encrypted response");
  }

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv,
      tagLength: 128,
    },
    key,
    encrypted,
  );

  const parsed: unknown = JSON.parse(
    new TextDecoder().decode(decrypted),
  );

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("success" in parsed) ||
    parsed.success !== true ||
    !("inbox" in parsed) ||
    !("recoveryPin" in parsed) ||
    !("ownerToken" in parsed)
  ) {
    throw new Error("Invalid decrypted response");
  }

  return parsed as CreationResponse;
}

function isValidIdempotencyKey(value: string | null): value is string {
  return value !== null &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(value);
}

async function replayExistingRequest(
  admin: any,
  keyHash: string,
  requestHash: string,
  serverSecret: string,
): Promise<Response | null> {
  const { data, error } = await admin
    .from("spillr_creation_idempotency")
    .select(
      "request_hash,status,response_ciphertext,expires_at",
    )
    .eq("idempotency_key_hash", keyHash)
    .maybeSingle();

  if (error) {
    throw new Error("Idempotency lookup failed");
  }

  if (!data || new Date(data.expires_at).getTime() <= Date.now()) {
    return null;
  }

  if (data.request_hash !== requestHash) {
    return jsonResponse(
      {
        error: "This request key has already been used for different data.",
        code: "IDEMPOTENCY_CONFLICT",
      },
      409,
    );
  }

  if (data.status === "completed" && data.response_ciphertext) {
    const response = await decryptResponse(
      data.response_ciphertext,
      serverSecret,
    );

    return jsonResponse(response);
  }

  if (data.status === "processing") {
    return jsonResponse(
      {
        error: "This creation request is still processing. Please retry shortly.",
        code: "REQUEST_PROCESSING",
      },
      409,
    );
  }

  return null;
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

      // Only the trusted Vercel API proxy may call this function.
      const proxySecret = Deno.env.get("SPILLR_PROXY_SECRET");
      const suppliedProxySecret = req.headers.get(
        "x-spillr-proxy-secret",
      );

      if (
        !proxySecret ||
        proxySecret.length < 32 ||
        !suppliedProxySecret ||
        !constantTimeEqual(proxySecret, suppliedProxySecret)
      ) {
        return jsonResponse(
          { error: "Unauthorized request." },
          401,
        );
      }

      const idempotencyKey = req.headers.get("idempotency-key");

      if (!isValidIdempotencyKey(idempotencyKey)) {
        return jsonResponse(
          { error: "A valid Idempotency-Key header is required." },
          400,
        );
      }

      const rawBody = await req.text();

      if (encoder.encode(rawBody).byteLength > MAX_BODY_LENGTH) {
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

      if (typeof body.nickname !== "string") {
        return jsonResponse(
          { error: "A nickname is required." },
          400,
        );
      }

      if (
        typeof body.theme !== "string" ||
        !Object.hasOwn(THEMES, body.theme)
      ) {
        return jsonResponse(
          { error: "Please select a valid theme." },
          400,
        );
      }

      if (
        body.customPrompt !== undefined &&
        body.customPrompt !== null &&
        typeof body.customPrompt !== "string"
      ) {
        return jsonResponse(
          { error: "Invalid custom question." },
          400,
        );
      }

      const nickname = body.nickname.trim();

      if (
        nickname.length < 1 ||
        nickname.length > MAX_NICKNAME_LENGTH
      ) {
        return jsonResponse(
          { error: "Nickname must be between 1 and 24 characters." },
          400,
        );
      }

      const suppliedPrompt =
        typeof body.customPrompt === "string"
          ? body.customPrompt.trim()
          : "";

      if (suppliedPrompt.length > MAX_PROMPT_LENGTH) {
        return jsonResponse(
          { error: "Your question must not exceed 120 characters." },
          400,
        );
      }

      const theme = body.theme;
      const customPrompt = suppliedPrompt || THEMES[theme];

      const serverSecret = Deno.env.get("SPILLR_SERVER_SECRET");

      if (!serverSecret || serverSecret.length < 32) {
        return jsonResponse(
          { error: "Server security configuration is incomplete." },
          500,
        );
      }

      // Hash the key and normalized request.
      const idempotencyKeyHash = await sha256Hex(idempotencyKey);

      const requestHash = await sha256Hex(
        JSON.stringify([nickname, theme, customPrompt]),
      );

      // Completed retries return the original credentials without
      // consuming another creation rate-limit attempt.
      try {
        const replay = await replayExistingRequest(
          ctx.supabaseAdmin,
          idempotencyKeyHash,
          requestHash,
          serverSecret,
        );

        if (replay) {
          return replay;
        }
      } catch {
        return jsonResponse(
          { error: "Unable to verify the previous creation request." },
          500,
        );
      }

      const ip = getRequestIp(req);

      if (!ip) {
        return jsonResponse(
          { error: "Unable to validate this request." },
          503,
        );
      }

      const ipHash = await hmacHex(
        serverSecret,
        "spillr-create-rate-limit-v1",
        ip,
      );

      const { data: allowed, error: limitError } =
        await ctx.supabaseAdmin.rpc(
          "consume_spillr_creation_rate_limit",
          { p_ip_hash: ipHash },
        );

      if (limitError) {
        return jsonResponse(
          { error: "Unable to process your request right now." },
          500,
        );
      }

      if (allowed !== true) {
        return jsonResponse(
          {
            error: "Too many creation attempts. Please try again later.",
            code: "RATE_LIMITED",
          },
          429,
        );
      }

      const recoveryPin = generateRecoveryPin();
      const ownerToken = generateOwnerToken();

      const recoveryPinHash = await hashRecoveryPin(
        recoveryPin,
        serverSecret,
      );

      const ownerTokenHash = await sha256Hex(ownerToken);

      const response: CreationResponse = {
        success: true,
        inbox: {
          slug: "",
          nickname,
          theme,
          customPrompt,
        },
        recoveryPin,
        ownerToken,
      };

      // One credential pair is generated per logical request.
      // Slug retries reuse the same encrypted response.
      for (let attempt = 0; attempt < 5; attempt++) {
        const slug = generateSlug(nickname);
        response.inbox.slug = slug;

        let encryptedResponse: string;

        try {
          encryptedResponse = await encryptResponse(
            response,
            serverSecret,
          );
        } catch {
          return jsonResponse(
            { error: "Unable to secure the creation response." },
            500,
          );
        }

        const { data, error } = await ctx.supabaseAdmin.rpc(
          "create_spillr_inbox_idempotent",
          {
            p_idempotency_key_hash: idempotencyKeyHash,
            p_request_hash: requestHash,
            p_slug: slug,
            p_nickname: nickname,
            p_theme: theme,
            p_custom_prompt: customPrompt,
            p_recovery_pin_hash: recoveryPinHash,
            p_owner_token_hash: ownerTokenHash,
            p_response_ciphertext: encryptedResponse,
          },
        );

        if (error?.code === "23505") {
          // A slug collision rolls back the RPC transaction.
          // Retry with a fresh slug.
          continue;
        }

        if (error || !Array.isArray(data) || data.length !== 1) {
          return jsonResponse(
            { error: "Inbox creation failed. Please try again." },
            500,
          );
        }

        const result = data[0];

        if (result.outcome === "conflict") {
          return jsonResponse(
            {
              error: "This request key has already been used for different data.",
              code: "IDEMPOTENCY_CONFLICT",
            },
            409,
          );
        }

        if (result.outcome === "processing") {
          return jsonResponse(
            {
              error: "This creation request is still processing. Please retry shortly.",
              code: "REQUEST_PROCESSING",
            },
            409,
          );
        }

        if (
          result.outcome !== "created" &&
          result.outcome !== "replayed"
        ) {
          return jsonResponse(
            { error: "Unexpected creation result." },
            500,
          );
        }

        const storedCiphertext =
          result.stored_response_ciphertext;

        if (typeof storedCiphertext !== "string") {
          return jsonResponse(
            { error: "The secure creation response is unavailable." },
            500,
          );
        }

        try {
          const finalResponse = await decryptResponse(
            storedCiphertext,
            serverSecret,
          );

          // The owner token is returned only to the trusted Vercel
          // server-side proxy. The browser must never receive it.
          return jsonResponse(finalResponse);
        } catch {
          return jsonResponse(
            { error: "Unable to restore the secure creation response." },
            500,
          );
        }
      }

      return jsonResponse(
        {
          error: "Unable to generate a unique link. Please try again.",
        },
        503,
      );
    },
  ),
};
