import { useState } from "react";

import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";


const App = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-950">
      <div
        className={`fixed inset-y-0 left-0 z-20 w-[320px] transform transition duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <ChatSidebar />
      </div>
      {sidebarOpen && (
        <button
          className="fixed inset-0 z-10 bg-slate-950/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          type="button"
          aria-label="Close sidebar overlay"
        />
      )}
      <ChatWorkspace onToggleSidebar={() => setSidebarOpen((current) => !current)} />
    </div>
  );
};


export default App;
