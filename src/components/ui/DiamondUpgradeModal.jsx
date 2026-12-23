import { X, Gem, Check, Sparkles } from "lucide-react";

const benefits = [
  "All six premium Status Card templates",
  "Behavioral Detective Clues",
  "Custom clean creator link",
  "Premium creator identity",
  "Lifetime access with a one-time payment",
];

export default function DiamondUpgradeModal({ onClose, featureName = "" }) {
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
          aria-label="Close Diamond upgrade"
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
              ? `${featureName} is part of the Diamond collection. Unlock Diamond to use this template and access the complete premium experience.`
              : "Take your Spillr experience further with a permanent Diamond upgrade."}
          </p>

          <div className="my-6 rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 to-purple-500/10 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Lifetime access
            </p>

            <div className="mt-2 flex items-end gap-2">
              <span className="text-4xl font-black text-white">₦400</span>

              <span className="mb-1 text-xs text-zinc-500">
                One-time payment
              </span>
            </div>

            <div className="mt-5 space-y-3">
              {benefits.map((benefit) => (
                <div key={benefit} className="flex items-start gap-2.5">
                  <Check size={16} className="mt-0.5 shrink-0 text-cyan-400" />

                  <span className="text-sm text-zinc-300">{benefit}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled
            className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-4 text-sm font-black text-white opacity-60"
          >
            <Sparkles size={17} />
            Payment integration coming next
          </button>

          <p className="mt-3 text-center text-[11px] leading-5 text-zinc-600">
            No payment will be collected from this preview.
          </p>
        </div>
      </section>
    </div>
  );
}
