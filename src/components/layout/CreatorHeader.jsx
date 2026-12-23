import { useNavigate } from "react-router-dom";
import { KeyRound, Gem } from "lucide-react";

export default function CreatorHeader({ onOpenPin, onOpenDiamond }) {
  const navigate = useNavigate();

  return (
    <header className="mb-3 flex min-w-0 items-center justify-between gap-2 border-b border-zinc-800 pb-3">
      {/* Brand */}
      <button
        type="button"
        onClick={() => navigate("/")}
        aria-label="Go to Spillr home"
        className="flex min-w-0 items-center gap-1.5"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-pink-500 to-orange-400 text-xl font-black text-white">
          S
        </span>

        <span className="flex items-center gap-0.5 text-lg font-black tracking-tight text-white">
          spillr
          <Gem size={15} className="fill-cyan-400 text-cyan-400" />
        </span>
      </button>

      {/* Compact actions */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenDiamond}
          aria-label="Open Diamond membership"
          className="flex min-h-8 items-center justify-center gap-1 rounded-lg border border-cyan-500/20 bg-cyan-500/10 px-2.5 text-[11px] font-bold text-cyan-300 transition hover:bg-cyan-500/20"
        >
          <Gem size={13} className="fill-cyan-400 text-cyan-400" />
          VIP
        </button>

        <button
          type="button"
          onClick={onOpenPin}
          className="flex min-h-8 items-center justify-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-[11px] font-bold text-zinc-200 transition hover:bg-zinc-800"
        >
          <KeyRound size={13} className="text-amber-400" />
          PIN
        </button>
      </div>
    </header>
  );
}
