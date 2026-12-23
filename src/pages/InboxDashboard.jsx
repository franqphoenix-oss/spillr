import { useState } from "react";
import {
  Inbox,
  Clock,
  Trash2,
  CheckCheck,
  Gem,
  LockKeyhole,
  Sparkles,
  MessageCircle,
  Copy,
  Crown,
  Eye,
} from "lucide-react";

import CreatorLayout from "../components/layout/CreatorLayout";

const initialMessages = [
  {
    id: 1,
    content:
      "I've always admired how you carry yourself. You probably don't even realise how many people look up to you.",
    time: "Just now",
    read: false,
  },
  {
    id: 2,
    content:
      "There was something I wanted to tell you this year, but I never found the courage. Maybe this is my chance.",
    time: "2 hours ago",
    read: false,
  },
  {
    id: 3,
    content:
      "You made my 2026 better in ways you probably will never know. Thank you.",
    time: "Yesterday",
    read: true,
  },
];

function DiamondBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-2 py-1 text-[10px] font-black text-cyan-300">
      <Gem size={11} className="fill-cyan-400 text-cyan-400" />
      DIAMOND
    </span>
  );
}

export default function InboxDashboard() {
  const [messages, setMessages] = useState(initialMessages);

  const unreadCount = messages.filter((message) => !message.read).length;

  function markAsRead(id) {
    setMessages((current) =>
      current.map((message) =>
        message.id === id ? { ...message, read: true } : message,
      ),
    );
  }

  function deleteMessage(id) {
    setMessages((current) => current.filter((message) => message.id !== id));
  }

  return (
    <CreatorLayout activeTab="inbox" messageCount={unreadCount}>
      <section className="mx-auto w-full max-w-md pb-5">
        {/* Diamond banners */}
        <div className="mb-4 space-y-2">
          <div className="relative overflow-hidden rounded-2xl border border-amber-300/25 bg-gradient-to-r from-amber-300/15 via-zinc-900 to-cyan-400/10 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-300/10">
                <Gem size={20} className="fill-amber-300 text-amber-300" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-sm font-black text-white">
                    Free Diamond Trial
                  </h2>
                  <span className="text-[10px] font-bold text-amber-300">
                    2 HOURS
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Explore every Diamond feature.
                </p>
              </div>

              <button
                type="button"
                onClick={() => (window.location.href = "/diamond-trial")}
                className="shrink-0 rounded-xl bg-gradient-to-r from-amber-300 to-cyan-400 px-3 py-2 text-xs font-black text-zinc-950 transition hover:brightness-110"
              >
                Explore
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-cyan-400/25 bg-gradient-to-r from-cyan-400/10 via-zinc-900 to-blue-500/10 px-3.5 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10">
                <Crown size={20} className="text-cyan-300" />
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-black text-white">
                  Spillr Diamond
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Pay once. Keep VIP forever.
                </p>
              </div>

              <div className="shrink-0 text-right">
                <p className="text-xl font-black text-amber-300">₦400</p>
                <p className="text-[10px] text-zinc-500">Lifetime</p>
              </div>
            </div>
          </div>
        </div>

        {/* Inbox heading */}
        <div className="mb-4">
          <p className="mb-1 text-[11px] font-black uppercase tracking-[0.16em] text-pink-400">
            Your private space
          </p>

          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl font-black tracking-tight text-white">
              Your Inbox
            </h1>

            <span className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-300">
              {messages.length} messages
            </span>
          </div>

          <p className="mt-1 text-xs text-zinc-500">
            {unreadCount} unread confession{unreadCount === 1 ? "" : "s"}
          </p>
        </div>

        {/* Messages */}
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-black text-white">Recent confessions</h2>
          <span className="text-[11px] text-zinc-500">Newest first</span>
        </div>

        {messages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/50 px-4 py-9 text-center">
            <Inbox size={25} className="mx-auto mb-3 text-zinc-500" />
            <h3 className="font-bold text-white">Your inbox is quiet</h3>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-zinc-500">
              Share your Spillr link on WhatsApp Status and see what people have
              to say.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {messages.map((message) => (
              <article
                key={message.id}
                className={`rounded-2xl border p-3.5 ${
                  message.read
                    ? "border-zinc-800 bg-zinc-900"
                    : "border-pink-500/30 bg-zinc-900"
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        message.read ? "bg-zinc-600" : "bg-pink-400"
                      }`}
                    />
                    <span className="text-[11px] font-bold text-zinc-400">
                      {message.read ? "Read" : "New confession"}
                    </span>
                  </div>

                  <span className="flex shrink-0 items-center gap-1 text-[11px] text-zinc-500">
                    <Clock size={12} />
                    {message.time}
                  </span>
                </div>

                <p className="text-[13px] leading-6 text-zinc-200">
                  {message.content}
                </p>

                {/* Diamond Detective Clues - blurred for Free users */}
                <div className="relative mt-3 overflow-hidden rounded-xl border border-cyan-400/15 bg-zinc-950/70 px-3 py-2.5">
                  {/* Clue information stays visible but obscured */}
                  <div className="pointer-events-none select-none blur-[4px]">
                    <div className="flex items-center gap-2">
                      <Eye size={14} className="text-cyan-300" />
                      <p className="text-xs font-bold text-zinc-300">
                        Detective clues
                      </p>
                    </div>

                    <div className="mt-2 space-y-1">
                      <p className="text-[10px] text-zinc-400">
                        Typing duration: 24 seconds
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        Erased characters: 8
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        Previous visits: 3
                      </p>
                    </div>
                  </div>

                  {/* Diamond lock overlay */}
                  <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/35">
                    <div className="flex items-center gap-1.5 rounded-full border border-cyan-400/20 bg-zinc-900/95 px-3 py-1.5">
                      <LockKeyhole size={12} className="text-cyan-300" />
                      <span className="text-[10px] font-black text-cyan-200">
                        DIAMOND EXCLUSIVE
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-2">
                  {!message.read ? (
                    <button
                      type="button"
                      onClick={() => markAsRead(message.id)}
                      className="flex min-h-8 items-center gap-1.5 text-xs font-bold text-pink-400"
                    >
                      <CheckCheck size={14} />
                      Mark as read
                    </button>
                  ) : (
                    <span className="text-[11px] text-zinc-600">
                      Already read
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => deleteMessage(message.id)}
                    aria-label="Delete message"
                    className="flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 size={13} />
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Creator link footer */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <MessageCircle size={17} className="shrink-0 text-pink-400" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">Your Spillr link</p>
              <p className="text-[10px] text-zinc-500">
                Available after inbox creation
              </p>
            </div>
          </div>

          <span className="shrink-0 rounded-lg border border-zinc-700 px-2.5 py-1.5 text-[11px] font-bold text-zinc-500">
            <Copy size={13} />
          </span>
        </div>

        <p className="mt-2 text-center text-[10px] text-zinc-600">
          Clues appear when available.
        </p>
      </section>
    </CreatorLayout>
  );
}
