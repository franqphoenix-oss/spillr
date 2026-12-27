import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Send, Sparkles, ShieldCheck } from "lucide-react";

const MAX_MESSAGE_LENGTH = 500;

export default function PublicSend() {
  const { slug } = useParams();

  const [inbox, setInbox] = useState(null);
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadPublicInbox() {
      setIsLoading(true);
      setLoadError("");
      setInbox(null);

      try {
        const response = await fetch(
          `/api/public-inbox?slug=${encodeURIComponent(slug)}`,
          {
            method: "GET",
            cache: "no-store",
            headers: {
              Accept: "application/json",
            },
            signal: controller.signal,
          },
        );

        const result = await response.json().catch(() => null);

        if (!response.ok || result?.success !== true) {
          throw new Error(result?.error || "Unable to load this Spillr link.");
        }

        setInbox(result.inbox);
      } catch (error) {
        if (error.name === "AbortError") return;

        setLoadError(error.message || "Unable to load this Spillr link.");
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadPublicInbox();

    return () => controller.abort();
  }, [slug]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      setFeedback("Please write a message first.");
      setFeedbackType("error");
      return;
    }

    if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      setFeedback("Your message is too long.");
      setFeedbackType("error");
      return;
    }

    setIsSubmitting(true);
    setFeedback("");
    setFeedbackType("");

    try {
      const response = await fetch("/api/submit-message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          slug,
          message: trimmedMessage,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success !== true) {
        throw new Error(result?.error || "Unable to send your message.");
      }

      setMessage("");
      setFeedback("Your anonymous message has been sent!");
      setFeedbackType("success");
    } catch (error) {
      setFeedback(
        error.message || "Unable to send your message. Please retry.",
      );
      setFeedbackType("error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-3 py-6 text-white sm:px-4 sm:py-8">
      <div className="w-full max-w-md">
        <header className="mb-8 flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-orange-400 text-xl font-black">
            S
          </span>

          <span className="text-xl font-black tracking-tight">spillr</span>

          <Sparkles size={17} className="text-pink-400" />
        </header>

        {isLoading ? (
          <section
            role="status"
            className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-7 text-center"
          >
            <div className="mx-auto mb-4 h-7 w-7 animate-spin rounded-full border-2 border-zinc-700 border-t-pink-400" />

            <p className="text-sm font-semibold text-zinc-300">
              Loading Spillr inbox...
            </p>
          </section>
        ) : loadError ? (
          <section
            role="alert"
            className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-6 text-center"
          >
            <h1 className="text-xl font-black text-white">
              Spillr link unavailable
            </h1>

            <p className="mt-3 text-sm leading-6 text-zinc-400">{loadError}</p>
          </section>
        ) : inbox ? (
          <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4 shadow-2xl sm:p-7">
            <div className="mb-6 text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-500/20 bg-pink-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-pink-300">
                <Sparkles size={12} />
                Anonymous message
              </span>

              <h1 className="mt-5 break-words text-3xl font-black tracking-tight">
                {inbox.nickname}
              </h1>

              <p className="mt-3 text-sm leading-6 text-zinc-400">
                Send an anonymous message. Be honest, be real, and keep it
                respectful.
              </p>
            </div>

            <div className="mb-5 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                Their question
              </p>

              <p className="mt-2 break-words text-sm font-semibold leading-6 text-white">
                {inbox.customPrompt ||
                  "Got something to tell me? Send an anonymous message."}
              </p>
            </div>

            <form onSubmit={handleSubmit}>
              <label
                htmlFor="anonymous-message"
                className="mb-2 block text-sm font-bold text-zinc-200"
              >
                Your anonymous message
              </label>

              <textarea
                id="anonymous-message"
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value);
                  setFeedback("");
                  setFeedbackType("");
                }}
                maxLength={MAX_MESSAGE_LENGTH}
                rows={6}
                placeholder="Type your message here..."
                disabled={isSubmitting}
                className="w-full resize-none rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-sm leading-6 text-white outline-none transition placeholder:text-zinc-600 focus:border-pink-500 disabled:opacity-60"
              />

              <div className="mt-2 flex justify-end">
                <span className="text-xs text-zinc-500">
                  {message.length}/{MAX_MESSAGE_LENGTH}
                </span>
              </div>

              {feedback && (
                <p
                  role="status"
                  className={`mt-3 text-xs leading-5 ${
                    feedbackType === "success"
                      ? "text-emerald-400"
                      : "text-amber-400"
                  }`}
                >
                  {feedback}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-orange-400 px-5 py-4 text-sm font-black text-white shadow-lg shadow-pink-500/10 transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send size={17} />
                {isSubmitting ? "Sending..." : "Send Anonymously"}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-center gap-2 text-xs text-zinc-500">
              <ShieldCheck size={15} className="text-emerald-400" />
              <span>No account needed to send a message.</span>
            </div>
          </section>
        ) : null}

        <footer className="mt-7 text-center text-xs text-zinc-600">
          Made for the moments you can't say out loud.
          <span className="mt-2 block font-bold tracking-wide">
            SPILLR © 2026
          </span>
        </footer>
      </div>
    </main>
  );
}
