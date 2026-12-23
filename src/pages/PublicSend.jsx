import { useState } from "react";
import { useParams } from "react-router-dom";
import { Send, Sparkles, ShieldCheck } from "lucide-react";

const MAX_MESSAGE_LENGTH = 500;

export default function PublicSend() {
  const { slug } = useParams();

  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState("");

  function handleSubmit(event) {
    event.preventDefault();

    const trimmedMessage = message.trim();

    if (!trimmedMessage) {
      setFeedback("Please write a message first.");
      return;
    }

    if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
      setFeedback("Your message is too long.");
      return;
    }

    setFeedback(
      "Message submission will be available once the backend is connected.",
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-8 text-white">
      <div className="w-full max-w-md">
        <header className="mb-10 flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-orange-400 text-xl font-black">
            S
          </span>
          <span className="text-xl font-black tracking-tight">spillr</span>
          <Sparkles size={17} className="text-pink-400" />
        </header>

        <section className="rounded-3xl border border-zinc-800 bg-zinc-900/70 p-5 shadow-2xl sm:p-7">
          <div className="mb-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-pink-500/20 bg-pink-500/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-pink-300">
              <Sparkles size={12} />
              2026 Year-End Edition
            </span>

            <h1 className="mt-5 text-3xl font-black tracking-tight">
              Got something to say?
            </h1>

            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Send an anonymous confession. Be honest, be real, and keep it
              respectful.
            </p>
          </div>

          <div className="mb-5 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Their question
            </p>
            <p className="mt-2 text-sm font-semibold leading-6 text-white">
              What's one thing you've always wanted to tell me before 2027?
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
              }}
              maxLength={MAX_MESSAGE_LENGTH}
              rows={6}
              placeholder="Type your confession here..."
              className="w-full resize-none rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-sm leading-6 text-white outline-none transition placeholder:text-zinc-600 focus:border-pink-500"
            />

            <div className="mt-2 flex justify-end">
              <span className="text-xs text-zinc-500">
                {message.length}/{MAX_MESSAGE_LENGTH}
              </span>
            </div>

            {feedback && (
              <p
                role="status"
                className="mt-3 text-xs leading-5 text-amber-400"
              >
                {feedback}
              </p>
            )}

            <button
              type="submit"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-orange-400 px-5 py-4 text-sm font-black text-white shadow-lg shadow-pink-500/10 transition hover:brightness-110 active:scale-[0.98]"
            >
              <Send size={17} />
              Send Anonymously
            </button>
          </form>

          <div className="mt-5 flex items-center justify-center gap-2 text-xs text-zinc-500">
            <ShieldCheck size={15} className="text-emerald-400" />
            <span>No account needed to send a message.</span>
          </div>
        </section>

        <footer className="mt-7 text-center text-xs text-zinc-600">
          Made for the moments you can't say out loud.
          <span className="mt-2 block font-bold tracking-wide">
            SPILLR © 2026
          </span>
        </footer>

        <p className="mt-3 text-center text-[10px] text-zinc-700">
          Inbox reference: {slug}
        </p>
      </div>
    </main>
  );
}
