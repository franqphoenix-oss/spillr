import { useState } from "react";
import {
  Inbox,
  MessageCircle,
  Clock,
  Trash2,
  CheckCheck,
  Sparkles,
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
      <section>
        <div className="mb-6">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-pink-400">
            Your private space
          </p>

          <div className="flex items-center justify-between gap-3">
            <h1 className="text-3xl font-black tracking-tight text-white">
              Your Inbox
            </h1>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-bold text-zinc-300">
              {messages.length} messages
            </div>
          </div>

          <p className="mt-2 text-sm text-zinc-500">
            Here's what people have been wanting to tell you.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="mb-3 flex items-center gap-2 text-zinc-500">
              <MessageCircle size={16} />
              <span className="text-xs font-semibold">Total messages</span>
            </div>

            <p className="text-2xl font-black text-white">{messages.length}</p>
          </div>

          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="mb-3 flex items-center gap-2 text-pink-400">
              <Sparkles size={16} />
              <span className="text-xs font-semibold">Unread</span>
            </div>

            <p className="text-2xl font-black text-white">{unreadCount}</p>
          </div>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">Recent confessions</h2>

          <span className="text-xs text-zinc-500">Newest first</span>
        </div>

        {messages.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/40 px-5 py-12 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-900">
              <Inbox size={25} className="text-zinc-500" />
            </div>

            <h3 className="text-lg font-bold text-white">
              Your inbox is quiet
            </h3>

            <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-zinc-500">
              Share your Spillr link on WhatsApp Status and see what people have
              to say.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((message) => (
              <article
                key={message.id}
                className={`rounded-2xl border p-4 transition ${
                  message.read
                    ? "border-zinc-800 bg-zinc-900/60"
                    : "border-pink-500/30 bg-zinc-900"
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        message.read ? "bg-zinc-600" : "bg-pink-400"
                      }`}
                    />

                    <span className="text-xs font-bold text-zinc-400">
                      {message.read ? "Read" : "New confession"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                    <Clock size={13} />
                    {message.time}
                  </div>
                </div>

                <p className="text-sm leading-7 text-zinc-200">
                  {message.content}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-3">
                  {!message.read ? (
                    <button
                      type="button"
                      onClick={() => markAsRead(message.id)}
                      className="flex items-center gap-1.5 text-xs font-bold text-pink-400 transition hover:text-pink-300"
                    >
                      <CheckCheck size={15} />
                      Mark as read
                    </button>
                  ) : (
                    <span className="text-xs text-zinc-600">Already read</span>
                  )}

                  <button
                    type="button"
                    onClick={() => deleteMessage(message.id)}
                    aria-label="Delete message"
                    className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-zinc-500 transition hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </CreatorLayout>
  );
}
