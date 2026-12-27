import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../AppIcon';
import useAuthStore from '../../store/useAuthStore';
import useAssistantStore from '../../store/useAssistantStore';
import BrandMark, { BrandGlyph } from '../BrandMark';
import hr from '../../services/hr.service';
import {
  ROLES,
  isGlobalOwner as isGlobalOwnerUser,
  isSystemAdmin as isSystemAdminUser,
  isPlatformSuperAdmin,
  hasRole,
  hasNonEmployeeRole,
} from '../../config/roles';

let savedDesktopScroll = (() => {
  try {
    return Number(sessionStorage.getItem('dashflow_sidebar_scroll') || 0);
  } catch {
    return 0;
  }
})();

const COLLAPSE_KEY = 'dashflow_sidebar_collapsed';

const managerCache = { userId: null, value: false, promise: null };
const useIsManager = (userId) => {
  const [isManager, setIsManager] = useState(
    managerCache.userId === userId ? managerCache.value : false,
  );
  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    if (managerCache.userId !== userId || !managerCache.promise) {
      managerCache.userId = userId;
      managerCache.promise = hr.me().then((r) => Boolean(r?.isManager)).catch(() => false);
    }
    managerCache.promise.then((v) => {
      managerCache.value = v;
      if (alive) setIsManager(v);
    });
    return () => {
      alive = false;
    };
  }, [userId]);
  return isManager;
};

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
};

if (typeof document !== 'undefined' && readCollapsed()) {
  document.documentElement.classList.add('sidebar-collapsed');
}

const RAIL_META = {
  home: { label: 'Home', icon: 'Home', createPath: '/task-management', createLabel: 'New' },
  work: { label: 'Work', icon: 'Briefcase', createPath: '/projects', createLabel: 'Project' },
  people: { label: 'People', icon: 'Users', createPath: '/employee-management', createLabel: 'Add' },
  finance: { label: 'Finance', icon: 'Wallet', createPath: '/finance', createLabel: 'Entry' },
  admin: { label: 'Admin', icon: 'SlidersHorizontal', createPath: '/company-profile', createLabel: null },
};

const SECTION_TO_RAIL = {
  overview: 'home',
  'self-service': 'home',
  workspace: 'home',
  work: 'work',
  people: 'people',
  hr: 'people',
  finance: 'finance',
  administration: 'admin',
  system_administration: 'admin',
};

const Sidebar = ({ isMobileOpen = false, onMobileClose }) => {
  const [isCollapsed, setIsCollapsed] = useState(readCollapsed);
  const [activeRail, setActiveRail] = useState('home');

  const toggleCollapsed = () => {
    setIsCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {}
      document.documentElement.classList.toggle('sidebar-collapsed', next);
      return next;
    });
  };

  const navigate = useNavigate();
  const location = useLocation();
  const activePath = location.pathname;
  const { user, can } = useAuthStore();
  const isManager = useIsManager(user?.id);
  const desktopNavRef = useRef(null);

  const isGlobalOwner = isGlobalOwnerUser(user);
  const isSystemAdmin = isSystemAdminUser(user);
  const isPlatformAdmin = isPlatformSuperAdmin(user);
  const isCompanyAdmin = isSystemAdmin || hasRole(user, ROLES.ADMIN);
  const isAdmin =
    isCompanyAdmin ||
    hasRole(user, ROLES.SUPER_ADMIN, ROLES.MANAGER, ROLES.HR_MANAGER) ||
    hasNonEmployeeRole(user) ||
    (user?.permissions && user.permissions.length > 0) ||
    isGlobalOwner;

  const canAccess = (permission, alwaysShow = false) => {
    if (alwaysShow) return true;
    if (!permission) return false;
    const isFullAdmin = isCompanyAdmin || isSystemAdmin || isGlobalOwner;
    return isFullAdmin || can(permission.action, permission.resource);
  };

  const sections = useMemo(() => {
    if (!user) return [];

    const systemAdminSection = {
      key: 'system_administration',
      label: 'System Admin',
      items: [
        { key: 'manage_companies', label: 'Companies', icon: 'Building2', path: '/system/companies', alwaysShow: true },
        { key: 'global_users', label: 'All Admins', icon: 'Globe', path: '/global-users', alwaysShow: true },
        { key: 'profile', label: 'My Profile', icon: 'UserCircle2', path: '/profile', alwaysShow: true },
      ],
    };

    if (isPlatformAdmin) {
      return [systemAdminSection];
    }

    if (!isAdmin) {
      return [
        {
          key: 'overview',
          label: 'Overview',
          items: [
            { key: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard', path: '/dashboard', alwaysShow: true },
            { key: 'team-chat', label: 'Team Chat', icon: 'MessageSquare', path: '/chat', alwaysShow: true },
            { key: 'assistant', label: 'Ask Dashflow', icon: 'Sparkles', path: '/assistant', alwaysShow: true },
            { key: 'notifications', label: 'Notifications', icon: 'Bell', path: '/notifications', alwaysShow: true },
            isManager && { key: 'team-approvals', label: 'Team Approvals', icon: 'Inbox', path: '/hr/approvals', alwaysShow: true },
          ].filter(Boolean),
        },
        {
          key: 'work',
          label: 'Work',
          items: [
            { key: 'my-tasks', label: 'My Tasks', icon: 'CheckSquare', path: '/task-management', alwaysShow: true },
            { key: 'quick-attendance', label: 'Quick Attendance', icon: 'Clock3', path: '/employee-check-in-check-out', alwaysShow: true },
            { key: 'my-attendance', label: 'My Attendance', icon: 'CalendarCheck', path: '/employee-attendance', alwaysShow: true },
            { key: 'my-leaves', label: 'My Leaves', icon: 'CalendarDays', path: '/employee/leaves', alwaysShow: true },
            { key: 'holiday-calendar', label: 'Holiday Calendar', icon: 'Calendar', path: '/holiday-calendar', alwaysShow: true },
          ],
        },
        {
          key: 'people',
          label: 'People & HR',
          items: [
            { key: 'my-hr', label: 'My HR Profile', icon: 'IdCard', path: '/my/hr', alwaysShow: true },
            { key: 'my-documents', label: 'My Documents', icon: 'FolderOpen', path: '/employee/documents', alwaysShow: true },
            { key: 'my-requests', label: 'My Requests', icon: 'ClipboardList', path: '/my/requests', alwaysShow: true },
            { key: 'my-performance', label: 'My Performance', icon: 'Target', path: '/my/performance', alwaysShow: true },
            { key: 'engage', label: 'Engage', icon: 'Megaphone', path: '/engage', alwaysShow: true },
            { key: 'org-chart', label: 'Org Chart', icon: 'Network', path: '/org-chart', alwaysShow: true },
            { key: 'resignation', label: 'Resignation', icon: 'LogOut', path: '/employee/resignation', alwaysShow: true },
          ],
        },
        {
          key: 'finance',
          label: 'Pay',
          items: [
            { key: 'my-payroll', label: 'My Payroll', icon: 'ReceiptText', path: '/employee/payroll', alwaysShow: true },
          ],
        },
        {
          key: 'administration',
          label: 'Account',
          items: [
            { key: 'profile', label: 'Profile', icon: 'UserCircle2', path: '/profile', alwaysShow: true },
          ],
        },
      ];
    }

    return [
      {
        key: 'overview',
        label: 'Overview',
        items: [
          { key: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard', path: '/dashboard', alwaysShow: true },
          { key: 'team-chat', label: 'Team Chat', icon: 'MessageSquare', path: '/chat', alwaysShow: true },
          { key: 'assistant', label: 'Ask Dashflow', icon: 'Sparkles', path: '/assistant', alwaysShow: true },
          { key: 'notifications', label: 'Notifications', icon: 'Bell', path: '/notifications', permission: { action: 'read', resource: 'notification' } },
          { key: 'email-templates', label: 'Email Templates', icon: 'Mail', path: '/notifications/templates', permission: { action: 'manage', resource: 'notification' } },
        ],
      },
      {
        key: 'people',
        label: 'People',
        items: [
          { key: 'employee-directory', label: 'Directory', icon: 'Users', path: '/employee-management', permission: { action: 'read', resource: 'employee' } },
          { key: 'employee-leaves', label: 'Leave Requests', icon: 'CalendarOff', path: '/employee-leave', permission: { action: 'manage', resource: 'leave' } },
          { key: 'offboarding', label: 'Exits', icon: 'DoorOpen', path: '/offboarding', permission: { action: 'update', resource: 'employee' } },
          { key: 'documents', label: 'Documents', icon: 'FileText', path: '/documents', permission: { action: 'update', resource: 'employee' } },
          { key: 'attendance', label: 'Attendance', icon: 'CalendarCheck', path: '/attendance-management', permission: { action: 'manage', resource: 'attendance' } },
          { key: 'holiday-calendar', label: 'Holiday Calendar', icon: 'Calendar', path: '/holiday-calendar', permission: { action: 'manage', resource: 'attendance' } },
          { key: 'org-chart', label: 'Org Chart', icon: 'Network', path: '/org-chart', alwaysShow: true },
        ],
      },
      {
        key: 'hr',
        label: 'HR',
        items: [
          { key: 'hr-approvals', label: 'Approvals', icon: 'Inbox', path: '/hr/approvals', permission: { action: 'update', resource: 'employee' } },
          { key: 'hr-onboarding', label: 'Onboarding', icon: 'UserPlus', path: '/hr/onboarding', permission: { action: 'update', resource: 'employee' } },
          { key: 'hr-leave-policy', label: 'Leave Policy', icon: 'CalendarCog', path: '/hr/leave-policy', permission: { action: 'update', resource: 'employee' } },
          { key: 'hr-shifts', label: 'Shifts & Roster', icon: 'Clock', path: '/hr/shifts', permission: { action: 'update', resource: 'employee' } },
          { key: 'hr-performance', label: 'Performance', icon: 'Target', path: '/hr/performance', permission: { action: 'update', resource: 'employee' } },
          { key: 'hr-hiring', label: 'Hiring', icon: 'UserSearch', path: '/hr/hiring', permission: { action: 'update', resource: 'employee' } },
          { key: 'hr-assets', label: 'Assets', icon: 'Laptop', path: '/hr/assets', permission: { action: 'update', resource: 'employee' } },
          { key: 'hr-engagement', label: 'Engagement', icon: 'Megaphone', path: '/hr/engagement', permission: { action: 'update', resource: 'employee' } },
          { key: 'hr-reports', label: 'HR Reports', icon: 'BarChart3', path: '/hr/reports', permission: { action: 'update', resource: 'employee' } },
        ],
      },
      !user?.roles?.some((r) => r.name === 'Admin' || r.name === 'Super Admin') && {
        key: 'self-service',
        label: 'Self Service',
        items: [
          { key: 'my-attendance', label: 'My Attendance', icon: 'CalendarCheck', path: '/employee-attendance', alwaysShow: true },
          { key: 'my-leaves', label: 'My Leaves', icon: 'CalendarDays', path: '/employee/leaves', alwaysShow: true },
          { key: 'my-payroll', label: 'My Payroll', icon: 'ReceiptText', path: '/employee/payroll', alwaysShow: true },
          { key: 'my-requests', label: 'My Requests', icon: 'ClipboardList', path: '/my/requests', alwaysShow: true },
          { key: 'my-documents', label: 'My Documents', icon: 'FolderOpen', path: '/employee/documents', alwaysShow: true },
          { key: 'my-hr', label: 'My HR Profile', icon: 'IdCard', path: '/my/hr', alwaysShow: true },
          { key: 'my-performance', label: 'My Performance', icon: 'Target', path: '/my/performance', alwaysShow: true },
          { key: 'engage', label: 'Engage', icon: 'Megaphone', path: '/engage', alwaysShow: true },
          isManager && !can('update', 'employee') && { key: 'team-approvals', label: 'Team Approvals', icon: 'Inbox', path: '/hr/approvals', alwaysShow: true },
          { key: 'resignation', label: 'Resignation', icon: 'LogOut', path: '/employee/resignation', alwaysShow: true },
        ].filter(Boolean),
      },
      {
        key: 'work',
        label: 'Work',
        items: [
          { key: 'projects', label: 'Projects', icon: 'FolderKanban', path: '/projects', permission: { action: 'manage', resource: 'project' } },
          { key: 'tasks', label: 'Tasks', icon: 'CheckSquare', path: '/task-management', alwaysShow: true },
          { key: 'time-tracking', label: 'Time Tracking', icon: 'Clock', path: '/time-tracking', permission: { action: 'read', resource: 'time-tracking' } },
          { key: 'monitoring', label: 'Monitoring', icon: 'Activity', path: '/monitoring-dashboard', permission: { action: 'manage', resource: 'monitoring' } },
          { key: 'clients', label: 'Clients', icon: 'Building2', path: '/client-management', permission: { action: 'manage', resource: 'client' } },
          { key: 'jobs', label: 'Jobs', icon: 'Briefcase', path: '/difmo-jobs', permission: { action: 'read', resource: 'job' } },
        ],
      },
      {
        key: 'finance',
        label: 'Finance',
        items: [
          { key: 'payroll', label: 'Payroll', icon: 'Receipt', path: '/payroll', permission: { action: 'manage', resource: 'payroll' } },
          { key: 'payroll-compliance', label: 'Payroll Compliance', icon: 'Landmark', path: '/hr/payroll-compliance', permission: { action: 'update', resource: 'employee' } },
          { key: 'finance', label: 'Finance Dashboard', icon: 'Wallet', path: '/finance', permission: { action: 'manage', resource: 'expense' } },
        ],
      },
      {
        key: 'administration',
        label: 'Settings',
        items: [
          { key: 'company-profile', label: 'Company Profile', icon: 'Building', path: '/company-profile', permission: { action: 'update', resource: 'company' } },
          isCompanyAdmin && { key: 'subscription', label: 'Subscription', icon: 'CreditCard', path: '/subscription', alwaysShow: true },
          isCompanyAdmin && { key: 'roles', label: 'Roles & Permissions', icon: 'ShieldCheck', path: '/settings/roles', alwaysShow: true },
          isCompanyAdmin && { key: 'user-permissions', label: 'User Permissions', icon: 'UserCog', path: '/settings/user-permissions', alwaysShow: true },
          { key: 'connectors', label: 'Connectors & MCP', icon: 'Plug', path: '/connectors', alwaysShow: true },
        ].filter(Boolean),
      },
    ].filter(Boolean);
  }, [user, isAdmin, isSystemAdmin, isPlatformAdmin, isGlobalOwner, can, isManager, isCompanyAdmin]);

  const normalizedSections = useMemo(() => {
    return sections
      .map((section) => ({
        ...section,
        items: section.items
          .map((item) => {
            if (!item.children) {
              return canAccess(item.permission, item.alwaysShow) ? item : null;
            }
            const visibleChildren = item.children.filter((child) =>
              canAccess(child.permission, child.alwaysShow),
            );
            if (!visibleChildren.length) return null;
            return { ...item, children: visibleChildren };
          })
          .filter(Boolean),
      }))
      .filter((section) => section.items.length > 0);
  }, [sections]);

  // Group normalized sections into ClickUp-style top-level rail categories
  const railGroups = useMemo(() => {
    const buckets = {};
    normalizedSections.forEach((sec) => {
      const railKey = SECTION_TO_RAIL[sec.key] || 'home';
      if (!buckets[railKey]) buckets[railKey] = [];
      buckets[railKey].push(sec);
    });
    const order = ['home', 'work', 'people', 'finance', 'admin'];
    return order
      .filter((k) => buckets[k]?.length)
      .map((k) => ({
        key: k,
        ...RAIL_META[k],
        sections: buckets[k],
      }));
  }, [normalizedSections]);

  const isPathActive = (path) => activePath === path || activePath.startsWith(`${path}/`);

  // Automatically sync active rail to whichever category owns the current route
  useLayoutEffect(() => {
    const matched = railGroups.find((g) =>
      g.sections.some((sec) =>
        sec.items.some((item) =>
          item.children
            ? item.children.some((c) => isPathActive(c.path))
            : isPathActive(item.path),
        ),
      ),
    );
    if (matched) {
      setActiveRail(matched.key);
    } else if (railGroups.length && !railGroups.some((g) => g.key === activeRail)) {
      setActiveRail(railGroups[0].key);
    }

    if (desktopNavRef.current && savedDesktopScroll > 0) {
      desktopNavRef.current.scrollTop = savedDesktopScroll;
    }
  }, [activePath, railGroups]);

  useEffect(() => {
    if (!isMobileOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onMobileClose?.();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [isMobileOpen, onMobileClose]);

  const handleScroll = (e) => {
    savedDesktopScroll = e.currentTarget.scrollTop;
    try {
      sessionStorage.setItem('dashflow_sidebar_scroll', String(savedDesktopScroll));
    } catch {}
  };

  const handleLeafNavigation = (path) => {
    if (path === '/assistant') {
      useAssistantStore.getState().toggle();
      onMobileClose?.();
      return;
    }
    if (desktopNavRef.current) {
      savedDesktopScroll = desktopNavRef.current.scrollTop;
      try {
        sessionStorage.setItem('dashflow_sidebar_scroll', String(savedDesktopScroll));
      } catch {}
    }
    if (path && activePath !== path) {
      navigate(path);
    }
    onMobileClose?.();
  };

  const currentRailGroup =
    railGroups.find((g) => g.key === activeRail) || railGroups[0] || null;

  const userName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
    user?.name ||
    user?.email ||
    'User';
  const initials = userName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'DF';
  const companyLabel = user?.company?.name || user?.roleName || 'Workspace';

  const renderRail = (mobile = false) => (
    <div className="w-[68px] shrink-0 h-full flex flex-col items-center justify-between py-2.5 border-r border-sidebar-border/70 bg-sidebar">
      <div className="flex flex-col items-center gap-1.5 w-full px-1.5">
        <button
          type="button"
          onClick={() => handleLeafNavigation('/dashboard')}
          className="h-10 w-10 flex items-center justify-center rounded-xl hover:bg-muted/70 transition-colors mb-1"
          title="Dashflow"
        >
          <BrandGlyph size={24} />
        </button>

        {railGroups.map((group) => {
          const isSelected = currentRailGroup?.key === group.key;
          return (
            <button
              key={group.key}
              type="button"
              onClick={() => {
                setActiveRail(group.key);
                if (isCollapsed && !mobile) {
                  const firstPath = group.sections?.[0]?.items?.[0]?.path;
                  if (firstPath) handleLeafNavigation(firstPath);
                }
              }}
              className={`w-full flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-all duration-150 ${
                isSelected
                  ? 'bg-primary/12 text-primary font-semibold shadow-xs'
                  : 'text-sidebar-muted hover:bg-muted/70 hover:text-sidebar-foreground font-medium'
              }`}
              title={group.label}
            >
              <Icon name={group.icon} size={17} strokeWidth={isSelected ? 2.1 : 1.75} />
              <span className="text-[10px] leading-tight tracking-tight truncate max-w-full">
                {group.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col items-center gap-1 w-full px-1.5">
        <button
          type="button"
          onClick={() => handleLeafNavigation('/assistant')}
          className={`w-full flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-colors ${
            isPathActive('/assistant')
              ? 'bg-primary/12 text-primary font-semibold'
              : 'text-sidebar-muted hover:bg-muted/70 hover:text-sidebar-foreground'
          }`}
          title="Ask Dashflow AI"
        >
          <Icon name="Sparkles" size={16} />
          <span className="text-[10px] leading-tight">Copilot</span>
        </button>

        <button
          type="button"
          onClick={() => handleLeafNavigation('/connectors')}
          className={`w-full flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-colors ${
            isPathActive('/connectors')
              ? 'bg-primary/12 text-primary font-semibold'
              : 'text-sidebar-muted hover:bg-muted/70 hover:text-sidebar-foreground'
          }`}
          title="Connectors & Token Settings"
        >
          <Icon name="Settings" size={16} />
          <span className="text-[10px] leading-tight">Tokens</span>
        </button>

        {!mobile && (
          <button
            type="button"
            onClick={toggleCollapsed}
            className="w-full flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-sidebar-muted hover:bg-muted/70 hover:text-sidebar-foreground transition-colors"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Icon name={isCollapsed ? 'PanelLeftOpen' : 'PanelLeftClose'} size={15} />
          </button>
        )}
      </div>
    </div>
  );

  const renderSubPanel = (mobile = false) => {
    if (!currentRailGroup) return null;

    return (
      <div className="flex-1 min-w-0 h-full flex flex-col bg-card/40">
        {/* Sub-panel header */}
        <div className="h-14 shrink-0 px-3 border-b border-sidebar-border/70 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-sidebar-foreground truncate">
            {currentRailGroup.label}
          </span>
          {mobile ? (
            <button
              type="button"
              onClick={onMobileClose}
              aria-label="Close menu"
              className="p-1.5 text-sidebar-muted hover:bg-muted hover:text-sidebar-foreground rounded-lg"
            >
              <Icon name="X" size={18} />
            </button>
          ) : (
            currentRailGroup.createLabel &&
            currentRailGroup.createPath &&
            (currentRailGroup.key !== 'work' || isCompanyAdmin || can('manage', 'project')) &&
            (currentRailGroup.key !== 'people' || isCompanyAdmin || can('create', 'employee')) && (
              <button
                type="button"
                onClick={() => handleLeafNavigation(currentRailGroup.createPath)}
                className="h-7 px-2.5 rounded-lg bg-primary text-white hover:bg-primary/90 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                title={`Go to ${currentRailGroup.createLabel}`}
              >
                <Icon name="Plus" size={12} />
                <span>{currentRailGroup.createLabel}</span>
              </button>
            )
          )}
        </div>

        {/* Sub-panel navigation items */}
        <nav
          ref={mobile ? undefined : desktopNavRef}
          onScroll={mobile ? undefined : handleScroll}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 py-3 space-y-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
        >
          {currentRailGroup.sections.map((section) => (
            <div key={section.key} className="space-y-1">
              <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted/80">
                {section.label}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isPathActive(item.path);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleLeafNavigation(item.path)}
                      className={`w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs leading-snug transition-colors ${
                        active
                          ? 'bg-primary/12 text-primary font-semibold'
                          : 'text-sidebar-foreground/80 hover:bg-muted/70 hover:text-sidebar-foreground font-normal'
                      }`}
                    >
                      <Icon
                        name={item.icon}
                        size={14}
                        strokeWidth={active ? 2.2 : 1.75}
                        className="shrink-0"
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom user profile card */}
        <div className="shrink-0 p-2 border-t border-sidebar-border/70">
          <button
            type="button"
            onClick={() => handleLeafNavigation('/profile')}
            className="w-full flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-muted/70 transition-colors text-left"
          >
            <div className="w-7 h-7 rounded-full bg-primary/15 text-primary text-[11px] font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-sidebar-foreground truncate leading-tight">
                {userName}
              </p>
              <p className="text-[10px] text-sidebar-muted truncate leading-tight">
                {companyLabel}
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  };

  const renderSimpleEmployeeSidebar = (mobile = false) => {
    const collapsed = !mobile && isCollapsed;
    return (
      <div className="w-full h-full flex flex-col bg-sidebar">
        {/* Header */}
        <div className={`h-14 shrink-0 px-3 border-b border-sidebar-border/70 flex items-center ${collapsed ? 'justify-center' : 'justify-between gap-2'}`}>
          <button
            type="button"
            onClick={() => handleLeafNavigation('/dashboard')}
            className="flex items-center gap-2 min-w-0"
            title="Dashflow"
          >
            {collapsed ? <BrandGlyph size={28} /> : <BrandMark />}
          </button>
          {mobile ? (
            <button
              type="button"
              onClick={onMobileClose}
              aria-label="Close menu"
              className="p-1.5 text-sidebar-muted hover:bg-muted hover:text-sidebar-foreground rounded-lg"
            >
              <Icon name="X" size={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="p-1.5 rounded-lg text-sidebar-muted hover:bg-muted/70 hover:text-sidebar-foreground transition-colors"
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              <Icon name={isCollapsed ? 'PanelLeftOpen' : 'PanelLeftClose'} size={15} />
            </button>
          )}
        </div>

        {/* Single-pane employee navigation */}
        <nav
          ref={mobile ? undefined : desktopNavRef}
          onScroll={mobile ? undefined : handleScroll}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-2.5 py-3 space-y-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
        >
          {normalizedSections.map((section) => (
            <div key={section.key} className="space-y-1">
              {!collapsed && (
                <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted/80">
                  {section.label}
                </p>
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isPathActive(item.path);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleLeafNavigation(item.path)}
                      title={collapsed ? item.label : undefined}
                      className={`w-full flex items-center ${collapsed ? 'justify-center px-1.5 py-2' : 'gap-2.5 px-2.5 py-1.5'} rounded-lg text-xs leading-snug transition-colors ${
                        active
                          ? 'bg-primary/12 text-primary font-semibold'
                          : 'text-sidebar-foreground/80 hover:bg-muted/70 hover:text-sidebar-foreground font-normal'
                      }`}
                    >
                      <Icon
                        name={item.icon}
                        size={16}
                        strokeWidth={active ? 2.2 : 1.75}
                        className="shrink-0"
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom quick actions + User profile */}
        <div className="shrink-0 p-2 border-t border-sidebar-border/70 space-y-1.5">
          {!collapsed && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => handleLeafNavigation('/assistant')}
                className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-sidebar-border/80 text-[11px] font-medium text-sidebar-foreground/80 hover:bg-muted/70 transition-colors"
                title="Ask Dashflow AI"
              >
                <Icon name="Sparkles" size={13} className="text-primary" />
                <span>Copilot</span>
              </button>
              <button
                type="button"
                onClick={() => handleLeafNavigation('/connectors')}
                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border text-[11px] font-medium transition-colors ${
                  isPathActive('/connectors')
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-sidebar-border/80 text-sidebar-foreground/80 hover:bg-muted/70'
                }`}
                title="Connectors & Tokens"
              >
                <Icon name="Settings" size={13} />
                <span>Tokens</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => handleLeafNavigation('/profile')}
            className={`w-full flex items-center ${collapsed ? 'justify-center' : 'gap-2'} rounded-xl px-2 py-1.5 hover:bg-muted/70 transition-colors text-left`}
          >
            <div className="w-7 h-7 rounded-full bg-primary/15 text-primary text-[11px] font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-sidebar-foreground truncate leading-tight">
                  {userName}
                </p>
                <p className="text-[10px] text-sidebar-muted truncate leading-tight">
                  {companyLabel}
                </p>
              </div>
            )}
          </button>
        </div>
      </div>
    );
  };

  const isSimpleEmployee = Boolean(user) && !isAdmin && !isPlatformAdmin;

  return (
    <>
      <div
        className={`lg:hidden fixed inset-0 bg-black/50 z-40 transition-opacity duration-300 ${
          isMobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onMobileClose}
        aria-hidden="true"
      />

      <aside
        className={`lg:hidden fixed inset-y-0 left-0 z-50 w-72 bg-sidebar text-sidebar-foreground border-r border-sidebar-border transform transition-transform duration-300 ease-in-out overflow-hidden flex ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {isSimpleEmployee ? (
          renderSimpleEmployeeSidebar(true)
        ) : (
          <>
            {renderRail(true)}
            {renderSubPanel(true)}
          </>
        )}
      </aside>

      <aside
        className={`hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 ${
          isCollapsed ? 'lg:w-16' : 'lg:w-60'
        } lg:h-screen bg-sidebar text-sidebar-foreground border-r border-sidebar-border/80 overflow-hidden transition-all duration-200`}
      >
        {isSimpleEmployee ? (
          renderSimpleEmployeeSidebar(false)
        ) : (
          <>
            {renderRail(false)}
            {!isCollapsed && renderSubPanel(false)}
          </>
        )}
      </aside>
    </>
  );
};

export default Sidebar;
