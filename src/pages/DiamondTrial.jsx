import { useNavigate } from "react-router-dom";
import { ArrowLeft, Gem, Sparkles } from "lucide-react";
import CreatorLayout from "../components/layout/CreatorLayout";

export default function DiamondTrial() {
  const navigate = useNavigate();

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
          Explore the premium tools designed to reveal more about your
          confessions and make your Spillr experience even better.
        </p>

        <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
          <div className="flex items-center gap-2 text-white">
            <Sparkles size={16} className="text-cyan-300" />
            <span className="text-sm font-bold">Trial experience</span>
          </div>

          <p className="mt-2 text-xs leading-5 text-zinc-500">
            The trial experience and countdown will be connected when the
            Diamond entitlement system is implemented.
          </p>
        </div>

        <p className="mt-5 text-center text-[10px] text-zinc-600">
          Diamond features are being prepared.
        </p>
      </section>
    </CreatorLayout>
  );
}
