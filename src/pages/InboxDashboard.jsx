import { useEffect, useRef, useState } from "react";
import {
  Inbox,
  Clock,
  Trash2,
  CheckCheck,
  Sparkles,
  Gem,
  LockKeyhole,
  MessageCircle,
  Copy,
  Crown,
  Eye,
  Timer,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import CreatorLayout from "../components/layout/CreatorLayout";

const INBOX_POLL_INTERVAL_MS = 4000;

// Shared across route unmounts, but never written to browser storage.
let cachedInboxSnapshot = null;
let cachedInboxSync = null;

function mapInboxMessages(messages) {
  return messages.map((message) => ({
    id: message.id,
    content: message.body,
    read: message.is_read,
    createdAt: message.created_at,
  }));
}

function sameInboxSync(a, b) {
  return (
    a &&
    b &&
    a.total === b.total &&
    a.unread === b.unread &&
    a.latestCreatedAt === b.latestCreatedAt
  );
}

function formatMessageTime(timestamp) {
  if (!timestamp) return "Unknown time";

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return "Unknown time";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export default function InboxDashboard() {
  const navigate = useNavigate();
  const [inbox, setInbox] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [busyMessageId, setBusyMessageId] = useState(null);
  const [isCopying, setIsCopying] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState("");
  const [messagePendingDeletion, setMessagePendingDeletion] = useState(null);

  const [diamondAccess, setDiamondAccess] = useState(null);
  const [activeDiamondSlide, setActiveDiamondSlide] = useState(0);
  const [showDiamondCountdown, setShowDiamondCountdown] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  const [isSyncing, setIsSyncing] = useState(false);

  const touchStartX = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadInbox() {
      setError("");
      setIsUnauthorized(false);

      if (cachedInboxSnapshot) {
        setInbox(cachedInboxSnapshot.inbox);
        setMessages(cachedInboxSnapshot.messages);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);

      try {
        const response = await fetch("/api/creator-inbox", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        const result = await response.json().catch(() => null);

        if (!response.ok || result?.success !== true) {
          if (
            response.status === 401 ||
            result?.code === "SESSION_EXPIRED" ||
            result?.code === "SESSION_COOKIE_MISSING"
          ) {
            setIsUnauthorized(true);
            throw new Error(
              "Your creator session has expired or is missing. Recover your inbox to continue.",
            );
          }

          throw new Error(
            result?.error || "Unable to load your inbox. Please try again.",
          );
        }

        if (!result.inbox || !Array.isArray(result.messages)) {
          throw new Error("The server returned incomplete inbox data.");
        }

        const mappedMessages = mapInboxMessages(result.messages);

        cachedInboxSnapshot = {
          inbox: result.inbox,
          messages: mappedMessages,
        };

        cachedInboxSync = result.sync ?? null;

        setInbox(result.inbox);
        setMessages(mappedMessages);
      } catch (requestError) {
        if (requestError.name === "AbortError") return;

        console.error("[Spillr inbox loading]", {
          message: requestError.message,
        });

        setError(
          requestError.message ||
            "Unable to load your inbox. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadInbox();

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!inbox?.id) return;

    let stopped = false;
    let running = false;

    async function synchronizeInbox() {
      if (stopped || running || document.visibilityState !== "visible") {
        return;
      }

      running = true;

      try {
        const response = await fetch("/api/creator-inbox?sync=1", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
        });

        const result = await response.json().catch(() => null);

        if (!response.ok || result?.success !== true) {
          if (response.status === 401) {
            cachedInboxSnapshot = null;
            cachedInboxSync = null;
            setMessages([]);
            setInbox(null);
            setIsUnauthorized(true);
            setError("Your creator session has expired. Recover your inbox.");
          }

          return;
        }

        if (sameInboxSync(cachedInboxSync, result.sync)) return;

        setIsSyncing(true);

        const fullResponse = await fetch("/api/creator-inbox", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          headers: { Accept: "application/json" },
        });

        const fullResult = await fullResponse.json().catch(() => null);

        if (
          !fullResponse.ok ||
          fullResult?.success !== true ||
          !fullResult.inbox ||
          !Array.isArray(fullResult.messages)
        ) {
          throw new Error("Unable to refresh inbox messages.");
        }

        if (stopped) return;

        const mappedMessages = mapInboxMessages(fullResult.messages);

        cachedInboxSnapshot = {
          inbox: fullResult.inbox,
          messages: mappedMessages,
        };

        cachedInboxSync = fullResult.sync ?? result.sync;

        setInbox(fullResult.inbox);
        setMessages(mappedMessages);
        setError("");
      } catch (requestError) {
        if (!stopped) {
          console.error("[Spillr inbox sync]", {
            message: requestError.message,
          });
        }
      } finally {
        running = false;

        if (!stopped) {
          setIsSyncing(false);
        }
      }
    }

    const interval = window.setInterval(
      synchronizeInbox,
      INBOX_POLL_INTERVAL_MS,
    );

    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, [inbox?.id]);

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

        setDiamondAccess(result.access);
      } catch (requestError) {
        if (requestError.name === "AbortError") return;

        console.error("[Spillr Diamond access]", {
          message: requestError.message,
        });
      }
    }

    loadDiamondAccess();

    return () => controller.abort();
  }, []);

  const diamondExpiry = diamondAccess?.expiresAt
    ? new Date(diamondAccess.expiresAt).getTime()
    : null;

  const hasValidExpiry =
    currentTime > 0 &&
    Number.isFinite(diamondExpiry) &&
    diamondExpiry > currentTime;

  const hasDiamondAccess =
    diamondAccess?.hasAccess === true && (!diamondExpiry || hasValidExpiry);

  const diamondCountdown = hasValidExpiry
    ? formatCountdown(diamondExpiry - currentTime)
    : "00:00:00";

  const isTrial = diamondAccess?.source === "trial";

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setActiveDiamondSlide((current) => (current + 1) % 3);
      }
    }, 4500);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  function changeDiamondSlide(direction) {
    setActiveDiamondSlide((current) => (current + direction + 3) % 3);
  }

  function handleDiamondTouchStart(event) {
    touchStartX.current = event.touches[0].clientX;
  }

  function handleDiamondTouchEnd(event) {
    if (touchStartX.current === null) return;

    const difference = touchStartX.current - event.changedTouches[0].clientX;

    touchStartX.current = null;

    if (Math.abs(difference) < 45) return;

    changeDiamondSlide(difference > 0 ? 1 : -1);
  }

  const unreadCount = messages.filter((message) => !message.read).length;

  async function markAsRead(messageId) {
    if (busyMessageId) return;

    setBusyMessageId(messageId);
    setError("");

    try {
      const response = await fetch("/api/creator-inbox", {
        method: "PATCH",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          action: "mark_read",
          messageId,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success !== true) {
        throw new Error(
          result?.error || "Unable to mark this message as read.",
        );
      }

      setMessages((current) => {
        const updated = current.map((message) =>
          message.id === messageId ? { ...message, read: true } : message,
        );

        if (cachedInboxSnapshot) {
          cachedInboxSnapshot.messages = updated;
        }

        if (cachedInboxSync) {
          cachedInboxSync = {
            ...cachedInboxSync,
            unread: Math.max(0, cachedInboxSync.unread - 1),
          };
        }

        return updated;
      });
    } catch (requestError) {
      console.error("[Spillr mark as read]", {
        message: requestError.message,
      });

      setError(
        requestError.message ||
          "Unable to update this message. Please try again.",
      );
    } finally {
      setBusyMessageId(null);
    }
  }

  async function deleteMessage(messageId) {
    if (busyMessageId) return;

    setBusyMessageId(messageId);
    setError("");

    try {
      const response = await fetch("/api/creator-inbox", {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          messageId,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success !== true) {
        throw new Error(result?.error || "Unable to delete this message.");
      }

      setMessages((current) => {
        const deletedMessage = current.find(
          (message) => message.id === messageId,
        );

        const updated = current.filter((message) => message.id !== messageId);

        if (cachedInboxSnapshot) {
          cachedInboxSnapshot.messages = updated;
        }

        if (cachedInboxSync) {
          cachedInboxSync = {
            ...cachedInboxSync,
            total: Math.max(0, cachedInboxSync.total - 1),
            unread: Math.max(
              0,
              cachedInboxSync.unread -
                (deletedMessage && !deletedMessage.read ? 1 : 0),
            ),
          };
        }

        return updated;
      });
    } catch (requestError) {
      console.error("[Spillr message deletion]", {
        message: requestError.message,
      });

      setError(
        requestError.message ||
          "Unable to delete this message. Please try again.",
      );
    } finally {
      setBusyMessageId(null);
    }
  }

  async function copyCreatorLink() {
    if (!inbox?.slug || isCopying) return;

    setIsCopying(true);
    setCopyFeedback("");

    try {
      const creatorLink = `${window.location.origin}/${inbox.slug}`;

      await navigator.clipboard.writeText(creatorLink);

      setCopyFeedback("Copied!");
    } catch {
      setCopyFeedback("Unable to copy link.");
    } finally {
      setIsCopying(false);
    }
  }

  return (
    <CreatorLayout activeTab="inbox" messageCount={unreadCount}>
      <section className="mx-auto w-full max-w-md pb-5">
        {/* Diamond carousel */}
        <section className="mb-4">
          <div
            className="overflow-hidden rounded-2xl border border-amber-300/20 bg-gradient-to-r from-amber-300/10 via-zinc-900 to-cyan-400/10"
            onTouchStart={handleDiamondTouchStart}
            onTouchEnd={handleDiamondTouchEnd}
          >
            <div className="overflow-hidden">
              <div
                className="flex transition-transform duration-500 ease-out motion-reduce:transition-none"
                style={{
                  transform: `translateX(-${activeDiamondSlide * 100}%)`,
                }}
              >
                {/* Slide 1: Trial / current access */}
                <div className="w-full shrink-0 px-3.5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-300/10">
                      <Gem
                        size={20}
                        className="fill-amber-300 text-amber-300"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="text-sm font-black text-white">
                          {diamondAccess === null
                            ? "Diamond access"
                            : hasDiamondAccess
                              ? isTrial
                                ? "Free Diamond Trial"
                                : "Spillr Diamond Active"
                              : "Explore Spillr Diamond"}
                        </h2>

                        {isTrial && hasDiamondAccess && (
                          <span className="text-[10px] font-bold text-amber-300">
                            FREE TRIAL
                          </span>
                        )}
                      </div>

                      <p className="mt-0.5 text-xs text-zinc-400">
                        {diamondAccess === null
                          ? "Checking your access..."
                          : hasDiamondAccess
                            ? isTrial
                              ? "Explore every Diamond feature."
                              : "Your Diamond features are unlocked."
                            : "Discover everything Diamond offers."}
                      </p>

                      {showDiamondCountdown && hasValidExpiry && (
                        <p className="mt-2 font-mono text-sm font-bold tracking-wider text-amber-300">
                          {diamondCountdown}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => navigate("/diamond-trial")}
                        className="rounded-xl bg-gradient-to-r from-amber-300 to-cyan-400 px-3 py-2 text-xs font-black text-zinc-950 transition hover:brightness-110 active:scale-95"
                      >
                        Explore
                      </button>

                      {hasValidExpiry && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowDiamondCountdown((current) => !current)
                          }
                          aria-label={
                            showDiamondCountdown
                              ? "Hide Diamond countdown"
                              : "Show Diamond countdown"
                          }
                          aria-expanded={showDiamondCountdown}
                          className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                            showDiamondCountdown
                              ? "border-amber-300/40 bg-amber-300/15 text-amber-300"
                              : "border-zinc-700 bg-zinc-900/70 text-zinc-400 hover:text-amber-300"
                          }`}
                        >
                          <Timer size={17} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Slide 2: Diamond membership */}
                <div className="w-full shrink-0 px-3.5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-400/10">
                      <Crown size={20} className="text-cyan-300" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-black text-white">
                        Spillr Diamond
                      </h2>

                      <p className="mt-0.5 text-xs text-zinc-400">
                        More insight. More ways to express yourself.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate("/diamond-trial")}
                      className="shrink-0 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-3 py-2 text-xs font-black text-zinc-950 transition hover:brightness-110 active:scale-95"
                    >
                      Explore
                    </button>
                  </div>
                </div>

                {/* Slide 3: Detective clues */}
                <div className="w-full shrink-0 px-3.5 py-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-500/10">
                      <Eye size={20} className="text-pink-400" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-black text-white">
                        Detective Clues
                      </h2>

                      <p className="mt-0.5 text-xs text-zinc-400">
                        Discover more about your confessions.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate("/diamond-trial")}
                      className="shrink-0 rounded-xl bg-gradient-to-r from-pink-500 to-orange-400 px-3 py-2 text-xs font-black text-white transition hover:brightness-110 active:scale-95"
                    >
                      Explore
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Carousel indicators */}
            <div className="flex items-center justify-center gap-2 pb-2.5">
              {[0, 1, 2].map((index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setActiveDiamondSlide(index)}
                  aria-label={`Show Diamond slide ${index + 1}`}
                  aria-current={
                    activeDiamondSlide === index ? "true" : undefined
                  }
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    activeDiamondSlide === index
                      ? "w-5 bg-amber-300"
                      : "w-1.5 bg-zinc-600 hover:bg-zinc-400"
                  }`}
                />
              ))}
            </div>
          </div>
        </section>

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
            {unreadCount} unread confession
            {unreadCount === 1 ? "" : "s"}
          </p>
        </div>

        {/* Request errors */}
        {error && (
          <div
            role="alert"
            className="mb-3 rounded-xl border border-amber-500/20 bg-amber-500/10 px-3 py-3 text-xs leading-5 text-amber-300"
          >
            {error}

            {isUnauthorized && (
              <p className="mt-2">
                Use the PIN option in the header to access inbox recovery.
              </p>
            )}
          </div>
        )}

        {/* Messages heading */}
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-black text-white">
              Recent confessions
            </h2>

            {isSyncing && (
              <span
                role="status"
                className="flex items-center gap-1 text-[10px] text-cyan-300"
              >
                <span className="h-2 w-2 animate-pulse rounded-full bg-cyan-300" />
                Updating
              </span>
            )}
          </div>
          <span className="text-[11px] text-zinc-500">Newest first</span>
        </div>

        {/* Loading */}
        {isLoading ? (
          <div
            role="status"
            className="rounded-2xl border border-zinc-800 bg-zinc-900/60 px-4 py-10 text-center"
          >
            <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-zinc-700 border-t-pink-400" />
            <p className="text-sm font-semibold text-zinc-300">
              Loading your inbox...
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Retrieving your messages securely.
            </p>
          </div>
        ) : messages.length === 0 ? (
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
            {messages.map((message) => {
              const isBusy = busyMessageId === message.id;

              return (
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
                      {formatMessageTime(message.createdAt)}
                    </span>
                  </div>

                  <p className="text-[13px] leading-6 text-zinc-200">
                    {message.content}
                  </p>

                  {/* Detective clues are not implemented yet */}
                  <div className="relative mt-3 overflow-hidden rounded-xl border border-cyan-400/15 bg-zinc-950/70 px-3 py-3">
                    <div className="flex items-center gap-2">
                      <Eye size={14} className="text-cyan-300" />
                      <p className="text-xs font-bold text-zinc-300">
                        Detective clues
                      </p>
                    </div>

                    <p className="mt-2 text-[10px] text-zinc-500">
                      Clues will appear here when available.
                    </p>

                    <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/35">
                      <div className="flex items-center gap-1.5 rounded-full border border-cyan-400/20 bg-zinc-900/95 px-3 py-1.5">
                        <LockKeyhole size={12} className="text-cyan-300" />
                        <span className="text-[10px] font-black text-cyan-200">
                          DIAMOND EXCLUSIVE
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      navigate("/post-studio", {
                        state: {
                          messageText: message.content,
                        },
                      })
                    }
                    className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-orange-400 px-3 py-2.5 text-xs font-black text-white transition hover:brightness-110 active:scale-[0.99]"
                  >
                    <Sparkles size={15} />
                    Create a response post
                  </button>

                  <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-2">
                    {!message.read ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => markAsRead(message.id)}
                        className="flex min-h-8 items-center gap-1.5 text-xs font-bold text-pink-400 disabled:opacity-50"
                      >
                        <CheckCheck size={14} />
                        {isBusy ? "Updating..." : "Mark as read"}
                      </button>
                    ) : (
                      <span className="text-[11px] text-zinc-600">
                        Already read
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setMessagePendingDeletion(message)}
                      aria-label="Delete message"
                      className="flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-zinc-500 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
                    >
                      <Trash2 size={13} />
                      {isBusy ? "Working..." : "Delete"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Creator link */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 px-3.5 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <MessageCircle size={17} className="shrink-0 text-pink-400" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-white">Your Spillr link</p>
              <p className="truncate text-[10px] text-zinc-500">
                {inbox?.slug
                  ? `${window.location.origin}/${inbox.slug}`
                  : "Loading creator link..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!inbox?.slug || isCopying}
            onClick={copyCreatorLink}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-2 text-[11px] font-bold text-zinc-300 disabled:opacity-40"
          >
            <Copy size={13} />
            {isCopying ? "Copying..." : "Copy"}
          </button>
        </div>

        {copyFeedback && (
          <p
            role="status"
            className="mt-1 text-right text-[10px] text-zinc-500"
          >
            {copyFeedback}
          </p>
        )}

        <p className="mt-2 text-center text-[10px] text-zinc-600">
          Clues appear when available.
        </p>
      </section>

      {messagePendingDeletion && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setMessagePendingDeletion(null);
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-message-title"
            aria-describedby="delete-message-description"
            className="w-full max-w-sm rounded-3xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10">
              <Trash2 size={22} className="text-red-400" />
            </div>

            <h2
              id="delete-message-title"
              className="text-lg font-black text-white"
            >
              Delete this confession?
            </h2>

            <p
              id="delete-message-description"
              className="mt-2 text-sm leading-6 text-zinc-400"
            >
              This message will be permanently removed from your inbox. This
              action cannot be undone.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMessagePendingDeletion(null)}
                className="min-h-11 rounded-xl border border-zinc-700 bg-zinc-800 px-3 text-sm font-bold text-zinc-300"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={busyMessageId !== null}
                onClick={async () => {
                  const messageId = messagePendingDeletion.id;

                  setMessagePendingDeletion(null);
                  await deleteMessage(messageId);
                }}
                className="min-h-11 rounded-xl bg-red-500 px-3 text-sm font-black text-white transition hover:bg-red-400 disabled:opacity-50"
              >
                Delete permanently
              </button>
            </div>
          </section>
        </div>
      )}
    </CreatorLayout>
  );
}
