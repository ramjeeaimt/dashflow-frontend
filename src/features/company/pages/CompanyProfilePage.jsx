import React, { useState } from 'react';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import CompanyDetails from '../components/CompanyDetails';
import DepartmentManager from '../components/DepartmentManager';
import ManagerList from '../components/ManagerList';
import Icon from '../../../components/AppIcon';
import ComanyDocsGST from '../components/CompanyDOcsGST';
import AttendancePolicySettings from '../components/AttendancePolicySettings';
import RewardSystemSettings from '../components/RewardSystemSettings';
import FinancePolicySettings from '../components/FinancePolicySettings';
import ApprovalRuleSettings from '../components/ApprovalRuleSettings';
import InviteMemberSettings from '../components/InviteMemberSettings';

const CompanyProfile = () => {
    const [activeTab, setActiveTab] = useState('details');
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    const tabs = [
        { id: 'details', label: 'General', icon: 'Building', description: 'Company identity and contact details' },
        { id: 'departments', label: 'Departments', icon: 'Layers', description: 'Organize team structure' },
        { id: 'managers', label: 'Managers', icon: 'Users', description: 'Administrators and leads' },
        { id: 'invite', label: 'Invite', icon: 'UserPlus', description: 'Invite someone to your workspace with role & login credentials' },
        { id: 'GST', label: 'Compliance', icon: 'FileText', description: 'GST, tax and legal docs' },
        { id: 'attendance-policy', label: 'Attendance', icon: 'Clock', description: 'Check-in windows and rules' },
        { id: 'finance-policy', label: 'Finance', icon: 'DollarSign', description: 'Payroll and finance rules' },
        { id: 'approval-rules', label: 'Approval Rules', icon: 'ShieldCheck', description: 'CEO / Founder approval rules for promotions, leaves & overtime' },
        { id: 'rewards', label: 'Rewards', icon: 'Star', description: 'Point-based rewards' },
    ];

    return (
        <div className="min-h-screen bg-background">
            <Header onToggleSidebar={() => setIsMobileSidebarOpen(true)} />
            <Sidebar
                isMobileOpen={isMobileSidebarOpen}
                onMobileClose={() => setIsMobileSidebarOpen(false)}
            />

            <main className="transition-all duration-300 lg:ml-60 pt-14 pb-6">
                <div className="max-w-[1400px] mx-auto px-3 sm:px-4 lg:px-5 py-4 space-y-3">
                    <p className="text-muted-foreground text-xs">Identity, structure, and policies</p>

                    <div className="flex flex-col lg:flex-row gap-3 items-start">
                        <aside className="lg:w-48 w-full shrink-0 lg:sticky lg:top-16 self-start z-10">
                            <nav className="flex lg:flex-col gap-0.5 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                                            activeTab === tab.id
                                                ? 'bg-card text-primary border border-border shadow-sm'
                                                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                                        }`}
                                    >
                                        <Icon name={tab.icon} size={14} className={activeTab === tab.id ? 'text-primary' : 'text-muted-foreground'} />
                                        <span>{tab.label}</span>
                                    </button>
                                ))}
                            </nav>
                        </aside>

                        <div className="flex-1 bg-card rounded-lg border border-border overflow-hidden min-w-0">
                            <div className="border-b border-border px-4 py-2.5">
                                <h2 className="text-sm font-semibold text-foreground">
                                    {tabs.find(t => t.id === activeTab)?.label}
                                </h2>
                                <p className="text-[11px] text-muted-foreground mt-0.5">
                                    {tabs.find(t => t.id === activeTab)?.description}
                                </p>
                            </div>

                            <div className="p-3">
                                {activeTab === 'details' && <CompanyDetails />}
                                {activeTab === 'departments' && <DepartmentManager />}
                                {activeTab === 'managers' && <ManagerList />}
                                {activeTab === 'invite' && <InviteMemberSettings />}
                                {activeTab === 'GST' && <ComanyDocsGST />}
                                {activeTab === 'attendance-policy' && <AttendancePolicySettings />}
                                {activeTab === 'finance-policy' && <FinancePolicySettings />}
                                {activeTab === 'approval-rules' && <ApprovalRuleSettings />}
                                {activeTab === 'rewards' && <RewardSystemSettings />}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default CompanyProfile;
