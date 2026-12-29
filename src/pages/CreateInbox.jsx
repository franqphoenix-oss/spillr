import { useRef, useState, useEffect } from "react";
import {
  Flame,
  Star,
  Hourglass,
  TreePine,
  ArrowRight,
  Zap,
  Check,
  Copy,
} from "lucide-react";

import CreatorLayout from "../components/layout/CreatorLayout";

const THEMES = [
  {
    id: "wrapped26",
    label: "2026 Wrapped",
    emoji: "🔥",
    prompt: "Be honest: what was my biggest highlight or L in 2026?",
    gradient: "from-orange-500 via-pink-600 to-purple-700",
    icon: Flame,
  },
  {
    id: "rate26",
    label: "Rate My 2026",
    emoji: "⭐",
    prompt: "Rate my 2026 vibes from 1–10 and tell me why (no cap).",
    gradient: "from-emerald-500 via-teal-600 to-cyan-700",
    icon: Star,
  },
  {
    id: "before27",
    label: "Before 2027 Hits",
    emoji: "⏳",
    prompt: "Tell me one thing you never had the mind to tell me in 2026.",
    gradient: "from-indigo-600 via-purple-700 to-slate-900",
    icon: Hourglass,
  },
  {
    id: "xmas26",
    label: "Xmas Confessions",
    emoji: "🎄",
    prompt: "Drop an anonymous Christmas wish, roast, or secret for me.",
    gradient: "from-red-600 via-rose-600 to-amber-600",
    icon: TreePine,
  },
];

export default function CreateInbox() {
  const [nickname, setNickname] = useState("");
  const [selectedTheme, setSelectedTheme] = useState("wrapped26");
  const [customPrompt, setCustomPrompt] = useState(THEMES[0].prompt);
  const [error, setError] = useState("");

  const [pinCopied, setPinCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(true);
  const [creation, setCreation] = useState(null);
  const idempotencyKeyRef = useRef(null);
  const creationRequestVersionRef = useRef(0);

  useEffect(() => {
    let active = true;
    const restoreVersion = creationRequestVersionRef.current;

    async function restoreCreatorSession() {
      try {
        const response = await fetch("/api/creator-inbox", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
        });

        if (!response.ok) return;

        const result = await response.json();

        if (result?.success !== true || !result.inbox) return;

        if (active && restoreVersion === creationRequestVersionRef.current) {
          setCreation({
            inbox: result.inbox,
            recoveryPin: null,
          });
        }
      } catch (error) {
        console.error("[Spillr session restore]", error);
      } finally {
        if (active && restoreVersion === creationRequestVersionRef.current) {
          setIsRestoring(false);
        }
      }
    }

    restoreCreatorSession();

    return () => {
      active = false;
    };
  }, []);

  function handleThemeChange(theme) {
    setSelectedTheme(theme.id);
    setCustomPrompt(theme.prompt);
    idempotencyKeyRef.current = null;
    setError("");
  }

  async function copyRecoveryPin() {
    if (!creation?.recoveryPin) return;

    try {
      await navigator.clipboard.writeText(creation.recoveryPin);
      setPinCopied(true);
    } catch {
      setError("Unable to copy PIN. Please select and copy it manually.");
    }
  }

  async function copyCreatorLink() {
    if (!creation?.inbox?.slug) return;

    const creatorLink = `${window.location.origin}/${creation.inbox.slug}`;

    try {
      await navigator.clipboard.writeText(creatorLink);
      setLinkCopied(true);
    } catch {
      setError("Unable to copy link. Please copy it manually.");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    const cleanNickname = nickname.trim();
    const cleanPrompt = customPrompt.trim();

    if (!cleanNickname) {
      setError("Please enter your nickname first.");
      return;
    }

    if (cleanNickname.length > 24) {
      setError("Your nickname must not exceed 24 characters.");
      return;
    }

    if (cleanPrompt.length > 120) {
      setError("Your question must not exceed 120 characters.");
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }

    creationRequestVersionRef.current += 1;

    setIsSubmitting(true);
    setError("");

    try {
      const response = await fetch("/api/create-inbox", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          nickname: cleanNickname,
          theme: selectedTheme,
          customPrompt: cleanPrompt,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success !== true) {
        throw new Error(
          result?.error || "Inbox creation failed. Please try again.",
        );
      }

      if (
        typeof result.inbox?.slug !== "string" ||
        typeof result.recoveryPin !== "string"
      ) {
        throw new Error("The creation service returned incomplete data.");
      }

      setCreation({
        inbox: result.inbox,
        recoveryPin: result.recoveryPin,
      });

      setPinCopied(false);

      idempotencyKeyRef.current = null;
    } catch (error) {
      console.error("[Spillr create-inbox frontend]", {
        message: error instanceof Error ? error.message : String(error),
      });

      setError(
        error instanceof Error
          ? error.message
          : "Unable to create your inbox. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
      setIsRestoring(false);
    }
  }

  return (
    <CreatorLayout activeTab="create">
      <div className="space-y-8 pb-10">
        {/* Hero */}
        <section>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-400/20 bg-amber-400/10 px-3.5 py-2 text-sm font-semibold text-amber-300">
            <Flame size={15} />
            2026 Year-End Edition
          </div>

          <h1 className="max-w-md text-[1.85rem] font-extrabold leading-[1.2] tracking-tight text-white sm:text-4xl">
            Get real anonymous confessions on WhatsApp.
          </h1>

          <p className="mt-4 max-w-sm text-base leading-7 text-zinc-400">
            Create your link in 5 seconds. See who hesitated before hitting
            send.
          </p>
        </section>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Nickname */}
          <section>
            <div className="mb-3.5 flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-500/15 text-sm font-bold text-pink-400">
                1
              </span>

              <label
                htmlFor="nickname"
                className="text-base font-bold text-white"
              >
                Your Nickname
              </label>
            </div>

            <input
              id="nickname"
              type="text"
              value={nickname}
              onChange={(event) => {
                setNickname(event.target.value);
                idempotencyKeyRef.current = null;
                setError("");
              }}
              maxLength={24}
              placeholder="e.g. Tobi, Chioma, BigWiz..."
              className="min-h-14 w-full rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-4 text-base text-white outline-none transition placeholder:text-zinc-500 focus:border-pink-500"
            />

            <p className="mt-2.5 text-sm leading-6 text-zinc-500">
              This is the name your friends will see.
            </p>
          </section>

          {/* Theme selection */}
          <section>
            <div className="mb-3.5 flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-500/15 text-sm font-bold text-pink-400">
                2
              </span>

              <h2 className="text-base font-bold text-white">
                Pick a Vibe Theme
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {THEMES.map((theme) => {
                const isSelected = selectedTheme === theme.id;
                const Icon = theme.icon;

                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleThemeChange(theme)}
                    aria-pressed={isSelected}
                    className={`relative flex min-h-32 flex-col items-start justify-between overflow-hidden rounded-2xl border p-4 text-left transition ${
                      isSelected
                        ? `border-white/80 bg-gradient-to-br ${theme.gradient} shadow-lg`
                        : "border-zinc-800 bg-zinc-900 hover:border-zinc-600"
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-white text-black">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}

                    <Icon
                      size={22}
                      strokeWidth={2}
                      className={isSelected ? "text-white" : "text-zinc-400"}
                    />

                    <span className="mt-6 text-sm font-bold leading-5 text-white">
                      {theme.label} {theme.emoji}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom question */}
          <section>
            <div className="mb-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-500/15 text-sm font-bold text-pink-400">
                  3
                </span>

                <label
                  htmlFor="custom-prompt"
                  className="text-base font-bold text-white"
                >
                  Customize Question
                </label>
              </div>

              <span className="shrink-0 text-xs font-semibold tracking-wide text-zinc-500">
                OPTIONAL
              </span>
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 transition focus-within:border-pink-500">
              <textarea
                id="custom-prompt"
                value={customPrompt}
                onChange={(event) => {
                  setCustomPrompt(event.target.value);
                  idempotencyKeyRef.current = null;
                  setError("");
                }}
                maxLength={120}
                rows={3}
                placeholder="Ask your friends something..."
                className="w-full resize-none bg-transparent px-4 py-4 text-base leading-7 text-white outline-none placeholder:text-zinc-500"
              />

              <div className="flex justify-end px-4 pb-3">
                <span
                  className={`text-sm font-medium ${
                    customPrompt.length >= 120
                      ? "text-amber-400"
                      : "text-zinc-500"
                  }`}
                >
                  {customPrompt.length}/120
                </span>
              </div>
            </div>
          </section>

          {/* Error / feedback */}
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3.5 text-sm leading-6 text-amber-300"
            >
              {error}
            </div>
          )}

          {isRestoring ? (
            /* Loading placeholders */
            <div
              aria-label="Restoring your creator session"
              className="space-y-3 rounded-2xl border border-zinc-700 bg-zinc-900 p-4"
            >
              {/* Link skeleton */}
              <div className="animate-pulse rounded-xl border border-pink-500/20 bg-pink-500/5 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-3 w-28 rounded bg-pink-300/15" />
                  <div className="h-8 w-24 rounded-lg bg-pink-300/10" />
                </div>

                <div className="mt-3 h-4 w-3/4 rounded bg-zinc-700/70" />
                <div className="mt-2 h-3 w-5/6 rounded bg-zinc-800" />
                <div className="mt-1 h-3 w-2/3 rounded bg-zinc-800" />
              </div>

              {/* PIN skeleton */}
              <div className="animate-pulse rounded-xl border border-amber-400/20 bg-amber-400/5 p-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="h-3 w-32 rounded bg-amber-300/15" />
                  <div className="h-8 w-24 rounded-lg bg-amber-300/10" />
                </div>

                <div className="mt-3 h-8 w-36 rounded bg-zinc-700/70" />
                <div className="mt-2 h-3 w-4/5 rounded bg-zinc-800" />
              </div>
            </div>
          ) : creation ? (
            /* Active creator session */
            <div className="space-y-3 rounded-2xl border border-zinc-700 bg-zinc-900 p-4">
              {/* Creator link */}
              <div className="rounded-xl border border-pink-500/20 bg-pink-500/5 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-pink-300">
                    YOUR SPILLR LINK
                  </p>

                  <button
                    type="button"
                    onClick={copyCreatorLink}
                    className="flex min-h-8 items-center gap-1.5 rounded-lg border border-pink-400/25 px-2.5 text-xs font-bold text-pink-300"
                  >
                    {linkCopied ? "Copied!" : "Copy Link"}
                    <Copy size={13} />
                  </button>
                </div>

                <p className="mt-2 break-all text-sm font-semibold text-white">
                  {`${window.location.origin}/${creation.inbox.slug}`}
                </p>

                <p className="mt-1 text-xs text-zinc-400">
                  Share this link with friends so they can send you anonymous
                  messages.
                </p>
              </div>

              {/* Recovery PIN: only shown when newly issued */}
              {creation.recoveryPin ? (
                <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-amber-300">
                      YOUR RECOVERY PIN
                    </p>

                    <button
                      type="button"
                      onClick={copyRecoveryPin}
                      className="flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-400/25 px-2.5 text-xs font-bold text-amber-300"
                    >
                      {pinCopied ? "Copied!" : "Copy PIN"}
                      <Copy size={13} />
                    </button>
                  </div>

                  <p className="mt-2 text-2xl font-black tracking-[0.2em] text-white">
                    {creation.recoveryPin}
                  </p>

                  <p className="mt-1 text-xs text-zinc-400">
                    Keep this PIN somewhere safe. You'll need it if you lose
                    your creator session.
                  </p>
                </div>
              ) : (
                <p className="px-1 text-xs leading-5 text-zinc-500">
                  Your recovery PIN is only displayed when it is issued. It
                  cannot be retrieved through ordinary session restoration.
                </p>
              )}
            </div>
          ) : (
            /* No active session */
            <div className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 py-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-zinc-600" />
              <p className="text-sm text-zinc-400">No active link</p>
            </div>
          )}

          {/* Primary action */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-600 to-amber-500 px-5 py-4 text-base font-bold text-white shadow-lg shadow-pink-950/20 transition hover:brightness-110 active:scale-[0.98]"
          >
            {isSubmitting ? "Creating your link..." : "Get My Spillr Link"}
            <Zap size={18} fill="currentColor" />
            <ArrowRight size={18} />
          </button>
        </form>

        {/* Footer */}
        <footer className="border-t border-zinc-800 pt-6 text-center">
          <p className="text-sm font-semibold text-zinc-400">
            Spillr • Built for honest vibes.
          </p>

          <p className="mt-2 text-sm text-zinc-500">Zero sign-up required.</p>
        </footer>
      </div>
    </CreatorLayout>
  );
}
