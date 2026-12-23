import { useNavigate } from "react-router-dom";
import { KeyRound, Gem } from "lucide-react";

export default function CreatorHeader({ onOpenPin, onOpenDiamond }) {
  const navigate = useNavigate();

  return (
    <header className="mb-5 flex flex-col gap-3 border-b border-zinc-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
      {/* Brand */}
      <button
        type="button"
        onClick={() => navigate("/")}
        className="flex w-fit items-center gap-2"
        aria-label="Go to Spillr home"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-orange-400 text-2xl font-black text-white">
          S
        </span>

        <span className="flex items-center gap-1 text-xl font-black tracking-tight text-white">
          spillr
          <Gem size={20} className="fill-cyan-400 text-cyan-400" />
        </span>
      </button>

      {/* Header actions */}
      <div className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:flex sm:items-center">
        <button
          type="button"
          onClick={onOpenDiamond}
          className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-cyan-500/20 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-300 transition hover:border-cyan-400/50 hover:bg-cyan-500/20"
        >
          <Gem size={14} className="shrink-0 fill-cyan-400 text-cyan-400" />
          Diamond
        </button>

        <button
          type="button"
          onClick={onOpenPin}
          className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
        >
          <KeyRound size={14} className="shrink-0 text-amber-400" />
          Have a PIN?
        </button>
      </div>
    </header>
  );
}
