import { useEffect, useRef, useState } from "react";
import {
  Download,
  Image,
  Sparkles,
  Check,
  X,
  Search,
  Clock3,
  Gem,
  LockKeyhole,
} from "lucide-react";
import CreatorLayout from "../components/layout/CreatorLayout";
import DiamondUpgradeModal from "../components/ui/DiamondUpgradeModal";

const templates = [
  {
    id: "classic-dark",
    name: "Classic Dark",
    category: "Minimal",
    premium: false,
    colors: ["#09090b", "#27272a"],
    text: "#ffffff",
    accent: "#d4d4d8",
    muted: "#a1a1aa",
    badge: "THE SPILLR EDITION",
    headline: ["GOT SOMETHING", "TO TELL ME?"],
    decoration: "dark",
  },
  {
    id: "pink-confession",
    name: "Pink Confession",
    category: "Expressive",
    premium: false,
    colors: ["#be185d", "#f97316"],
    text: "#ffffff",
    accent: "#fce7f3",
    muted: "#ffe4e6",
    badge: "A LITTLE CONFESSION",
    headline: ["SAY IT", "ANONYMOUSLY."],
    decoration: "pink",
  },
  {
    id: "wrapped",
    name: "2026 Wrapped",
    category: "Year-end",
    premium: false,
    colors: ["#312e81", "#db2777"],
    text: "#ffffff",
    accent: "#f0abfc",
    muted: "#e9d5ff",
    badge: "YOUR 2026 WRAPPED",
    headline: ["THE YEAR", "WAS WILD."],
    decoration: "wrapped",
  },
  {
    id: "midnight",
    name: "Midnight Minimal",
    category: "Minimal",
    premium: false,
    colors: ["#020617", "#1e293b"],
    text: "#f8fafc",
    accent: "#93c5fd",
    muted: "#cbd5e1",
    badge: "AFTER DARK",
    headline: ["SOME THINGS", "ARE BETTER", "LEFT UNSAID."],
    decoration: "midnight",
  },
  {
    id: "24k-gold",
    name: "24K Gold",
    category: "Luxury",
    premium: true,
    colors: ["#09090b", "#a16207"],
    text: "#fef3c7",
    accent: "#facc15",
    muted: "#fde68a",
    badge: "THE 24K EDITION",
    headline: ["YOUR WORDS", "HAVE VALUE."],
    decoration: "gold",
  },
  {
    id: "cyber-diamond",
    name: "Cyber Diamond",
    category: "Futuristic",
    premium: true,
    colors: ["#020617", "#164e63"],
    text: "#ecfeff",
    accent: "#22d3ee",
    muted: "#a5f3fc",
    badge: "DIAMOND PROTOCOL",
    headline: ["ENTER THE", "CONFESSION", "ZONE."],
    decoration: "cyber",
  },
  {
    id: "detty-dec",
    name: "Detty Dec Fire",
    category: "Festive",
    premium: true,
    colors: ["#7f1d1d", "#facc15"],
    text: "#fff7ed",
    accent: "#fef08a",
    muted: "#ffedd5",
    badge: "DETTY DECEMBER",
    headline: ["NO FILTER.", "NO HOLDING", "BACK."],
    decoration: "detty",
  },
  {
    id: "vibe-scorecard",
    name: "2026 Vibe Scorecard",
    category: "Year-end",
    premium: true,
    colors: ["#18181b", "#713f12"],
    text: "#ffffff",
    accent: "#fbbf24",
    muted: "#e4e4e7",
    badge: "THE 2026 RECAP",
    headline: ["YOUR YEAR.", "YOUR STORIES."],
    decoration: "scorecard",
  },
  {
    id: "rose-gold",
    name: "Rose Gold",
    category: "Luxury",
    premium: true,
    colors: ["#4c0519", "#be7188"],
    text: "#fff1f2",
    accent: "#fda4af",
    muted: "#ffe4e6",
    badge: "A TOUCH OF LUXURY",
    headline: ["PRETTY", "IN CONFESSION."],
    decoration: "rose",
  },
  {
    id: "electric-blue",
    name: "Electric Blue",
    category: "Futuristic",
    premium: false,
    colors: ["#082f49", "#2563eb"],
    text: "#eff6ff",
    accent: "#67e8f9",
    muted: "#bfdbfe",
    badge: "BLUE ENERGY",
    headline: ["LET IT", "ALL OUT."],
    decoration: "electric",
  },
  {
    id: "velvet",
    name: "Velvet Nights",
    category: "Elegant",
    premium: false,
    colors: ["#2e1065", "#701a75"],
    text: "#faf5ff",
    accent: "#e9d5ff",
    muted: "#f5d0fe",
    badge: "VELVET NIGHTS",
    headline: ["SECRETS", "AFTER DARK."],
    decoration: "velvet",
  },
  {
    id: "emerald",
    name: "Emerald Luxe",
    category: "Luxury",
    premium: false,
    colors: ["#022c22", "#047857"],
    text: "#ecfdf5",
    accent: "#6ee7b7",
    muted: "#a7f3d0",
    badge: "THE EMERALD EDITION",
    headline: ["SOMETHING", "ON YOUR MIND?"],
    decoration: "emerald",
  },
  {
    id: "sunset",
    name: "Golden Sunset",
    category: "Expressive",
    premium: false,
    colors: ["#7c2d12", "#ea580c"],
    text: "#fff7ed",
    accent: "#fde68a",
    muted: "#fed7aa",
    badge: "SUNSET STORIES",
    headline: ["BEFORE THE", "YEAR ENDS..."],
    decoration: "sunset",
  },
  {
    id: "monochrome",
    name: "Monochrome",
    category: "Minimal",
    premium: false,
    colors: ["#000000", "#525252"],
    text: "#ffffff",
    accent: "#e5e5e5",
    muted: "#d4d4d4",
    badge: "NO COLOURS. NO FILTERS.",
    headline: ["JUST", "HONESTY."],
    decoration: "mono",
  },
  {
    id: "neon-party",
    name: "Neon Party",
    category: "Festive",
    premium: true,
    colors: ["#3b0764", "#be185d"],
    text: "#fdf4ff",
    accent: "#f0abfc",
    muted: "#f5d0fe",
    badge: "THE PARTY EDITION",
    headline: ["LET THE", "CONFESSIONS", "BEGIN."],
    decoration: "neon",
  },
];

const STORAGE_KEY = "spillr-studio-recent-templates";

function getInitialRecent() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

    return [
      ...new Set(
        saved.filter((id) => templates.some((template) => template.id === id)),
      ),
    ].slice(0, 2);
  } catch {
    return [];
  }
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function drawTemplate(ctx, template, nickname, link) {
  const width = 1080;
  const height = 1920;

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, template.colors[0]);
  gradient.addColorStop(1, template.colors[1]);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = `${template.accent}18`;

  ctx.beginPath();
  ctx.arc(950, 250, 340, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(100, 1650, 280, 0, Math.PI * 2);
  ctx.fill();

  if (["gold", "rose", "velvet"].includes(template.decoration)) {
    ctx.strokeStyle = `${template.accent}85`;
    ctx.lineWidth = 5;
    ctx.strokeRect(65, 65, 950, 1790);
    ctx.strokeRect(90, 90, 900, 1740);
  }

  if (["cyber", "electric"].includes(template.decoration)) {
    ctx.strokeStyle = `${template.accent}55`;
    ctx.lineWidth = 3;

    for (let i = 0; i < 7; i++) {
      ctx.strokeRect(90 + i * 15, 100 + i * 15, 900 - i * 30, 1720 - i * 30);
    }
  }

  if (["detty", "neon"].includes(template.decoration)) {
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = `${template.accent}65`;
      ctx.beginPath();
      ctx.arc(
        (i * 173) % width,
        (i * 281) % height,
        8 + (i % 4) * 7,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  if (template.decoration === "scorecard") {
    ctx.strokeStyle = `${template.accent}70`;
    ctx.lineWidth = 3;
    ctx.strokeRect(100, 240, 880, 1260);
  }

  ctx.textAlign = "center";
  ctx.fillStyle = template.accent;
  ctx.font = "bold 38px Arial";
  ctx.fillText(template.badge, width / 2, 330);

  ctx.fillStyle = template.text;
  ctx.font = "bold 100px Arial";

  const headlineStart = template.headline.length === 3 ? 700 : 800;

  template.headline.forEach((line, index) => {
    ctx.fillText(line, width / 2, headlineStart + index * 125);
  });

  ctx.fillStyle = template.muted;
  ctx.font = "42px Arial";
  ctx.fillText("Send me an anonymous confession.", width / 2, 1120);

  if (nickname.trim()) {
    ctx.fillStyle = template.text;
    ctx.font = "bold 48px Arial";
    ctx.fillText(`TO: ${nickname.trim().slice(0, 28)}`, width / 2, 1300);
  }

  ctx.fillStyle = `${template.accent}25`;
  drawRoundedRect(ctx, 110, 1410, 860, 155, 32);

  ctx.fillStyle = template.text;
  ctx.font = "bold 38px Arial";
  ctx.fillText(
    (link.trim() || "Your Spillr link goes here").slice(0, 42),
    width / 2,
    1505,
  );

  ctx.fillStyle = template.accent;
  ctx.font = "bold 58px Arial";
  ctx.fillText("SPILLR", width / 2, 1750);

  ctx.fillStyle = template.muted;
  ctx.font = "30px Arial";
  ctx.fillText("Your words. Their honesty.", width / 2, 1810);
}

function TemplateTile({ template, selected, onClick, hasDiamondAccess }) {
  const locked = template.premium && !hasDiamondAccess;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={
        locked
          ? `${template.name}, Diamond exclusive. Open upgrade.`
          : `Select ${template.name}`
      }
      className={`min-w-0 rounded-xl border p-2.5 text-left transition ${
        selected
          ? "border-pink-400 bg-pink-500/5 ring-1 ring-pink-400/30"
          : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-600"
      }`}
    >
      <div
        className="relative mb-2 flex aspect-[9/12] items-center justify-center overflow-hidden rounded-lg"
        style={{
          background: `linear-gradient(145deg, ${template.colors[0]}, ${template.colors[1]})`,
        }}
      >
        <div
          className="absolute inset-2 rounded-md border opacity-30"
          style={{ borderColor: template.accent }}
        />

        <div className="relative px-2 text-center">
          <p
            className="mb-2 text-[7px] font-bold tracking-widest"
            style={{ color: template.accent }}
          >
            {template.badge}
          </p>

          {template.headline.map((line) => (
            <p
              key={line}
              className="text-xs font-black leading-tight"
              style={{ color: template.text }}
            >
              {line}
            </p>
          ))}

          <p
            className="mt-3 text-[7px] font-black tracking-widest"
            style={{ color: template.accent }}
          >
            SPILLR
          </p>
        </div>

        {locked && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/35">
            <div className="flex items-center gap-1.5 rounded-full border border-cyan-300/40 bg-zinc-950/95 px-2.5 py-1.5 shadow-lg">
              <LockKeyhole size={12} className="text-cyan-300" />
              <span className="text-[9px] font-black tracking-wide text-cyan-200">
                DIAMOND
              </span>
            </div>
          </div>
        )}

        {selected && !locked && (
          <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-pink-500 text-white">
            <Check size={12} />
          </span>
        )}

        {locked && (
          <span className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-cyan-300/40 bg-zinc-950/95">
            <Gem size={13} className="fill-cyan-300 text-cyan-300" />
          </span>
        )}
      </div>

      <p className="truncate text-[11px] font-bold text-zinc-200">
        {template.name}
      </p>

      <div className="mt-1 flex items-center justify-between gap-1">
        <p className="truncate text-[9px] text-zinc-500">{template.category}</p>

        {locked ? (
          <span className="shrink-0 text-[9px] font-bold text-cyan-300">
            Diamond
          </span>
        ) : (
          <span className="shrink-0 text-[9px] font-bold text-emerald-400">
            Free
          </span>
        )}
      </div>
    </button>
  );
}

export default function StatusCard() {
  const canvasRef = useRef(null);

  const [hasDiamondAccess, setHasDiamondAccess] = useState(false);
  const [accessLoading, setAccessLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDiamondAccess() {
      try {
        const response = await fetch("/api/developer-access", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: {
            Accept: "application/json",
          },
          signal: controller.signal,
        });

        const result = await response.json().catch(() => null);

        if (!response.ok || result?.success !== true) {
          throw new Error("Unable to retrieve Diamond access.");
        }

        setHasDiamondAccess(result.access?.hasAccess === true);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("[Spillr Status Studio]", error.message);
          setHasDiamondAccess(false);
        }
      } finally {
        if (!controller.signal.aborted) {
          setAccessLoading(false);
        }
      }
    }

    loadDiamondAccess();

    return () => controller.abort();
  }, []);

  const [selectedId, setSelectedId] = useState("classic-dark");
  const [recentIds, setRecentIds] = useState(getInitialRecent);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [nickname, setNickname] = useState("");
  const [link, setLink] = useState("");
  const [feedback, setFeedback] = useState("");
  const [diamondOpen, setDiamondOpen] = useState(false);
  const [lockedTemplateName, setLockedTemplateName] = useState("");

  const selectedTemplate = templates.find(
    (template) => template.id === selectedId,
  );

  const recentTemplates = [
    ...recentIds
      .map((id) => templates.find((template) => template.id === id))
      .filter(Boolean),
    ...templates.filter((template) => !recentIds.includes(template.id)),
  ].slice(0, 2);

  const visibleTemplates = templates.filter((template) => {
    const query = search.trim().toLowerCase();

    return (
      template.name.toLowerCase().includes(query) ||
      template.category.toLowerCase().includes(query)
    );
  });

  function openDiamond(templateName = "") {
    setLockedTemplateName(templateName);
    setDiamondOpen(true);
  }

  function selectTemplate(template) {
    if (template.premium && !hasDiamondAccess) {
      openDiamond(template.name);
      return;
    }

    setSelectedId(template.id);

    const updated = [
      template.id,
      ...recentIds.filter((id) => id !== template.id),
    ].slice(0, 2);

    setRecentIds(updated);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Keep selection functional if storage is unavailable.
    }

    setFeedback("");
    setGalleryOpen(false);
  }

  function handleDownload() {
    if (selectedTemplate.premium && !hasDiamondAccess) {
      openDiamond(selectedTemplate.name);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = 1080;
    canvas.height = 1920;

    drawTemplate(ctx, selectedTemplate, nickname, link);

    canvas.toBlob((blob) => {
      if (!blob) {
        setFeedback("Could not generate the image. Please try again.");
        return;
      }

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = `spillr-${selectedTemplate.id}.png`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      URL.revokeObjectURL(url);
      setFeedback("Your status card has been downloaded.");
    }, "image/png");
  }

  return (
    <CreatorLayout activeTab="card">
      <section className="mt-6 space-y-6">
        <header>
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-orange-400">
            <Image size={21} className="text-white" />
          </div>

          <p className="text-xs font-bold uppercase tracking-[0.18em] text-pink-400">
            Spillr Studio
          </p>

          <h1 className="mt-2 text-2xl font-black tracking-tight text-white">
            Your status, your style.
          </h1>

          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Choose a design, personalise it and share your Spillr link.
          </p>
        </header>

        {/* Recent templates */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Your templates</h2>
              <p className="mt-1 text-xs text-zinc-500">
                Your two most recently selected designs
              </p>
            </div>

            <span className="flex items-center gap-1 text-[10px] text-zinc-500">
              <Clock3 size={12} />
              Recent
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {recentTemplates.map((template) => (
              <TemplateTile
                key={template.id}
                template={template}
                selected={selectedId === template.id}
                onClick={() => selectTemplate(template)}
                hasDiamondAccess={hasDiamondAccess}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setGalleryOpen(true)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950/70 px-4 py-3 text-xs font-bold text-pink-300 transition hover:border-pink-500/50 hover:bg-zinc-900"
          >
            View more templates
            <span className="text-zinc-500">({templates.length})</span>
          </button>
        </section>

        {/* Personalisation */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
          <div className="mb-4 flex items-center gap-2">
            <Sparkles size={17} className="text-pink-400" />
            <h2 className="text-base font-bold text-white">
              Personalise your card
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="card-nickname"
                className="mb-2 block text-xs font-semibold text-zinc-300"
              >
                Your nickname
              </label>

              <input
                id="card-nickname"
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                maxLength={24}
                placeholder="Enter your nickname"
                className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-pink-500"
              />

              <p className="mt-1.5 text-[10px] text-zinc-500">
                {nickname.length}/24 characters
              </p>
            </div>

            <div>
              <label
                htmlFor="card-link"
                className="mb-2 block text-xs font-semibold text-zinc-300"
              >
                Your Spillr link
              </label>

              <input
                id="card-link"
                type="url"
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder="Paste your public Spillr link"
                className="min-h-11 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-pink-500"
              />
            </div>
          </div>
        </section>

        {/* Live preview */}
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Live preview</h2>
              <p className="mt-1 text-xs text-zinc-500">
                {selectedTemplate.name}
              </p>
            </div>

            <span className="rounded-full border border-zinc-700 px-2.5 py-1 text-[10px] text-zinc-400">
              1080 × 1920
            </span>
          </div>

          <div className="mx-auto w-full max-w-[320px] rounded-2xl border border-zinc-800 bg-zinc-900 p-2.5">
            <div
              className="relative flex aspect-[9/16] flex-col items-center overflow-hidden rounded-xl px-5 py-8 text-center"
              style={{
                background: `linear-gradient(145deg, ${selectedTemplate.colors[0]}, ${selectedTemplate.colors[1]})`,
                color: selectedTemplate.text,
              }}
            >
              <div
                className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full opacity-20 blur-2xl"
                style={{
                  backgroundColor: selectedTemplate.accent,
                }}
              />

              <div
                className="pointer-events-none absolute inset-3 rounded-lg border opacity-30"
                style={{
                  borderColor: selectedTemplate.accent,
                }}
              />

              <p
                className="relative mt-8 text-[9px] font-black tracking-[0.2em]"
                style={{
                  color: selectedTemplate.accent,
                }}
              >
                {selectedTemplate.badge}
              </p>

              <div className="relative mt-14 space-y-2">
                {selectedTemplate.headline.map((line) => (
                  <h3
                    key={line}
                    className="text-3xl font-black leading-tight tracking-tight"
                  >
                    {line}
                  </h3>
                ))}
              </div>

              <p
                className="relative mt-8 text-xs leading-5"
                style={{
                  color: selectedTemplate.muted,
                }}
              >
                Send me an anonymous confession.
              </p>

              {nickname.trim() && (
                <p className="relative mt-8 max-w-full break-words text-sm font-bold">
                  {nickname.trim()}
                </p>
              )}

              <div
                className="relative mt-8 w-full break-all rounded-xl px-3 py-4 text-xs font-bold"
                style={{
                  backgroundColor: `${selectedTemplate.accent}30`,
                }}
              >
                {link.trim() || "Your Spillr link goes here"}
              </div>

              <div className="relative mt-auto pt-8">
                <p
                  className="text-lg font-black tracking-[0.25em]"
                  style={{
                    color: selectedTemplate.accent,
                  }}
                >
                  SPILLR
                </p>

                <p className="mt-2 text-[9px] opacity-75">
                  Your words. Their honesty.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Export */}
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4">
          <button
            type="button"
            onClick={handleDownload}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-orange-400 px-4 py-3 text-sm font-black text-white transition hover:brightness-110 active:scale-[0.99]"
          >
            <Download size={17} />
            Download status card
          </button>

          {feedback && (
            <p
              role="status"
              className="mt-3 text-center text-xs text-emerald-400"
            >
              {feedback}
            </p>
          )}
        </section>

        {/* Diamond collection prompt */}
        <section className="rounded-2xl border border-cyan-400/15 bg-gradient-to-br from-cyan-400/5 to-blue-500/5 p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10">
              <Gem size={20} className="text-cyan-300" />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-white">
                Unlock the Diamond collection
              </h3>

              <p className="mt-1 text-xs leading-5 text-zinc-400">
                Get access to all six premium templates and the full Diamond
                experience.
              </p>

              <button
                type="button"
                onClick={() => openDiamond()}
                className="mt-3 text-xs font-bold text-cyan-300 transition hover:text-cyan-200"
              >
                Explore Diamond →
              </button>
            </div>
          </div>
        </section>
      </section>

      <canvas ref={canvasRef} className="hidden" />

      {/* Full template gallery */}
      {galleryOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setGalleryOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="template-gallery-title"
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl sm:rounded-3xl"
          >
            <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-4">
              <div>
                <h2
                  id="template-gallery-title"
                  className="text-base font-black text-white"
                >
                  Template collection
                </h2>

                <p className="mt-1 text-xs text-zinc-500">
                  9 Free designs · 6 Diamond designs
                </p>
              </div>

              <button
                type="button"
                onClick={() => setGalleryOpen(false)}
                aria-label="Close template collection"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400 transition hover:text-white"
              >
                <X size={17} />
              </button>
            </header>

            <div className="border-b border-zinc-800 p-4">
              <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3">
                <Search size={15} className="shrink-0 text-zinc-500" />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Find a template..."
                  aria-label="Search templates"
                  className="min-h-11 w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-500"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px]">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <Check size={12} />
                  Free
                </span>

                <span className="flex items-center gap-1.5 text-cyan-300">
                  <LockKeyhole size={11} />
                  Diamond exclusive
                </span>
              </div>
            </div>

            <div className="overflow-y-auto p-4">
              <div className="grid grid-cols-3 gap-2.5">
                {visibleTemplates.map((template) => (
                  <TemplateTile
                    key={template.id}
                    template={template}
                    selected={selectedId === template.id}
                    hasDiamondAccess={hasDiamondAccess}
                    onClick={() => selectTemplate(template)}
                  />
                ))}
              </div>

              {visibleTemplates.length === 0 && (
                <p className="py-10 text-center text-sm text-zinc-500">
                  No templates match that search.
                </p>
              )}
            </div>

            <footer className="border-t border-zinc-800 px-4 py-3">
              <p className="text-center text-[10px] text-zinc-500">
                Select a Free design or unlock Diamond to use premium templates.
              </p>
            </footer>
          </section>
        </div>
      )}

      {/* Template-specific Diamond subscription modal */}
      {diamondOpen && (
        <DiamondUpgradeModal
          onClose={() => setDiamondOpen(false)}
          featureName={lockedTemplateName}
        />
      )}
    </CreatorLayout>
  );
}
