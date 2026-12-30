
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

const PIN_ITERATIONS = 310_000;
const MAX_BODY_LENGTH = 4096;

const encoder = new TextEncoder();

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PIN_PATTERN = /^\d{6}$/;
const PIN_HASH_PATTERN =
  /^pbkdf2-hmac-sha256\$310000\$[A-Za-z0-9_-]{22}\$[a-f0-9]{64}$/;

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

  return Uint8Array.from(
    atob(padded),
    (character) => character.charCodeAt(0),
  );
}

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

async function verifyRecoveryPin(
  pin: string,
  storedHash: string,
  serverSecret: string,
): Promise<boolean> {
  if (!PIN_HASH_PATTERN.test(storedHash)) {
    throw new Error("Stored recovery hash has an invalid format");
  }

  const parts = storedHash.split("$");
  const salt = fromBase64Url(parts[2]);
  const expectedDigest = parts[3];

  if (salt.length !== 16) {
    throw new Error("Stored recovery salt is invalid");
  }

  const protectedPin = await hmacHex(
    serverSecret,
    "spillr-pin-v1",
    pin,
  );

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

  const actualDigest = toHex(
    new Uint8Array(derivedBits),
  );

  return constantTimeEqual(actualDigest, expectedDigest);
}

export default {
  fetch: withSupabase(
    { auth: "publishable" },
    async (req, ctx) => {
      const requestId =
        req.headers.get("x-spillr-request-id") ||
        crypto.randomUUID();

      if (req.method !== "POST") {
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

      // Authenticate the trusted Vercel proxy.
      const proxySecret = Deno.env.get("SPILLR_PROXY_SECRET");
      const suppliedSecret = req.headers.get(
        "x-spillr-proxy-secret",
      );

      if (
        !proxySecret ||
        proxySecret.length < 32 ||
        !suppliedSecret ||
        !constantTimeEqual(proxySecret, suppliedSecret)
      ) {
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

      const serverSecret = Deno.env.get("SPILLR_SERVER_SECRET");

      if (!serverSecret || serverSecret.length < 32) {
        return jsonResponse(
          {
            success: false,
            error: "Server security configuration is incomplete.",
            code: "SERVER_CONFIGURATION_ERROR",
            requestId,
          },
          500,
        );
      }

      // Read and validate request body.
      let payload: unknown;

      try {
        const rawBody = await req.text();

        if (
          encoder.encode(rawBody).byteLength > MAX_BODY_LENGTH
        ) {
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
      } catch {
        return jsonResponse(
          {
            success: false,
            error: "A valid JSON request is required.",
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

      const slug =
        typeof body.slug === "string"
          ? body.slug.trim().toLowerCase()
          : "";

      const pin =
        typeof body.pin === "string"
          ? body.pin.trim()
          : "";

      if (
        slug.length < 1 ||
        slug.length > 64 ||
        !SLUG_PATTERN.test(slug) ||
        !PIN_PATTERN.test(pin)
      ) {
        return jsonResponse(
          {
            success: false,
            error: "Enter a valid inbox link and six-digit PIN.",
            code: "INVALID_RECOVERY_INPUT",
            requestId,
          },
          400,
        );
      }

      try {
        // Resolve the inbox without exposing its existence.
        const lookup = await ctx.supabaseAdmin
          .from("inboxes")
          .select("id, recovery_pin_hash")
          .eq("slug", slug)
          .maybeSingle();

        if (lookup.error) {
          throw new Error("Inbox lookup failed");
        }

        if (!lookup.data) {
          return jsonResponse(
            {
              success: false,
              error: "Recovery failed. Check your inbox link and PIN.",
              code: "RECOVERY_FAILED",
              requestId,
            },
            401,
          );
        }

        const inboxId = lookup.data.id;
        const expectedPinHash = lookup.data.recovery_pin_hash;

        if (
          typeof expectedPinHash !== "string" ||
          !PIN_HASH_PATTERN.test(expectedPinHash)
        ) {
          throw new Error("Stored recovery hash is invalid");
        }

        // Verify the supplied PIN against the stored hash.
        const pinValid = await verifyRecoveryPin(
          pin,
          expectedPinHash,
          serverSecret,
        );

        // Prepare replacement credentials.
        const newPin = generateRecoveryPin();
        const newOwnerToken = generateOwnerToken();

        const newPinHash = await hashRecoveryPin(
          newPin,
          serverSecret,
        );

        const newOwnerTokenHash = await sha256Hex(
          newOwnerToken,
        );

        // Atomically enforce rate limits and rotate credentials.
        const { data, error } =
          await ctx.supabaseAdmin.rpc(
            "recover_spillr_inbox",
            {
              p_inbox_id: inboxId,
              p_expected_pin_hash: expectedPinHash,
              p_pin_valid: pinValid,
              p_new_pin_hash: newPinHash,
              p_new_owner_token_hash: newOwnerTokenHash,
            },
          );

        if (error) {
          console.error("[Spillr recovery RPC]", {
            requestId,
            code: error.code,
            message: error.message,
            details: error.details,
            hint: error.hint,
        });

  throw new Error("Recovery database operation failed");
}

        if (!Array.isArray(data) || data.length !== 1) {
          throw new Error("Unexpected recovery RPC response");
        }

        const result = data[0];

        if (result.outcome === "locked") {
          return jsonResponse(
            {
              success: false,
              error: "Too many attempts. Please try again later.",
              code: "RECOVERY_RATE_LIMITED",
              requestId,
            },
            429,
          );
        }

        if (result.outcome !== "recovered") {
          return jsonResponse(
            {
              success: false,
              error: "Recovery failed. Check your inbox link and PIN.",
              code: "RECOVERY_FAILED",
              requestId,
            },
            401,
          );
        }

        // The raw token goes only to the trusted Vercel proxy.
        // The browser must never receive the owner token.
        return jsonResponse({
          success: true,
          requestId,
          recoveryPin: newPin,
          ownerToken: newOwnerToken,
          ownerTokenVersion: result.owner_token_version,
        });
      } catch (error) {
        console.error("[Spillr recover-inbox]", {
          requestId,
          stage: "recovery_operation_failed",
          message:
            error instanceof Error
              ? error.message
              : "Unknown error",
        });

        return jsonResponse(
          {
            success: false,
            error: "Unable to complete recovery right now.",
            code: "RECOVERY_INTERNAL_ERROR",
            requestId,
          },
          500,
        );
      }
    },
  ),
};
