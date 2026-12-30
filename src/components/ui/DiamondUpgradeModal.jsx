import { useEffect, useState } from "react";
import { X, Gem, Check, Sparkles, Clock } from "lucide-react";

const benefits = [
  "Premium Status Card templates",
  "Behavioral Detective Clues",
  "Premium creator features",
  "Additional Diamond experiences",
];

function formatExpiry(value) {
  if (!value) return "No expiry date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Expiry unavailable";

  return date.toLocaleString();
}

export default function DiamondUpgradeModal({ onClose, featureName = "" }) {
  const [access, setAccess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadAccess() {
      try {
        const response = await fetch("/api/developer-access", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        const result = await response.json().catch(() => null);

        if (!response.ok || result?.success !== true) {
          throw new Error("Unable to retrieve your Diamond status.");
        }

        setAccess(result.access);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Unable to load Diamond status.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadAccess();

    return () => controller.abort();
  }, []);

  const hasAccess = access?.hasAccess === true;

  const sourceLabel =
    {
      trial: "Free Diamond trial",
      developer: "Developer testing access",
      subscription: "Diamond subscription",
      legacy: "Existing Diamond access",
    }[access?.source] || "No active Diamond access";

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/80 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="diamond-title"
        onClick={(event) => event.stopPropagation()}
        className="relative my-auto w-full max-w-md overflow-hidden rounded-3xl border border-cyan-500/20 bg-zinc-950 shadow-2xl"
      >
        <div className="h-1.5 bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500" />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Diamond"
          className="absolute right-4 top-5 rounded-xl p-2 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
        >
          <X size={19} />
        </button>

        <div className="p-6">
          <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10">
            <Gem size={28} className="fill-cyan-400 text-cyan-400" />
          </div>

          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
            Spillr Premium
          </p>

          <h2
            id="diamond-title"
            className="text-3xl font-black tracking-tight text-white"
          >
            Meet Diamond.
          </h2>

          <p className="mt-3 text-sm leading-6 text-zinc-400">
            {featureName
              ? `${featureName} is part of the Diamond collection.`
              : "Take your Spillr experience further with Diamond features."}
          </p>

          <div className="my-6 rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 to-purple-500/10 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Your access
            </p>

            {loading ? (
              <p className="mt-3 text-sm text-zinc-400">
                Checking your Diamond status...
              </p>
            ) : error ? (
              <p role="alert" className="mt-3 text-sm text-amber-300">
                {error}
              </p>
            ) : (
              <>
                <p className="mt-2 text-xl font-black text-white">
                  {hasAccess ? "Diamond unlocked" : "Not currently active"}
                </p>

                <p className="mt-1 text-xs text-cyan-300">{sourceLabel}</p>

                {access?.expiresAt && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-zinc-400">
                    <Clock size={14} />
                    Expires: {formatExpiry(access.expiresAt)}
                  </div>
                )}
              </>
            )}

            <div className="mt-5 space-y-3">
              {benefits.map((benefit) => (
                <div key={benefit} className="flex items-start gap-2.5">
                  <Check size={16} className="mt-0.5 shrink-0 text-cyan-400" />
                  <span className="text-sm text-zinc-300">{benefit}</span>
                </div>
              ))}
            </div>
          </div>

          {!hasAccess && !loading && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 text-center">
              <Sparkles size={19} className="mx-auto mb-2 text-cyan-300" />
              <p className="text-sm font-bold text-white">
                Diamond subscriptions are not available yet.
              </p>
              <p className="mt-1 text-xs leading-5 text-zinc-500">
                Subscription checkout will become available when payment
                integration is ready.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="mt-5 w-full rounded-2xl border border-zinc-700 bg-zinc-800 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-zinc-700"
          >
            Close
          </button>
        </div>
      </section>
    </div>
  );
}
