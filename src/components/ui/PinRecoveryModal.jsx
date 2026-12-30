import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  X,
  KeyRound,
  ArrowRight,
  ShieldCheck,
  Copy,
  Check,
} from "lucide-react";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PIN_PATTERN = /^\d{6}$/;

function extractSlug(value) {
  const input = value.trim();

  if (!input) return "";

  let slug;

  // Accept a complete inbox URL as well as a plain slug.
  if (input.includes("://")) {
    try {
      const url = new URL(input);
      const segments = url.pathname.split("/").filter(Boolean);
      slug = segments.at(-1) || "";
    } catch {
      return "";
    }
  } else {
    slug = input.replace(/^\/+|\/+$/g, "");
    if (slug.includes("/")) {
      const segments = slug.split("/").filter(Boolean);
      slug = segments.at(-1) || "";
    }
  }

  return slug.toLowerCase();
}

export default function PinRecoveryModal({ onClose }) {
  const navigate = useNavigate();

  const [inboxLink, setInboxLink] = useState("");
  const [pin, setPin] = useState("");
  const [feedback, setFeedback] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [recoveryPin, setRecoveryPin] = useState("");
  const [pinCopied, setPinCopied] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    const slug = extractSlug(inboxLink);
    const cleanPin = pin.trim();

    if (!SLUG_PATTERN.test(slug) || slug.length > 64) {
      setFeedback("Enter a valid Spillr inbox link or slug.");
      return;
    }

    if (!PIN_PATTERN.test(cleanPin)) {
      setFeedback("Enter your complete six-digit recovery PIN.");
      return;
    }

    setIsSubmitting(true);
    setFeedback("");

    try {
      const response = await fetch("/api/recover-inbox", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          slug,
          pin: cleanPin,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success !== true) {
        if (result?.code === "RECOVERY_RATE_LIMITED") {
          throw new Error(
            "Too many attempts. Please wait before trying again.",
          );
        }

        if (
          result?.code === "RECOVERY_FAILED" ||
          result?.code === "INVALID_RECOVERY_INPUT"
        ) {
          throw new Error("Recovery failed. Check your inbox link and PIN.");
        }

        throw new Error(
          result?.error || "Unable to recover your inbox right now.",
        );
      }

      if (!PIN_PATTERN.test(result.recoveryPin || "")) {
        throw new Error(
          "Recovery completed, but the new PIN could not be displayed. Please contact support.",
        );
      }

      setRecoveryPin(result.recoveryPin);
      setPinCopied(false);
      setPin("");
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : "Unable to recover your inbox. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function copyNewPin() {
    if (!recoveryPin) return;

    try {
      await navigator.clipboard.writeText(recoveryPin);
      setPinCopied(true);
    } catch {
      setFeedback(
        "Unable to copy the PIN. Please select and copy it manually.",
      );
    }
  }

  function continueToInbox() {
    onClose();
    navigate("/inbox");
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/80 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-title"
        onClick={(event) => event.stopPropagation()}
        className="relative my-auto w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close PIN recovery"
          className="absolute right-4 top-4 rounded-xl p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
        >
          <X size={19} />
        </button>

        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/20 bg-amber-400/10">
          {recoveryPin ? (
            <ShieldCheck size={26} className="text-emerald-400" />
          ) : (
            <KeyRound size={26} className="text-amber-400" />
          )}
        </div>

        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
          Account recovery
        </p>

        <h2 id="pin-title" className="text-2xl font-black text-white">
          {recoveryPin ? "Inbox recovered!" : "Welcome back."}
        </h2>

        {recoveryPin ? (
          <>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Your creator session has been restored. Your old recovery PIN is
              no longer valid. Save your new PIN below.
            </p>

            <div className="mt-6 rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-amber-300">
                  YOUR NEW RECOVERY PIN
                </p>

                <button
                  type="button"
                  onClick={copyNewPin}
                  className="flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-400/25 px-2.5 text-xs font-bold text-amber-300"
                >
                  {pinCopied ? "Copied!" : "Copy PIN"}
                  {pinCopied ? <Check size={13} /> : <Copy size={13} />}
                </button>
              </div>

              <p className="mt-3 text-3xl font-black tracking-[0.25em] text-white">
                {recoveryPin}
              </p>

              <p className="mt-2 text-xs leading-5 text-zinc-400">
                Save this PIN somewhere safe. It will not be displayed again.
              </p>
            </div>

            <button
              type="button"
              onClick={continueToInbox}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-4 text-sm font-black text-black transition hover:brightness-110 active:scale-[0.98]"
            >
              Continue to Inbox
              <ArrowRight size={17} />
            </button>
          </>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Enter your Spillr inbox link and the six-digit recovery PIN you
              received when creating your inbox.
            </p>

            <form onSubmit={handleSubmit} className="mt-6">
              <label
                htmlFor="recovery-inbox"
                className="mb-2 block text-xs font-bold text-zinc-300"
              >
                Your Spillr inbox link or slug
              </label>

              <input
                id="recovery-inbox"
                type="text"
                value={inboxLink}
                onChange={(event) => {
                  setInboxLink(event.target.value);
                  setFeedback("");
                }}
                autoComplete="url"
                placeholder="spillr.vercel.app/your-slug"
                className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-3.5 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-amber-400"
              />

              <label
                htmlFor="recovery-pin"
                className="mb-2 mt-5 block text-xs font-bold text-zinc-300"
              >
                Your six-digit recovery PIN
              </label>

              <input
                id="recovery-pin"
                type="text"
                inputMode="numeric"
                value={pin}
                onChange={(event) => {
                  setPin(event.target.value.replace(/\D/g, "").slice(0, 6));
                  setFeedback("");
                }}
                maxLength={6}
                autoComplete="off"
                placeholder="000000"
                className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-4 text-center text-2xl font-black tracking-[0.35em] text-white outline-none placeholder:text-zinc-700 focus:border-amber-400"
              />

              {feedback && (
                <p
                  role="alert"
                  className="mt-3 text-xs leading-5 text-amber-400"
                >
                  {feedback}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-4 text-sm font-black text-black transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? "Recovering inbox..." : "Recover My Inbox"}
                {!isSubmitting && <ArrowRight size={17} />}
              </button>
            </form>

            <div className="mt-5 flex items-start gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
              <ShieldCheck
                size={16}
                className="mt-0.5 shrink-0 text-emerald-400"
              />
              <p className="text-xs leading-5 text-zinc-500">
                Your recovery PIN is private. Only enter it on the official
                Spillr website.
              </p>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
