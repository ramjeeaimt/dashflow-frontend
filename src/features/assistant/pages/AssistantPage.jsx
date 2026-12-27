import React, { useState } from 'react';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import AssistantPanel from '../components/AssistantPanel';

const AssistantPage = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-muted/60">
      <Header onToggleSidebar={() => setMobileOpen((v) => !v)} />
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        isMobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14`}>
        <div className="mx-auto h-[calc(100vh-3.5rem)] max-w-3xl px-3 py-3 sm:px-4">
          <AssistantPanel />
        </div>
      </main>
    </div>
  );
};

export default AssistantPage;
