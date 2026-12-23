import { useState } from "react";
import {
  Flame,
  Star,
  Hourglass,
  TreePine,
  ArrowRight,
  Zap,
  Check,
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

  function handleThemeChange(theme) {
    setSelectedTheme(theme.id);
    setCustomPrompt(theme.prompt);
    setError("");
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (!nickname.trim()) {
      setError("Please enter your nickname first.");
      return;
    }

    if (!customPrompt.trim()) {
      setError("Please enter a question for your friends.");
      return;
    }

    setError("Link creation is coming in the next implementation step.");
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

          {/* Primary action */}
          <button
            type="submit"
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-600 to-amber-500 px-5 py-4 text-base font-bold text-white shadow-lg shadow-pink-950/20 transition hover:brightness-110 active:scale-[0.98]"
          >
            Get My Spillr Link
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
