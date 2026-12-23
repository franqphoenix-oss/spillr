import { useRef, useState } from "react";
import { X, Sparkles, Download, Image } from "lucide-react";

export default function StatusCardModal({ onClose }) {
  const canvasRef = useRef(null);

  const [nickname, setNickname] = useState("");
  const [link, setLink] = useState("");
  const [feedback, setFeedback] = useState("");

  function drawCard() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const width = 1080;
    const height = 1920;

    canvas.width = width;
    canvas.height = height;

    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#be185d");
    gradient.addColorStop(0.5, "#e11d48");
    gradient.addColorStop(1, "#f97316");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Decorative background circles
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.beginPath();
    ctx.arc(950, 250, 330, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(100, 1650, 280, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = "center";

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 42px Arial";
    ctx.fillText("✦  2026 YEAR-END EDITION  ✦", width / 2, 350);

    ctx.font = "bold 110px Arial";
    ctx.fillText("GOT", width / 2, 700);
    ctx.fillText("SOMETHING", width / 2, 835);
    ctx.fillText("TO TELL ME?", width / 2, 970);

    ctx.font = "42px Arial";
    ctx.fillText("Send me an anonymous confession.", width / 2, 1100);

    if (nickname.trim()) {
      ctx.font = "bold 48px Arial";
      ctx.fillText(`To: ${nickname.trim()}`, width / 2, 1300);
    }

    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath();
    ctx.roundRect(130, 1400, 820, 150, 35);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 40px Arial";

    const displayLink = link.trim() || "Your Spillr link goes here";
    ctx.fillText(displayLink.slice(0, 34), width / 2, 1490);

    ctx.font = "bold 42px Arial";
    ctx.fillText("SPILLR", width / 2, 1740);

    ctx.font = "30px Arial";
    ctx.fillText("Your words. Their honesty.", width / 2, 1800);
  }

  function handleDownload() {
    const canvas = canvasRef.current;

    if (!canvas) return;

    drawCard();

    canvas.toBlob((blob) => {
      if (!blob) {
        setFeedback("Could not generate the image. Please try again.");
        return;
      }

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = "spillr-status-card.png";
      anchor.click();

      URL.revokeObjectURL(url);
      setFeedback("Your status card has been downloaded.");
    }, "image/png");
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="status-card-title"
        onClick={(event) => event.stopPropagation()}
        className="relative my-auto w-full max-w-md rounded-3xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close status card studio"
          className="absolute right-4 top-4 rounded-xl p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
        >
          <X size={19} />
        </button>

        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-orange-400">
          <Image size={23} className="text-white" />
        </div>

        <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-pink-400">
          Spillr Studio
        </p>

        <h2 id="status-card-title" className="text-2xl font-black text-white">
          Create your status card
        </h2>

        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Customise your card and download it to share with your friends.
        </p>

        <div className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="card-nickname"
              className="mb-2 block text-xs font-bold text-zinc-300"
            >
              Your nickname
            </label>
            <input
              id="card-nickname"
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              maxLength={24}
              placeholder="Enter your nickname"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-white outline-none focus:border-pink-500"
            />
          </div>

          <div>
            <label
              htmlFor="card-link"
              className="mb-2 block text-xs font-bold text-zinc-300"
            >
              Your Spillr link
            </label>
            <input
              id="card-link"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              placeholder="Paste your public Spillr link"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-white outline-none focus:border-pink-500"
            />
          </div>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 p-3">
          <div className="relative aspect-[9/16] overflow-hidden rounded-xl bg-gradient-to-br from-pink-700 via-rose-600 to-orange-500 p-5 text-center">
            <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/10" />
            <div className="absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-white/10" />

            <div className="relative flex h-full flex-col items-center justify-center">
              <p className="text-[10px] font-bold tracking-[0.2em] text-white/80">
                2026 YEAR-END EDITION
              </p>

              <h3 className="mt-10 text-3xl font-black leading-tight text-white">
                GOT SOMETHING TO TELL ME?
              </h3>

              <p className="mt-5 text-xs text-white/90">
                Send me an anonymous confession.
              </p>

              {nickname.trim() && (
                <p className="mt-7 text-sm font-bold text-white">
                  To: {nickname}
                </p>
              )}

              <div className="mt-8 w-full break-all rounded-xl bg-black/20 px-3 py-4 text-xs font-bold text-white">
                {link.trim() || "Your Spillr link goes here"}
              </div>

              <p className="mt-auto text-sm font-black tracking-widest text-white">
                SPILLR
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-orange-400 px-5 py-4 text-sm font-black text-white transition hover:brightness-110 active:scale-[0.98]"
        >
          <Download size={17} />
          Download Status Card
        </button>

        {feedback && (
          <p
            role="status"
            className="mt-3 text-center text-xs text-emerald-400"
          >
            {feedback}
          </p>
        )}

        <canvas ref={canvasRef} className="hidden" />
      </section>
    </div>
  );
}
