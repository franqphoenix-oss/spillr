import { useState } from "react";
import { X, KeyRound, ArrowRight, ShieldCheck } from "lucide-react";

export default function PinRecoveryModal({ onClose }) {
  const [pin, setPin] = useState("");
  const [feedback, setFeedback] = useState("");

  function handleSubmit(event) {
    event.preventDefault();

    const cleanPin = pin.trim().toUpperCase();

    if (!/^[A-Z0-9]{6}$/.test(cleanPin)) {
      setFeedback("Enter your complete 6-character recovery PIN.");
      return;
    }

    setFeedback(
      "PIN accepted. Account recovery will be available after backend integration.",
    );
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
          <KeyRound size={26} className="text-amber-400" />
        </div>

        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
          Account recovery
        </p>

        <h2 id="pin-title" className="text-2xl font-black text-white">
          Welcome back.
        </h2>

        <p className="mt-3 text-sm leading-6 text-zinc-400">
          Enter the six-character recovery PIN you received when creating your
          Spillr inbox.
        </p>

        <form onSubmit={handleSubmit} className="mt-6">
          <label
            htmlFor="recovery-pin"
            className="mb-2 block text-xs font-bold text-zinc-300"
          >
            Your recovery PIN
          </label>

          <input
            id="recovery-pin"
            type="text"
            value={pin}
            onChange={(event) => {
              setPin(
                event.target.value
                  .replace(/[^a-zA-Z0-9]/g, "")
                  .slice(0, 6)
                  .toUpperCase(),
              );
              setFeedback("");
            }}
            maxLength={6}
            autoComplete="off"
            placeholder="ABC123"
            className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-4 text-center text-2xl font-black tracking-[0.35em] text-white outline-none placeholder:text-zinc-700 focus:border-amber-400"
          />

          {feedback && (
            <p role="status" className="mt-3 text-xs leading-5 text-amber-400">
              {feedback}
            </p>
          )}

          <button
            type="submit"
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-4 text-sm font-black text-black transition hover:brightness-110 active:scale-[0.98]"
          >
            Recover My Inbox
            <ArrowRight size={17} />
          </button>
        </form>

        <div className="mt-5 flex items-start gap-2 rounded-xl border border-zinc-800 bg-zinc-900/60 p-3">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-400" />
          <p className="text-xs leading-5 text-zinc-500">
            Your recovery PIN is private. Only enter it on the official Spillr
            website.
          </p>
        </div>
      </section>
    </div>
  );
}
