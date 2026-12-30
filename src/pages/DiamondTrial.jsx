import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Gem, Sparkles, Clock } from "lucide-react";
import CreatorLayout from "../components/layout/CreatorLayout";

function formatCountdown(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;

  return [hours, minutes, remaining]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export default function DiamondTrial() {
  const navigate = useNavigate();

  const [access, setAccess] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentTime, setCurrentTime] = useState(Date.now());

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
          throw new Error("Unable to retrieve Diamond access.");
        }

        setAccess(result.access);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message || "Unable to load Diamond access.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadAccess();

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  const expiry = access?.expiresAt
    ? new Date(access.expiresAt).getTime()
    : null;

  const hasValidExpiry = Number.isFinite(expiry) && expiry > currentTime;

  const hasAccess = access?.hasAccess === true && (!expiry || hasValidExpiry);

  const countdown = hasValidExpiry
    ? formatCountdown(expiry - currentTime)
    : null;

  const sourceLabel =
    {
      trial: "Free Diamond trial",
      developer: "Developer testing access",
      subscription: "Diamond subscription",
      legacy: "Existing Diamond access",
    }[access?.source] || "No active Diamond access";

  return (
    <CreatorLayout>
      <section className="rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-400/10 via-zinc-900 to-zinc-950 p-5">
        <button
          type="button"
          onClick={() => navigate("/inbox")}
          className="mb-6 flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white"
        >
          <ArrowLeft size={15} />
          Back to inbox
        </button>

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10">
          <Gem size={24} className="fill-cyan-400 text-cyan-400" />
        </div>

        <p className="mb-2 text-[10px] font-black uppercase tracking-[0.2em] text-cyan-300">
          Spillr Diamond
        </p>

        <h1 className="text-2xl font-black text-white">
          Your Diamond experience
        </h1>

        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Explore premium tools designed to reveal more about your confessions
          and enhance your Spillr experience.
        </p>

        <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
          <div className="flex items-center gap-2 text-white">
            <Sparkles size={16} className="text-cyan-300" />
            <span className="text-sm font-bold">Access status</span>
          </div>

          {loading ? (
            <p className="mt-3 text-xs text-zinc-500">
              Checking your Diamond access...
            </p>
          ) : error ? (
            <p role="alert" className="mt-3 text-xs text-amber-300">
              {error}
            </p>
          ) : (
            <>
              <p className="mt-3 text-sm font-bold text-white">
                {hasAccess ? "Diamond is active" : "Diamond is not active"}
              </p>

              <p className="mt-1 text-xs text-cyan-300">{sourceLabel}</p>

              {countdown && (
                <div className="mt-4 flex items-center gap-2">
                  <Clock size={16} className="text-amber-300" />
                  <span className="font-mono text-xl font-black tracking-wider text-amber-300">
                    {countdown}
                  </span>
                </div>
              )}

              {expiry && (
                <p className="mt-2 text-[11px] text-zinc-500">
                  Expires: {new Date(expiry).toLocaleString()}
                </p>
              )}

              {!hasAccess && (
                <p className="mt-3 text-xs leading-5 text-zinc-500">
                  Diamond subscription checkout is not available yet.
                </p>
              )}
            </>
          )}
        </div>
      </section>
    </CreatorLayout>
  );
}
