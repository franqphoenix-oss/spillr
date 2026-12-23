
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

function jsonResponse(
  data: Record<string, unknown>,
  status = 200,
): Response {
  return Response.json(data, { status });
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

// Use separate HMAC contexts for IP hashing and PIN protection.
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

  const suffix = toHex(randomBytes(4));

  return `${base}-${suffix}`;
}

function getRequestIp(req: Request): string | null {
  // Supabase's gateway supplies forwarding headers.
  // Only the first address is used for this best-effort limiter.
  const forwarded = req.headers.get("x-forwarded-for");

  return (
    req.headers.get("cf-connecting-ip")?.trim() ||
    forwarded?.split(",")[0]?.trim() ||
    null
  );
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

      const contentLength = Number(
        req.headers.get("content-length") || 0,
      );

      if (contentLength > MAX_BODY_LENGTH) {
        return jsonResponse(
          { error: "Request body is too large." },
          413,
        );
      }

      let payload: unknown;

      try {
        payload = await req.json();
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

      if (typeof body.theme !== "string" || !(body.theme in THEMES)) {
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

      // An empty custom prompt uses the selected theme's default.
      const customPrompt = suppliedPrompt || THEMES[body.theme];

      const serverSecret = Deno.env.get("SPILLR_SERVER_SECRET");

      if (!serverSecret || serverSecret.length < 32) {
        return jsonResponse(
          { error: "Server security configuration is incomplete." },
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

      // Store only a keyed hash of the IP address.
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
          { error: "Too many creation attempts. Please try again later." },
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

      // Retry if a generated slug happens to collide.
      for (let attempt = 0; attempt < 5; attempt++) {
        const slug = generateSlug(nickname);

        const { data, error } = await ctx.supabaseAdmin.rpc(
          "create_spillr_inbox",
          {
            p_slug: slug,
            p_nickname: nickname,
            p_theme: body.theme,
            p_custom_prompt: customPrompt,
            p_recovery_pin_hash: recoveryPinHash,
            p_owner_token_hash: ownerTokenHash,
          },
        );

        if (!error && data?.length === 1) {
          return jsonResponse({
            success: true,
            inbox: {
              slug,
              nickname,
              theme: body.theme,
              customPrompt,
            },
            recoveryPin,
            ownerToken,
          });
        }

        if (error?.code === "23505") {
          continue;
        }

        return jsonResponse(
          { error: "Inbox creation failed. Please try again." },
          500,
        );
      }

      return jsonResponse(
        { error: "Unable to generate a unique link. Please try again." },
        503,
      );
    },
  ),
};
