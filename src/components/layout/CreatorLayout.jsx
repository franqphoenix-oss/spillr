import { useState } from "react";
import { useLocation } from "react-router-dom";
import CreatorHeader from "./CreatorHeader";
import CreatorNav from "./CreatorNav";
import DiamondUpgradeModal from "../ui/DiamondUpgradeModal";
import PinRecoveryModal from "../ui/PinRecoveryModal";

export default function CreatorLayout({
  children,
  activeTab = "create",
  messageCount = 0,
}) {
  const [diamondOpen, setDiamondOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);

  const { pathname } = useLocation();
  const showCreatorNav = [
    "/",
    "/inbox",
    "/status-card",
    "/post-studio",
  ].includes(pathname);
  return (
    <main className="min-h-screen bg-zinc-950 px-3 py-4 text-white sm:px-5 sm:py-5 lg:px-8">
      <div className="mx-auto w-full max-w-lg md:max-w-xl">
        <CreatorHeader
          onOpenPin={() => setPinOpen(true)}
          onOpenDiamond={() => setDiamondOpen(true)}
        />

        {showCreatorNav && (
          <CreatorNav activeTab={activeTab} messageCount={messageCount} />
        )}

        {children}
      </div>

      {diamondOpen && (
        <DiamondUpgradeModal onClose={() => setDiamondOpen(false)} />
      )}

      {pinOpen && <PinRecoveryModal onClose={() => setPinOpen(false)} />}
    </main>
  );
}
