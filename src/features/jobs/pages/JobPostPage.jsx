import React, { useState } from 'react';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';

import JobsTab from '../components/JobsTab';
import ApplicationsTab from '../components/ApplicationsTab';
// import MessagesTab from '../components/MessagesTab';
import ApiDocsTab from '../components/ApiDocsTab';

export default function JobPostPage() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState('jobs');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const tabs = [
    { id: 'jobs', label: 'Job Postings', icon: 'Briefcase' },
    { id: 'applications', label: 'Applications', icon: 'ClipboardList' },
    // { id: 'messages', label: 'Messages', icon: 'MessageSquare' },
    // { id: 'apidocs', label: 'API Docs', icon: 'Code' },
  ];

  return (
    <div className="min-h-screen bg-muted/50 flex flex-col">
      <Header onToggleSidebar={() => setIsMobileSidebarOpen(true)} />
      <Sidebar 
        isCollapsed={sidebarCollapsed} 
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />

      <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14 flex-1 flex flex-col pb-6`}>
        <div className="px-3 sm:px-4 md:px-5 w-full flex-1 flex flex-col">
            
          <div className="mb-3">
            <p className="text-xs text-muted-foreground mb-2.5">Postings and applications</p>

            <div className="flex bg-muted/50 p-0.5 rounded-md w-fit border border-border">
              {tabs.map(t => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
 activeTab === t.id
 ? 'bg-card text-foreground shadow-sm'
 : 'text-muted-foreground hover:text-foreground'
 }`}
                >
                  <Icon name={t.icon} size={13} className={activeTab === t.id ? 'text-primary' : 'text-muted-foreground'} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Content Area */}
          <div className="flex-1 flex flex-col min-h-0 relative">
            <div className="absolute inset-0 overflow-y-auto overflow-x-hidden p-1">
                {activeTab === 'jobs' && <JobsTab setActiveTab={setActiveTab} />}
                {activeTab === 'applications' && <ApplicationsTab />}
                {/* {activeTab === 'messages' && <MessagesTab />} */}
                {activeTab === 'apidocs' && <ApiDocsTab />}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}