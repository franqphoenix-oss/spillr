import { useState } from "react";
import CreatorHeader from "./CreatorHeader";
import CreatorNav from "./CreatorNav";
import StatusCardModal from "../ui/StatusCardModal";
import DiamondUpgradeModal from "../ui/DiamondUpgradeModal";
import PinRecoveryModal from "../ui/PinRecoveryModal";

export default function CreatorLayout({
  children,
  activeTab = "create",
  messageCount = 0,
}) {
  const [cardOpen, setCardOpen] = useState(false);
  const [diamondOpen, setDiamondOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-5 text-white">
      <div className="mx-auto w-full max-w-lg">
        <CreatorHeader
          onOpenPin={() => setPinOpen(true)}
          onOpenDiamond={() => setDiamondOpen(true)}
        />

        <CreatorNav
          activeTab={activeTab}
          messageCount={messageCount}
          onOpenCard={() => setCardOpen(true)}
        />

        {children}
      </div>

      {cardOpen && <StatusCardModal onClose={() => setCardOpen(false)} />}

      {diamondOpen && (
        <DiamondUpgradeModal onClose={() => setDiamondOpen(false)} />
      )}

      {pinOpen && <PinRecoveryModal onClose={() => setPinOpen(false)} />}
    </main>
  );
}
