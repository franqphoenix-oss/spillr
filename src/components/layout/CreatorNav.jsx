import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Sparkles, Inbox, Image } from "lucide-react";

export default function CreatorNav({
  activeTab = "create",
  messageCount = 0,
  onOpenCard,
}) {
  const [isOpen, setIsOpen] = useState(false);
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
      action: () => onOpenCard?.(),
    },
  ];

  const active = tabs.find((tab) => tab.id === activeTab) || tabs[0];
  const ActiveIcon = active.icon;

  function handleSelect(tab) {
    setIsOpen(false);
    tab.action();
  }

  return (
    <div className="relative mb-5">
      <button
        type="button"
        onClick={() => setIsOpen((value) => !value)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="flex w-full items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/90 px-4 py-3 text-sm font-bold text-white transition hover:border-zinc-700"
      >
        <span className="flex items-center gap-2">
          <ActiveIcon size={16} />
          {active.label}

          {activeTab === "inbox" && messageCount > 0 && (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-pink-500 px-1.5 text-[10px] font-black text-white">
              {messageCount > 99 ? "99+" : messageCount}
            </span>
          )}
        </span>

        <ChevronDown
          size={17}
          className={`text-zinc-400 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setIsOpen(false)}
          />

          <div
            role="menu"
            className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 p-1.5 shadow-2xl"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="menuitem"
                  onClick={() => handleSelect(tab)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm font-bold transition ${
                    isActive
                      ? "bg-white text-black"
                      : "text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon size={16} />
                    {tab.label}
                  </span>

                  {tab.id === "inbox" && messageCount > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] ${
                        isActive
                          ? "bg-zinc-200 text-black"
                          : "bg-pink-500 text-white"
                      }`}
                    >
                      {messageCount > 99 ? "99+" : messageCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
