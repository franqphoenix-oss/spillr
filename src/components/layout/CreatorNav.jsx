import { useNavigate } from "react-router-dom";
import { Sparkles, Inbox, Image } from "lucide-react";

export default function CreatorNav({ activeTab = "create", messageCount = 0 }) {
  const navigate = useNavigate();

  const tabs = [
    {
      id: "create",
      label: "Create",
      icon: Sparkles,
      action: () => navigate("/"),
    },
    {
      id: "inbox",
      label: "Inbox",
      icon: Inbox,
      action: () => navigate("/inbox"),
    },
    {
      id: "card",
      label: "Status Card",
      icon: Image,
      action: () => navigate("/status-card"),
    },
  ];

  return (
    <nav
      aria-label="Creator navigation"
      className="mb-6 grid grid-cols-3 gap-1 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-1.5"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;

        return (
          <button
            key={tab.id}
            type="button"
            onClick={tab.action}
            aria-current={isActive ? "page" : undefined}
            className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 transition ${
              isActive
                ? "bg-white text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
            }`}
          >
            <span className="relative">
              <Icon size={17} strokeWidth={2.2} />

              {tab.id === "inbox" && messageCount > 0 && (
                <span
                  aria-label={`${messageCount} unread messages`}
                  className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-pink-500 px-1 text-[9px] font-bold text-white"
                >
                  {messageCount > 99 ? "99+" : messageCount}
                </span>
              )}
            </span>

            <span className="whitespace-nowrap text-[11px] font-bold sm:text-xs">
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
