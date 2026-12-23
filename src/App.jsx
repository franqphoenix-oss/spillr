import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import CreateInbox from "./pages/CreateInbox";
import InboxDashboard from "./pages/InboxDashboard";
import PublicSend from "./pages/PublicSend";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CreateInbox />} />
        <Route path="/inbox" element={<InboxDashboard />} />
        <Route path="/:slug" element={<PublicSend />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
