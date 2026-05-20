import { useState } from "react";

import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatWorkspace } from "@/components/chat/ChatWorkspace";


const App = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen min-h-dvh bg-slate-100 text-slate-950 lg:h-screen lg:overflow-hidden">
      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-30 w-[280px] transform transition-transform duration-300 ease-in-out md:w-[320px] lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <ChatSidebar onClose={() => setSidebarOpen(false)} />
      </div>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <button
          className="fixed inset-0 z-20 bg-slate-950/50 backdrop-blur-sm transition-opacity lg:hidden"
          onClick={() => setSidebarOpen(false)}
          type="button"
          aria-label="Close sidebar overlay"
        />
      )}

      {/* Main content */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ChatWorkspace onToggleSidebar={() => setSidebarOpen((current) => !current)} />
      </main>
    </div>
  );
};


export default App;
