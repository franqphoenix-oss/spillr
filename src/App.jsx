import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import CreateInbox from "./pages/CreateInbox";
import InboxDashboard from "./pages/InboxDashboard";
import PublicSend from "./pages/PublicSend";
import StatusCard from "./pages/StatusCard";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CreateInbox />} />
        <Route path="/inbox" element={<InboxDashboard />} />
        <Route path="/status-card" element={<StatusCard />} />
        <Route path="/:slug" element={<PublicSend />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
