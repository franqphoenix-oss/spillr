import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import CreateInbox from "./pages/CreateInbox";
import InboxDashboard from "./pages/InboxDashboard";
import PublicSend from "./pages/PublicSend";
import StatusCard from "./pages/StatusCard";
import DiamondTrial from "./pages/DiamondTrial";
import PostStudio from "./pages/PostStudio";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CreateInbox />} />
        <Route path="/inbox" element={<InboxDashboard />} />
        <Route path="/status-card" element={<StatusCard />} />
        <Route path="/diamond-trial" element={<DiamondTrial />} />
        <Route path="/post-studio" element={<PostStudio />} />
        <Route path="/:slug" element={<PublicSend />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
