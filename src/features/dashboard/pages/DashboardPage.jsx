import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import {
  MetricsCard,
  AttendanceChart,
  ProductivityChart,
  FinancialSummaryCard,
  useDashboardStore
} from 'features/dashboard';
import useAuthStore from '../../../store/useAuthStore';
import Icon from '../../../components/AppIcon';
import { CardGridSkeleton, Bone } from '../../../components/ui/Skeleton';
import { useNavigate } from 'react-router-dom';
import { EmployeeModal, useEmployeeStore } from 'features/employee';
import { isAdminUser, isSystemAdmin } from '../../../config/roles';
import ZeroStateGuide from '../components/ZeroStateGuide';
import { useDashboardTour, resetDashboardTour } from '../components/DashboardTour';

const Dashboard = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  //  MODAL STATE
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const { createEmployee } = useEmployeeStore();

  const { user, can } = useAuthStore();
  const dashboard = useDashboardStore();
  const navigate = useNavigate();

  // Role context flags for UI text/visuals
  const isManagement = can('read', 'employee') || isSystemAdmin(user);
  const isFinance = can('read', 'expense') || isSystemAdmin(user);
  const isTechnical = can('read', 'project') || isSystemAdmin(user);

  const companyId = user?.company?.id || user?.companyId;
  const fetchUserId = can('manage', 'access-control') || isAdminUser(user) ? null : user?.id;
  const scope = JSON.stringify([companyId, user?.id, fetchUserId, isFinance]);
  const { fetchDashboardData } = dashboard;
  const ready = dashboard.scope === scope;
  const { metrics, charts, feed, financials } = ready ? dashboard : {};
  const loading = !!companyId && (!ready || dashboard.loading);
  const failures = ready ? dashboard.failures : [];
  const refreshDashboard = useCallback((retryKeys) => {
    if (companyId) fetchDashboardData(scope, companyId, isFinance, fetchUserId, retryKeys);
  }, [scope, companyId, isFinance, fetchUserId, fetchDashboardData]);

  useEffect(refreshDashboard, [refreshDashboard]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const breadcrumbItems = [
    { label: 'Dashboard', path: '/dashboard' }
  ];

  // Management/Admin Metrics
  const activeCount = metrics?.activeEmployees;
  const formerCount = metrics?.formerEmployees;

  const adminMetricsData = [
    {
      title: 'Active employees',
      value: activeCount?.toString() ?? '—',
      description: 'Active headcount',
      cornerBadge: formerCount > 0 ? `${formerCount} former` : null,
      onCornerClick: () => navigate('/employee-management?status=inactive'),
      icon: 'Users',
      color: 'primary',
      navigateTo: '/employee-management'
    },
    {
      title: 'Present today',
      value: (metrics?.presentToday ?? 0).toString(),
      description: 'Checked in',
      icon: 'UserCheck',
      color: 'success',
      navigateTo: '/attendance-management'
    },
    {
      title: 'Productivity',
      value: `${metrics?.avgProductivity ?? 0}%`,
      description: 'Task completion rate',
      icon: 'TrendingUp',
      color: 'purple',
      navigateTo: '/time-tracking'
    },
    {
      title: 'Active projects',
      value: (metrics?.activeProjects ?? 0).toString(),
      description: 'In delivery',
      icon: 'Activity',
      color: 'warning',
      navigateTo: '/monitoring-dashboard'
    }
  ];


  const quickActions = [
    {
      title: 'Add New Employee',
      description: 'Register new team member',
      icon: 'UserPlus',
      color: 'primary',
      onClick: () => setIsEmployeeModalOpen(true),
      permission: { action: 'create', resource: 'employee' }
    },
    {
      title: 'Post a Job',
      description: 'Create career opportunities',
      icon: 'Briefcase',
      color: 'success',
      onClick: () => navigate('/difmo-jobs'),
      permission: { action: 'create', resource: 'job' }
    },
    {
      title: 'Review Applications',
      description: 'Check latest candidates',
      icon: 'ClipboardList',
      color: 'warning',
      onClick: () => navigate('/difmo-jobs/'),
      permission: { action: 'read', resource: 'job' }
    },
  ];

  const filteredQuickActions = quickActions.filter(action =>
    !action.permission || can(action.permission.action, action.permission.resource)
  );

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const toggleMobileSidebar = () => {
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  };

  const handleToggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const handleRefreshData = () => {
    if (companyId) {
      refreshDashboard();
    }
    setCurrentTime(new Date());
  };

  const handleSaveEmployee = async (employeeData) => {
    try {
      const payload = {
        firstName: employeeData.firstName || '',
        lastName: employeeData.lastName || '',
        email: employeeData.email || '',
        phone: employeeData.phone || '',
        // No fixed password: the server makes a random one and emails it.
        companyId,
        role: employeeData.roleIds?.[0] || 'Employee',
        roleIds: employeeData.roleIds || [],
        hireDate: employeeData.hireDate || new Date().toISOString(),
        salary: employeeData.salary || '',
        manager: employeeData.manager || '',
        branch: employeeData.branch || '',
        employmentType: employeeData.employmentType || '',
        status: employeeData.status || 'active',
        address: employeeData.address || '',
        emergencyContact: employeeData.emergencyContact || '',
        emergencyPhone: employeeData.emergencyPhone || '',
        skills: employeeData.skills || [],
        permissionIds: employeeData.permissionIds || [],
        avatar: employeeData.avatar || '',
        documents: employeeData.documents || []
      };

      if (employeeData.department) payload.departmentId = employeeData.department;
      if (employeeData.designationId) payload.designationId = employeeData.designationId;

      await createEmployee(payload, companyId);
      setIsEmployeeModalOpen(false);
      if (companyId) {
        refreshDashboard();
      }
    } catch (err) {
      alert('Failed to add employee: ' + (err?.response?.data?.message || err?.message || 'Unknown error'));
    }
  };

  const isZeroState = isManagement && !loading && failures.length === 0 &&
    metrics?.workspaceEmpty === true &&
    can('create', 'employee') && can('create', 'project');

  const [tourEnabled, setTourEnabled] = useState(false);

  useEffect(() => {
    if (loading || !isManagement) return;
    const forceTour = localStorage.getItem('dashflow_show_tour') === '1';
    if (forceTour || isZeroState) {
      if (forceTour) localStorage.removeItem('dashflow_show_tour');
      setTourEnabled(true);
    }
  }, [loading, isManagement, isZeroState]);

  const openAddEmployee = useCallback(() => setIsEmployeeModalOpen(true), []);

  useDashboardTour({
    enabled: tourEnabled && !loading && isManagement,
    onAddEmployee: openAddEmployee,
  });

  const replayTour = () => {
    resetDashboardTour();
    setTourEnabled(false);
    setTimeout(() => setTourEnabled(true), 50);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header onToggleSidebar={toggleMobileSidebar} />
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />

      <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14 pb-6`}>
        <motion.div
          className="px-3 sm:px-4 lg:px-5 py-4 max-w-[1440px] mx-auto space-y-3"
          initial="hidden"
          animate="show"
          variants={{
            hidden: {},
            show: { transition: { staggerChildren: 0.07 } },
          }}
        >

          {/* ── Greeting hero ─────────────────────────────────────────── */}
          <motion.div
            id="tour-greeting"
            variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div>
              <p className="text-[11px] text-muted-foreground">
                {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </p>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">
                {currentTime.getHours() < 12 ? 'Good morning' : currentTime.getHours() < 17 ? 'Good afternoon' : 'Good evening'}
                {user?.firstName ? `, ${user.firstName}` : ''}
              </h1>
            </div>
            {can('create', 'employee') && (
              <button
                id="tour-add-employee"
                onClick={() => setIsEmployeeModalOpen(true)}
                className="inline-flex items-center gap-1.5 h-8 px-3 bg-primary text-primary-foreground text-xs font-medium rounded-md hover:bg-primary/90 transition-colors self-start sm:self-auto"
              >
                <Icon name="UserPlus" size={14} />
                Add employee
              </button>
            )}
          </motion.div>

          {!companyId ? (
            <p role="alert">Select a workspace to load your dashboard.</p>
          ) : failures.length > 0 && (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 text-sm">
              <span>Couldn’t load dashboard {failures.join(', ')}.</span>
              <button type="button" className="text-primary font-medium" disabled={loading} onClick={() => refreshDashboard(failures)}>Retry</button>
            </div>
          )}

          {isZeroState && (
            <motion.div variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}>
              <ZeroStateGuide onAddEmployee={openAddEmployee} onStartTour={replayTour} />
            </motion.div>
          )}

          {/* ── Stat row ──────────────────────────────────────────────── */}
          {isManagement && loading && !metrics && !failures.includes('metrics') && (
            <CardGridSkeleton />
          )}
          {isManagement && metrics && (
            <motion.div
              id="tour-metrics"
              variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
            >
              {adminMetricsData?.map((metric, index) => (
                <MetricsCard
                  key={index}
                  title={metric?.title}
                  value={metric?.value}
                  description={metric?.description}
                  cornerBadge={metric?.cornerBadge}
                  onCornerClick={metric?.onCornerClick}
                  icon={metric?.icon}
                  color={metric?.color}
                  onClick={() => metric.navigateTo && navigate(metric.navigateTo)}
                />
              ))}
            </motion.div>
          )}

          {/* ── Bento: main chart + quick-actions rail ────────────────── */}
          <motion.div
            variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-2.5"
          >
            {charts && (isManagement || isTechnical) && (
              <div id="tour-attendance" className="lg:col-span-2 bg-card p-3 rounded-lg border border-border">
                <AttendanceChart data={charts?.attendance} loading={false} />
              </div>
            )}

            {filteredQuickActions.length > 0 && (
              <div className={(isManagement || isTechnical) ? '' : 'lg:col-span-3'}>
                <div id="tour-quick-actions" className="bg-card rounded-lg border border-border p-3 h-full">
                  <h2 className="text-sm font-semibold tracking-tight text-foreground mb-2">
                    Quick actions
                  </h2>
                  <div className={`grid gap-1 ${(isManagement || isTechnical) ? 'grid-cols-1' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
                    {filteredQuickActions?.map((action, index) => (
                      <button
                        key={index}
                        onClick={action?.onClick}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md border border-transparent hover:border-border hover:bg-muted/60 text-left transition-colors group"
                      >
                        <span className="w-7 h-7 rounded-md bg-muted text-muted-foreground flex items-center justify-center shrink-0">
                          <Icon name={action?.icon} size={14} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-foreground truncate">{action?.title}</span>
                          <span className="block text-[11px] text-muted-foreground truncate">{action?.description}</span>
                        </span>
                        <Icon
                          name="ArrowRight"
                          size={14}
                          className="ml-auto text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </motion.div>

          {/* ── Productivity + Finance row ────────────────────────────── */}
          {((isManagement || isTechnical) || (isFinance && financials)) && (
            <motion.div
              variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-2.5"
            >
              {charts && (isManagement || isTechnical) && (
                <div className="bg-card p-3 rounded-lg border border-border">
                  <ProductivityChart data={charts?.productivity} loading={false} />
                </div>
              )}
              {isFinance && financials && (
                <div className={`bg-card rounded-lg border border-border overflow-hidden ${(isManagement || isTechnical) ? 'lg:col-span-2' : 'lg:col-span-3'}`}>
                  <FinancialSummaryCard data={financials} loading={false} />
                </div>
              )}
            </motion.div>
          )}

          {/* ── Activity timeline ─────────────────────────────────────── */}
          {isManagement && (feed?.recentActivity || (loading && !feed && !failures.includes('feed'))) && (
            <motion.div
              variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
              className="space-y-2"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold tracking-tight text-foreground">Recent activity</h2>
                <span className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                  Live
                </span>
              </div>

              <div className="bg-card border border-border rounded-lg p-3">
                {loading && !feed ? (
                  <div className="space-y-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <Bone className="h-7 w-7 rounded-full shrink-0" />
                        <Bone className="h-3.5 flex-1" />
                        <Bone className="h-3 w-16" />
                      </div>
                    ))}
                  </div>
                ) : feed.recentActivity.length > 0 ? (
                  <ol className="relative border-l border-border ml-2 space-y-2">
                    {feed.recentActivity.map((log) => {
                      let iconName = 'Info';
                      if (log.type === 'task') iconName = 'CheckSquare';
                      else if (log.type === 'leave') iconName = 'Calendar';

                      return (
                        <li key={log.id} className="relative pl-5">
                          <span className="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full bg-muted border border-border text-muted-foreground flex items-center justify-center">
                            <Icon name={iconName} size={10} />
                          </span>
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-xs text-foreground leading-snug">{log.message}</p>
                            <span className="text-[10px] text-muted-foreground shrink-0 font-data">{log.time}</span>
                          </div>
                          <span className="text-[10px] text-muted-foreground/80 capitalize">{log.type}</span>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <div className="py-6 text-center text-muted-foreground flex flex-col items-center gap-1.5">
                    <Icon name="Inbox" size={28} />
                    <p className="text-xs">Nothing yet — activity will appear here.</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </motion.div>
      </main>

      {/*  EMPLOYEE MODAL */}
      <EmployeeModal
        isOpen={isEmployeeModalOpen}
        onClose={() => setIsEmployeeModalOpen(false)}
        employee={null}
        mode="add"
        onSave={handleSaveEmployee}
      />

    </div>
  );
};

export default Dashboard;
