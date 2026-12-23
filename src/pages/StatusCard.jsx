import { useRef, useState } from "react";
import { Download, Image, Sparkles } from "lucide-react";
import CreatorLayout from "../components/layout/CreatorLayout";

export default function StatusCard() {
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

    setFeedback("");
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
    <CreatorLayout activeTab="card">
      <section className="mt-8">
        <div className="mb-7">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-orange-400">
            <Image size={23} className="text-white" />
          </div>

          <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-pink-400">
            Spillr Studio
          </p>

          <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
            Your status, your style.
          </h1>

          <p className="mt-3 max-w-xl text-base leading-7 text-zinc-400">
            Create a shareable card for your WhatsApp Status and invite people
            to send you anonymous messages.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6">
            <div className="mb-6">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-pink-400" />
                <h2 className="text-lg font-bold text-white">
                  Personalise your card
                </h2>
              </div>

              <p className="mt-2 text-sm leading-6 text-zinc-400">
                Add your details below. Your preview updates as you type.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <label
                  htmlFor="card-nickname"
                  className="mb-2 block text-sm font-semibold text-zinc-200"
                >
                  Your nickname
                </label>

                <input
                  id="card-nickname"
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  maxLength={24}
                  placeholder="Enter your nickname"
                  className="min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-base text-white outline-none transition placeholder:text-zinc-500 focus:border-pink-500"
                />

                <p className="mt-2 text-xs text-zinc-500">
                  {nickname.length}/24 characters
                </p>
              </div>

              <div>
                <label
                  htmlFor="card-link"
                  className="mb-2 block text-sm font-semibold text-zinc-200"
                >
                  Your Spillr link
                </label>

                <input
                  id="card-link"
                  type="url"
                  value={link}
                  onChange={(event) => setLink(event.target.value)}
                  placeholder="Paste your public Spillr link"
                  className="min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-base text-white outline-none transition placeholder:text-zinc-500 focus:border-pink-500"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              className="mt-7 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-orange-400 px-5 py-4 text-base font-bold text-white transition hover:brightness-110 active:scale-[0.98]"
            >
              <Download size={19} />
              Download status card
            </button>

            {feedback && (
              <p
                role="status"
                className="mt-4 text-center text-sm text-emerald-400"
              >
                {feedback}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-white">Live preview</h2>

              <span className="rounded-full border border-zinc-700 px-3 py-1 text-xs font-medium text-zinc-400">
                9:16 format
              </span>
            </div>

            <div className="mx-auto w-full max-w-[360px] rounded-3xl border border-zinc-800 bg-zinc-900 p-3 sm:p-4">
              <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-gradient-to-br from-pink-700 via-rose-600 to-orange-500 p-5 text-center sm:p-6">
                <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/10" />
                <div className="absolute -bottom-12 -left-12 h-40 w-40 rounded-full bg-white/10" />

                <div className="relative flex h-full flex-col items-center justify-center">
                  <p className="text-[11px] font-bold tracking-[0.2em] text-white/80">
                    2026 YEAR-END EDITION
                  </p>

                  <h3 className="mt-10 text-3xl font-black leading-tight text-white sm:text-4xl">
                    GOT SOMETHING TO TELL ME?
                  </h3>

                  <p className="mt-5 text-sm text-white/90">
                    Send me an anonymous confession.
                  </p>

                  {nickname.trim() && (
                    <p className="mt-7 max-w-full break-words text-base font-bold text-white">
                      To: {nickname.trim()}
                    </p>
                  )}

                  <div className="mt-8 w-full break-all rounded-xl bg-black/20 px-3 py-4 text-sm font-bold text-white">
                    {link.trim() || "Your Spillr link goes here"}
                  </div>

                  <p className="mt-auto text-base font-black tracking-widest text-white">
                    SPILLR
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-3 text-center text-sm leading-6 text-zinc-500">
              Preview of the card that will be saved to your device.
            </p>
          </div>
        </div>
      </section>

      <canvas ref={canvasRef} className="hidden" />
    </CreatorLayout>
  );
}
