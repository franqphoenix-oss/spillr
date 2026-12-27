import { useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  Share2,
  Sparkles,
  Check,
  MessageSquareText,
  Palette,
} from "lucide-react";
import CreatorLayout from "../components/layout/CreatorLayout";

const designs = [
  {
    id: "aurora",
    name: "Aurora",
    category: "Futuristic",
    colors: ["#071827", "#164e63"],
    text: "#ecfeff",
    accent: "#67e8f9",
    muted: "#bae6fd",
    panel: "rgba(8, 47, 73, .72)",
    motif: "rings",
    alignment: "center",
    badge: "THE AURORA EDITION",
  },
  {
    id: "editorial",
    name: "Editorial",
    category: "Magazine",
    colors: ["#f5e8df", "#e7c9b5"],
    text: "#431407",
    accent: "#9a3412",
    muted: "#7c2d12",
    panel: "rgba(255, 247, 237, .72)",
    motif: "editorial",
    alignment: "left",
    badge: "THE LETTER SERIES",
  },
  {
    id: "rose",
    name: "Rose Quartz",
    category: "Expressive",
    colors: ["#831843", "#be185d"],
    text: "#fff1f2",
    accent: "#fbcfe8",
    muted: "#fce7f3",
    panel: "rgba(76, 5, 25, .48)",
    motif: "petals",
    alignment: "center",
    badge: "A LITTLE CONFESSION",
  },
  {
    id: "citrus",
    name: "Citrus Pop",
    category: "Playful",
    colors: ["#d97706", "#ea580c"],
    text: "#fff7ed",
    accent: "#451a03",
    muted: "#ffedd5",
    panel: "rgba(120, 53, 15, .35)",
    motif: "sun",
    alignment: "left",
    badge: "THE GOOD STUFF",
  },
  {
    id: "lavender",
    name: "Lavender Haze",
    category: "Dreamy",
    colors: ["#312e81", "#a78bfa"],
    text: "#faf5ff",
    accent: "#ddd6fe",
    muted: "#ede9fe",
    panel: "rgba(49, 46, 129, .42)",
    motif: "rings",
    alignment: "center",
    badge: "A MOMENT TO KEEP",
  },
  {
    id: "cobalt",
    name: "Cobalt",
    category: "Bold",
    colors: ["#082f49", "#2563eb"],
    text: "#eff6ff",
    accent: "#93c5fd",
    muted: "#dbeafe",
    panel: "rgba(8, 47, 73, .52)",
    motif: "grid",
    alignment: "left",
    badge: "BLUE ENERGY",
  },
  {
    id: "terracotta",
    name: "Terracotta",
    category: "Earthy",
    colors: ["#431407", "#c2410c"],
    text: "#fff7ed",
    accent: "#fdba74",
    muted: "#fed7aa",
    panel: "rgba(67, 20, 7, .48)",
    motif: "sun",
    alignment: "center",
    badge: "THE SLOW EDITION",
  },
  {
    id: "monochrome",
    name: "Monochrome",
    category: "Minimal",
    colors: ["#09090b", "#3f3f46"],
    text: "#ffffff",
    accent: "#e4e4e7",
    muted: "#d4d4d8",
    panel: "rgba(0, 0, 0, .35)",
    motif: "editorial",
    alignment: "left",
    badge: "NOTHING BUT WORDS",
  },
  {
    id: "midnight",
    name: "Midnight Bloom",
    category: "Elegant",
    colors: ["#1e1b4b", "#581c87"],
    text: "#faf5ff",
    accent: "#e9d5ff",
    muted: "#ddd6fe",
    panel: "rgba(30, 27, 75, .48)",
    motif: "petals",
    alignment: "center",
    badge: "AFTER DARK",
  },
  {
    id: "chrome",
    name: "Chrome",
    category: "Modern",
    colors: ["#1f2937", "#64748b"],
    text: "#f8fafc",
    accent: "#bae6fd",
    muted: "#e2e8f0",
    panel: "rgba(15, 23, 42, .48)",
    motif: "grid",
    alignment: "center",
    badge: "THE CHROME EDIT",
  },
  {
    id: "sunset",
    name: "Sunset Film",
    category: "Warm",
    colors: ["#7c2d12", "#f97316"],
    text: "#fff7ed",
    accent: "#fde68a",
    muted: "#ffedd5",
    panel: "rgba(124, 45, 18, .45)",
    motif: "sun",
    alignment: "left",
    badge: "GOLDEN HOUR",
  },
  {
    id: "botanical",
    name: "Botanical",
    category: "Natural",
    colors: ["#022c22", "#15803d"],
    text: "#ecfdf5",
    accent: "#86efac",
    muted: "#bbf7d0",
    panel: "rgba(2, 44, 34, .5)",
    motif: "petals",
    alignment: "center",
    badge: "GROW THROUGH IT",
  },
];

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const words = String(text || "")
    .trim()
    .split(/\s+/);
  const lines = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;

    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;

      if (lines.length === maxLines) break;
    } else {
      line = candidate;
    }
  }

  if (line && lines.length < maxLines) {
    lines.push(line);
  }

  const shownWords = lines.join(" ").split(/\s+/).filter(Boolean).length;

  if (shownWords < words.filter(Boolean).length && lines.length) {
    let last = lines[lines.length - 1];

    while (last.length && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }

    lines[lines.length - 1] = `${last.trim()}…`;
  }

  return lines;
}

function drawMotif(ctx, design) {
  const accent = design.accent;

  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 4;

  if (design.motif === "rings") {
    [150, 230, 310].forEach((radius) => {
      ctx.beginPath();
      ctx.arc(930, 260, radius, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  if (design.motif === "grid") {
    for (let x = 80; x < 1080; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1920);
      ctx.stroke();
    }

    for (let y = 80; y < 1920; y += 100) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1080, y);
      ctx.stroke();
    }
  }

  if (design.motif === "petals") {
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.translate(900, 250);
      ctx.rotate((Math.PI * 2 * i) / 8);
      ctx.beginPath();
      ctx.ellipse(0, -100, 38, 110, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (design.motif === "sun") {
    ctx.beginPath();
    ctx.arc(900, 240, 170, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12;
      ctx.beginPath();
      ctx.moveTo(900 + Math.cos(angle) * 205, 240 + Math.sin(angle) * 205);
      ctx.lineTo(900 + Math.cos(angle) * 280, 240 + Math.sin(angle) * 280);
      ctx.stroke();
    }
  }

  if (design.motif === "editorial") {
    ctx.globalAlpha = 0.4;
    ctx.fillRect(80, 80, 920, 5);
    ctx.fillRect(80, 1840, 920, 5);
  }

  ctx.restore();
}

function drawWrapped(ctx, text, x, y, maxWidth, maxLines, lineHeight) {
  const lines = wrapText(ctx, text, maxWidth, maxLines);

  lines.forEach((line, index) => {
    ctx.fillText(line, x, y + index * lineHeight);
  });
}

function drawPost(ctx, design, message, reply) {
  const width = 1080;
  const height = 1920;
  const gradient = ctx.createLinearGradient(0, 0, width, height);

  gradient.addColorStop(0, design.colors[0]);
  gradient.addColorStop(1, design.colors[1]);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  drawMotif(ctx, design);

  const left = design.alignment === "left";
  const textX = left ? 150 : width / 2;
  const align = left ? "left" : "center";

  ctx.textAlign = align;
  ctx.fillStyle = design.accent;
  ctx.font = "bold 30px Arial";
  ctx.fillText(design.badge, textX, 190);

  ctx.fillStyle = design.text;
  ctx.font = "bold 66px Arial";
  ctx.fillText("A MESSAGE.", textX, 300);

  ctx.fillStyle = design.panel;
  roundedRect(ctx, 90, 370, 900, 510, 38);

  ctx.textAlign = "left";
  ctx.fillStyle = design.accent;
  ctx.font = "bold 28px Arial";
  ctx.fillText("ANONYMOUS MESSAGE", 150, 460);

  ctx.fillStyle = design.text;
  ctx.font = "44px Georgia";
  drawWrapped(ctx, message, 150, 545, 780, 7, 62);

  ctx.fillStyle = design.panel;
  roundedRect(ctx, 90, 940, 900, 570, 38);

  ctx.fillStyle = design.accent;
  ctx.font = "bold 28px Arial";
  ctx.fillText("MY RESPONSE", 150, 1030);

  ctx.fillStyle = design.text;
  ctx.font = "46px Georgia";
  drawWrapped(
    ctx,
    reply || "Your response goes here...",
    150,
    1125,
    780,
    7,
    66,
  );

  ctx.fillStyle = design.accent;
  ctx.textAlign = "center";
  ctx.font = "bold 58px Arial";
  ctx.fillText("SPILLR", width / 2, 1740);

  ctx.fillStyle = design.muted;
  ctx.font = "26px Arial";
  ctx.fillText("YOUR WORDS. THEIR HONESTY.", width / 2, 1800);
}

function DesignTile({ design, selected, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-w-0 overflow-hidden rounded-xl border text-left transition ${
        selected
          ? "border-pink-400 ring-2 ring-pink-500/30"
          : "border-zinc-800 hover:border-zinc-600"
      }`}
    >
      <div
        className="relative flex aspect-[4/5] flex-col justify-between overflow-hidden p-3"
        style={{
          background: `linear-gradient(145deg, ${design.colors[0]}, ${design.colors[1]})`,
          color: design.text,
        }}
      >
        <span
          className="text-[8px] font-black tracking-widest"
          style={{ color: design.accent }}
        >
          {design.badge}
        </span>

        <div className="relative">
          <div
            className="mb-2 h-px w-full opacity-40"
            style={{ background: design.accent }}
          />
          <p className="text-sm font-black leading-tight">A MESSAGE.</p>
          <p className="mt-1 text-[9px] opacity-70">MY RESPONSE.</p>
        </div>

        {selected && (
          <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-pink-500 text-white">
            <Check size={12} />
          </span>
        )}
      </div>

      <div className="bg-zinc-900 p-2.5">
        <p className="truncate text-[11px] font-bold text-white">
          {design.name}
        </p>
        <p className="mt-0.5 text-[9px] text-zinc-500">{design.category}</p>
      </div>
    </button>
  );
}

export default function PostStudio() {
  const location = useLocation();
  const navigate = useNavigate();
  const canvasRef = useRef(null);

  // Only the selected message text enters this screen.
  const messageText =
    typeof location.state?.messageText === "string"
      ? location.state.messageText
      : "";

  const [reply, setReply] = useState("");
  const [selectedId, setSelectedId] = useState("aurora");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedDesign = designs.find((item) => item.id === selectedId);

  function createBlob() {
    return new Promise((resolve, reject) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        reject(new Error("Image canvas is unavailable."));
        return;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Image rendering is unavailable."));
        return;
      }

      canvas.width = 1080;
      canvas.height = 1920;

      drawPost(ctx, selectedDesign, messageText, reply);

      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error("Could not generate the image."));
          return;
        }

        resolve(blob);
      }, "image/png");
    });
  }

  async function downloadImage(blob) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = `spillr-response-${selectedDesign.id}.png`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function handleDownload() {
    if (busy) return;

    setBusy(true);
    setFeedback("");

    try {
      const blob = await createBlob();
      await downloadImage(blob);
      setFeedback("Your Spillr response card is ready.");
    } catch (error) {
      setFeedback(error.message || "Unable to create your image.");
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    if (busy) return;

    setBusy(true);
    setFeedback("");

    try {
      const blob = await createBlob();
      const file = new File(
        [blob],
        `spillr-response-${selectedDesign.id}.png`,
        { type: "image/png" },
      );

      if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: "My Spillr response",
        });

        setFeedback("Share completed.");
      } else {
        await downloadImage(blob);
        setFeedback("Image downloaded. You can now share it.");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        setFeedback(error.message || "Unable to share this image.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!messageText.trim()) {
    return (
      <CreatorLayout activeTab="inbox">
        <section className="mx-auto mt-8 max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center">
          <MessageSquareText className="mx-auto mb-3 text-pink-400" size={30} />
          <h1 className="text-lg font-black text-white">No message selected</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Open a confession from your inbox to create a response post.
          </p>
          <button
            type="button"
            onClick={() => navigate("/inbox")}
            className="mt-5 min-h-11 w-full rounded-xl bg-gradient-to-r from-pink-500 to-orange-400 px-4 text-sm font-black text-white"
          >
            Return to inbox
          </button>
        </section>
      </CreatorLayout>
    );
  }

  return (
    <CreatorLayout activeTab="inbox">
      <section className="mx-auto w-full max-w-2xl space-y-5 pb-8">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/inbox")}
            aria-label="Back to inbox"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-300"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-pink-400">
              Spillr Studio
            </p>
            <h1 className="text-xl font-black text-white sm:text-2xl">
              Make it a post.
            </h1>
          </div>

          <span className="flex items-center gap-1 rounded-full border border-pink-400/20 bg-pink-500/10 px-2.5 py-1.5 text-[10px] font-bold text-pink-300">
            <Sparkles size={12} />
            12 designs
          </span>
        </header>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="mb-3 flex items-center gap-2">
            <MessageSquareText size={16} className="text-pink-400" />
            <h2 className="text-sm font-bold text-white">
              The anonymous message
            </h2>
          </div>

          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-zinc-200">
            {messageText}
          </p>

          <p className="mt-3 text-[10px] text-zinc-500">
            The sender remains anonymous.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <div className="mb-3 flex items-center gap-2">
            <MessageSquareText size={16} className="text-pink-400" />
            <h2 className="text-sm font-bold text-white">Your response</h2>
          </div>

          <textarea
            value={reply}
            onChange={(event) => {
              setReply(event.target.value);
              setFeedback("");
            }}
            maxLength={320}
            rows={4}
            placeholder="Write something worth sharing..."
            className="w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-sm leading-6 text-white outline-none placeholder:text-zinc-500 focus:border-pink-500"
          />

          <p className="mt-1 text-right text-[10px] text-zinc-500">
            {reply.length}/320
          </p>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Palette size={16} className="text-pink-400" />
                <h2 className="text-sm font-bold text-white">
                  Choose your style
                </h2>
              </div>
              <p className="mt-1 text-[11px] text-zinc-500">
                Twelve different looks. Pick your favourite.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setGalleryOpen((open) => !open)}
              className="shrink-0 text-xs font-bold text-pink-300"
            >
              {galleryOpen ? "Close" : "All designs"}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {(galleryOpen ? designs : designs.slice(0, 6)).map((design) => (
              <DesignTile
                key={design.id}
                design={design}
                selected={selectedId === design.id}
                onClick={() => setSelectedId(design.id)}
              />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-white">Live preview</h2>
              <p className="mt-1 text-[11px] text-zinc-500">
                {selectedDesign.name} · Story format
              </p>
            </div>
            <span className="text-[10px] text-zinc-500">1080 × 1920</span>
          </div>

          <div className="mx-auto w-full max-w-[320px] rounded-2xl border border-zinc-800 bg-zinc-900 p-2">
            <div
              className="relative flex aspect-[9/16] flex-col overflow-hidden rounded-xl p-5"
              style={{
                background: `linear-gradient(145deg, ${selectedDesign.colors[0]}, ${selectedDesign.colors[1]})`,
                color: selectedDesign.text,
              }}
            >
              <div
                className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full opacity-20 blur-2xl"
                style={{ background: selectedDesign.accent }}
              />

              <div
                className="relative mb-5 text-[8px] font-black tracking-[0.18em]"
                style={{ color: selectedDesign.accent }}
              >
                {selectedDesign.badge}
              </div>

              <h3 className="relative text-2xl font-black tracking-tight">
                A MESSAGE.
              </h3>

              <div
                className="relative mt-5 rounded-xl border p-3"
                style={{
                  background: selectedDesign.panel,
                  borderColor: `${selectedDesign.accent}55`,
                }}
              >
                <p
                  className="mb-2 text-[8px] font-black tracking-widest"
                  style={{ color: selectedDesign.accent }}
                >
                  ANONYMOUS MESSAGE
                </p>
                <p className="max-h-28 overflow-hidden whitespace-pre-wrap break-words text-xs leading-5">
                  {messageText}
                </p>
              </div>

              <div
                className="relative mt-4 rounded-xl border p-3"
                style={{
                  background: selectedDesign.panel,
                  borderColor: `${selectedDesign.accent}55`,
                }}
              >
                <p
                  className="mb-2 text-[8px] font-black tracking-widest"
                  style={{ color: selectedDesign.accent }}
                >
                  MY RESPONSE
                </p>
                <p className="max-h-32 overflow-hidden whitespace-pre-wrap break-words text-sm leading-6">
                  {reply || "Your response goes here..."}
                </p>
              </div>

              <div className="relative mt-auto pt-5 text-center">
                <p
                  className="text-lg font-black tracking-[0.2em]"
                  style={{ color: selectedDesign.accent }}
                >
                  SPILLR
                </p>
                <p className="mt-1 text-[8px] tracking-widest opacity-70">
                  YOUR WORDS. THEIR HONESTY.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleDownload}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-xs font-bold text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-50"
          >
            <Download size={16} />
            Download PNG
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleShare}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-orange-400 px-3 text-xs font-black text-white transition hover:brightness-110 disabled:opacity-50"
          >
            <Share2 size={16} />
            Share response
          </button>
        </section>

        {busy && (
          <p role="status" className="text-center text-xs text-zinc-400">
            Preparing your image...
          </p>
        )}

        {feedback && (
          <p role="status" className="text-center text-xs text-emerald-400">
            {feedback}
          </p>
        )}

        <p className="text-center text-[10px] leading-5 text-zinc-600">
          Spillr creates the image. Your social platform controls where you
          publish it.
        </p>
      </section>

      <canvas ref={canvasRef} className="hidden" />
    </CreatorLayout>
  );
}
