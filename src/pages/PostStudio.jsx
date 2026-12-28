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
    panel: "rgba(255, 247, 237, .78)",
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

const EXPORT_WIDTH = 1080;
const EXPORT_HEIGHT = 1440;

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function wrapText(ctx, value, maxWidth, maxLines) {
  const words = String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  const lines = [];
  let line = "";
  let truncated = false;

  for (const originalWord of words) {
    let word = originalWord;

    // Break unusually long words instead of letting them escape the card.
    while (ctx.measureText(word).width > maxWidth) {
      let chunk = "";

      for (const character of word) {
        if (chunk && ctx.measureText(chunk + character).width > maxWidth) {
          if (line) {
            lines.push(line);
            line = "";
          }

          if (lines.length >= maxLines) {
            truncated = true;
            break;
          }

          lines.push(chunk);
          chunk = "";
        }

        chunk += character;
      }

      if (truncated) break;

      word = chunk;
      if (!word) break;
    }

    if (truncated) break;

    const candidate = line ? `${line} ${word}` : word;

    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;

      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
    } else {
      line = candidate;
    }
  }

  if (!truncated && line && lines.length < maxLines) {
    lines.push(line);
  }

  if (truncated && lines.length) {
    let last = lines[lines.length - 1];

    while (last.length && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }

    lines[lines.length - 1] = `${last.trim()}…`;
  }

  return { lines, truncated };
}

function drawMotif(ctx, design) {
  ctx.save();

  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = design.accent;
  ctx.fillStyle = design.accent;
  ctx.lineWidth = 4;

  if (design.motif === "rings") {
    [120, 190, 260].forEach((radius) => {
      ctx.beginPath();
      ctx.arc(930, 220, radius, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  if (design.motif === "grid") {
    for (let x = 80; x < EXPORT_WIDTH; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, EXPORT_HEIGHT);
      ctx.stroke();
    }

    for (let y = 80; y < EXPORT_HEIGHT; y += 100) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(EXPORT_WIDTH, y);
      ctx.stroke();
    }
  }

  if (design.motif === "petals") {
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.translate(910, 230);
      ctx.rotate((Math.PI * 2 * i) / 8);

      ctx.beginPath();
      ctx.ellipse(0, -85, 32, 95, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  if (design.motif === "sun") {
    ctx.beginPath();
    ctx.arc(910, 230, 135, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12;

      ctx.beginPath();
      ctx.moveTo(910 + Math.cos(angle) * 165, 230 + Math.sin(angle) * 165);
      ctx.lineTo(910 + Math.cos(angle) * 220, 230 + Math.sin(angle) * 220);
      ctx.stroke();
    }
  }

  if (design.motif === "editorial") {
    ctx.globalAlpha = 0.3;
    ctx.fillRect(80, 80, 920, 5);
    ctx.fillRect(80, 1360, 920, 5);
  }

  ctx.restore();
}

function drawPost(ctx, design, message) {
  const width = EXPORT_WIDTH;
  const height = EXPORT_HEIGHT;

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, design.colors[0]);
  gradient.addColorStop(1, design.colors[1]);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  drawMotif(ctx, design);

  const isLeft = design.alignment === "left";
  const headingX = isLeft ? 150 : width / 2;
  const headingAlign = isLeft ? "left" : "center";

  // Top label.
  ctx.textAlign = headingAlign;
  ctx.fillStyle = design.accent;
  ctx.font = "bold 28px Arial, sans-serif";
  ctx.fillText(design.badge, headingX, 225);

  // Main heading.
  ctx.fillStyle = design.text;
  ctx.font = "bold 68px Arial, sans-serif";
  ctx.fillText("A MESSAGE.", headingX, 340);

  // Fit the message into a predictable card area.
  const messageWidth = 770;
  let fontSize = 46;
  let lineHeight = 60;
  let wrapped;

  while (fontSize >= 34) {
    ctx.font = `${fontSize}px Georgia, "Times New Roman", serif`;
    wrapped = wrapText(ctx, message, messageWidth, 10);

    if (!wrapped.truncated) break;

    fontSize -= 2;
  }

  ctx.font = `${fontSize}px Georgia, "Times New Roman", serif`;
  wrapped = wrapText(ctx, message, messageWidth, 10);

  const cardHeight = Math.min(
    740,
    Math.max(310, 190 + wrapped.lines.length * lineHeight),
  );

  // The card is vertically centred in the available middle section.
  const regionTop = 420;
  const regionHeight = 750;
  const cardTop = regionTop + (regionHeight - cardHeight) / 2;

  // Card background.
  ctx.fillStyle = design.panel;
  roundedRect(ctx, 90, cardTop, 900, cardHeight, 42);

  // Subtle card border.
  ctx.beginPath();
  ctx.roundRect(90, cardTop, 900, cardHeight, 42);
  ctx.strokeStyle = `${design.accent}70`;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Message label.
  ctx.textAlign = "left";
  ctx.fillStyle = design.accent;
  ctx.font = "bold 27px Arial, sans-serif";
  ctx.fillText("ANONYMOUS MESSAGE", 150, cardTop + 82);

  // Message typography.
  ctx.fillStyle = design.text;
  ctx.font = `${fontSize}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = isLeft ? "left" : "center";

  const messageX = isLeft ? 150 : width / 2;
  const messageY =
    cardTop +
    155 +
    Math.max(0, (cardHeight - 190 - wrapped.lines.length * lineHeight) / 2);

  wrapped.lines.forEach((line, index) => {
    ctx.fillText(line, messageX, messageY + index * lineHeight);
  });

  // Branding footer.
  ctx.textAlign = "center";
  ctx.fillStyle = design.accent;
  ctx.font = "bold 54px Arial, sans-serif";
  ctx.fillText("SPILLR", width / 2, 1290);

  ctx.fillStyle = design.muted;
  ctx.font = "24px Arial, sans-serif";
  ctx.fillText("YOUR WORDS. THEIR HONESTY.", width / 2, 1340);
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
          className="text-[8px] font-bold tracking-[0.16em]"
          style={{ color: design.accent }}
        >
          {design.badge}
        </span>

        <div className="relative">
          <div
            className="mb-2 h-px w-full opacity-40"
            style={{ background: design.accent }}
          />

          <p className="text-sm font-bold leading-tight">A MESSAGE.</p>

          <p
            className="mt-2 line-clamp-2 text-[11px] leading-4"
            style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
          >
            A note worth sharing.
          </p>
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

  // Only the selected anonymous message enters this screen.
  const messageText =
    typeof location.state?.messageText === "string"
      ? location.state.messageText
      : "";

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

      canvas.width = EXPORT_WIDTH;
      canvas.height = EXPORT_HEIGHT;

      drawPost(ctx, selectedDesign, messageText);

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
    anchor.download = `spillr-message-${selectedDesign.id}.png`;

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
      setFeedback("Your message card is ready.");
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

      const file = new File([blob], `spillr-message-${selectedDesign.id}.png`, {
        type: "image/png",
      });

      if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: "A message from Spillr",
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
            Open a confession from your inbox to create a message card.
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
                {selectedDesign.name} · Portrait format
              </p>
            </div>

            <span className="text-[10px] text-zinc-500">1080 × 1440</span>
          </div>

          <div className="mx-auto w-full max-w-[360px] rounded-2xl border border-zinc-800 bg-zinc-900 p-2">
            <div
              className="relative flex aspect-[3/4] flex-col overflow-hidden rounded-xl p-5"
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
                className="relative mb-5 text-[8px] font-bold tracking-[0.18em]"
                style={{ color: selectedDesign.accent }}
              >
                {selectedDesign.badge}
              </div>

              <h3
                className="relative text-2xl font-black tracking-tight"
                style={{
                  textAlign: selectedDesign.alignment,
                }}
              >
                A MESSAGE.
              </h3>

              <div
                className="relative my-5 flex flex-1 flex-col justify-center rounded-2xl border p-5"
                style={{
                  background: selectedDesign.panel,
                  borderColor: `${selectedDesign.accent}70`,
                }}
              >
                <p
                  className="mb-4 text-[9px] font-bold tracking-[0.16em]"
                  style={{ color: selectedDesign.accent }}
                >
                  ANONYMOUS MESSAGE
                </p>

                <p
                  className="whitespace-pre-wrap break-words text-sm leading-6"
                  style={{
                    fontFamily: 'Georgia, "Times New Roman", serif',
                    textAlign: selectedDesign.alignment,
                    display: "-webkit-box",
                    WebkitBoxOrient: "vertical",
                    WebkitLineClamp: 10,
                    overflow: "hidden",
                  }}
                >
                  {messageText}
                </p>
              </div>

              <div className="relative mt-auto pt-3 text-center">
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
            Share card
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
