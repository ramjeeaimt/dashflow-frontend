import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../AppIcon';
import useAuthStore from '../../store/useAuthStore';
import BrandMark, { BrandGlyph } from '../BrandMark';
import hr from '../../services/hr.service';
import { ROLES, isGlobalOwner as isGlobalOwnerUser, isSystemAdmin as isSystemAdminUser, isPlatformSuperAdmin, hasRole, hasNonEmployeeRole } from '../../config/roles';

// Persist sidebar scroll position across route navigations so clicking an item never jumps to the top
let savedDesktopScroll = (() => {
  try {
    return Number(sessionStorage.getItem('dashflow_sidebar_scroll') || 0);
  } catch {
    return 0;
  }
})();

const COLLAPSE_KEY = 'dashflow_sidebar_collapsed';

// Whether the signed-in person has direct reports (shows "Team approvals"). Asked once per user per session.
const managerCache = { userId: null, value: false, promise: null };
const useIsManager = (userId) => {
  const [isManager, setIsManager] = useState(managerCache.userId === userId ? managerCache.value : false);
  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    if (managerCache.userId !== userId || !managerCache.promise) {
      managerCache.userId = userId;
      managerCache.promise = hr.me().then((r) => Boolean(r?.isManager)).catch(() => false);
    }
    managerCache.promise.then((v) => { managerCache.value = v; if (alive) setIsManager(v); });
    return () => { alive = false; };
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

const Sidebar = ({ isMobileOpen = false, onMobileClose }) => {
  const [isCollapsed, setIsCollapsed] = useState(readCollapsed);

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
  const [openGroups, setOpenGroups] = useState({});
  const isManager = useIsManager(user?.id);
  const desktopNavRef = useRef(null);
  const mobileNavRef = useRef(null);

  const isGlobalOwner = isGlobalOwnerUser(user);
  const isSystemAdmin = isSystemAdminUser(user);
  const isPlatformAdmin = isPlatformSuperAdmin(user); // cross-company operators only
  const isCompanyAdmin = isSystemAdmin || hasRole(user, ROLES.ADMIN);
  const isAdmin = isCompanyAdmin ||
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
        {
          key: 'manage_companies',
          label: 'Companies',
          icon: 'Building2',
          path: '/system/companies',
          alwaysShow: true
        },
        {
          key: 'global_users',
          label: 'All Admins',
          icon: 'Globe',
          path: '/global-users',
          alwaysShow: true
        },
        { key: 'profile', label: 'My Profile', icon: 'UserCircle2', path: '/profile', alwaysShow: true },
      ]
    };

    // Only cross-company platform operators (Super Admin role or the platform
    // super-admin emails) get the platform-only "System Admin" view. Company
    // admins fall through to the full company sidebar below.
    if (isPlatformAdmin) {
      return [systemAdminSection];
    }

    if (!isAdmin) {
      return [
        {
          key: 'workspace',
          label: 'Workspace',
          items: [
            { key: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard', path: '/dashboard', alwaysShow: true },
            { key: 'assistant', label: 'Ask Dashflow', icon: 'Sparkles', path: '/assistant', alwaysShow: true },
            { key: 'notifications', label: 'Notifications', icon: 'Bell', path: '/notifications', alwaysShow: true },
            { key: 'my-tasks', label: 'My Tasks', icon: 'CheckSquare', path: '/task-management', alwaysShow: true },
            { key: 'quick-attendance', label: 'Quick Attendance', icon: 'Clock3', path: '/employee-check-in-check-out', alwaysShow: true },
            { key: 'my-attendance', label: 'My Attendance', icon: 'CalendarCheck', path: '/employee-attendance', alwaysShow: true },
            { key: 'my-leaves', label: 'My Leaves', icon: 'CalendarDays', path: '/employee/leaves', alwaysShow: true },
            { key: 'holiday-calendar', label: 'Holiday Calendar', icon: 'Calendar', path: '/holiday-calendar', alwaysShow: true },
            { key: 'my-payroll', label: 'My Payroll', icon: 'ReceiptText', path: '/employee/payroll', alwaysShow: true },
            { key: 'my-requests', label: 'My Requests', icon: 'ClipboardList', path: '/my/requests', alwaysShow: true },
            { key: 'my-documents', label: 'My Documents', icon: 'FolderOpen', path: '/employee/documents', alwaysShow: true },
            { key: 'my-hr', label: 'My HR Profile', icon: 'IdCard', path: '/my/hr', alwaysShow: true },
            { key: 'my-performance', label: 'My Performance', icon: 'Target', path: '/my/performance', alwaysShow: true },
            { key: 'engage', label: 'Engage', icon: 'Megaphone', path: '/engage', alwaysShow: true },
            { key: 'org-chart', label: 'Org Chart', icon: 'Network', path: '/org-chart', alwaysShow: true },
            isManager && { key: 'team-approvals', label: 'Team Approvals', icon: 'Inbox', path: '/hr/approvals', alwaysShow: true },
            { key: 'resignation', label: 'Resignation', icon: 'LogOut', path: '/employee/resignation', alwaysShow: true },
            { key: 'profile', label: 'Profile', icon: 'UserCircle2', path: '/profile', alwaysShow: true },
          ].filter(Boolean)
        }
      ];
    }

    const adminSections = [
      {
        key: 'overview',
        label: 'Overview',
        items: [
          { key: 'dashboard', label: 'Dashboard', icon: 'LayoutDashboard', path: '/dashboard', alwaysShow: true },
          { key: 'assistant', label: 'Ask Dashflow', icon: 'Sparkles', path: '/assistant', alwaysShow: true },
          { key: 'notifications', label: 'Notifications', icon: 'Bell', path: '/notifications', permission: { action: 'read', resource: 'notification' } },
          { key: 'email-templates', label: 'Email Templates', icon: 'Mail', path: '/notifications/templates', permission: { action: 'manage', resource: 'notification' } },
        ]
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
        ]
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
        ]
      },
      !user?.roles?.some(r => r.name === 'Admin' || r.name === 'Super Admin') && {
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
        ].filter(Boolean)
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
        ]
      },
      {
        key: 'finance',
        label: 'Finance',
        items: [
          { key: 'payroll', label: 'Payroll', icon: 'Receipt', path: '/payroll', permission: { action: 'manage', resource: 'payroll' } },
          { key: 'payroll-compliance', label: 'Payroll Compliance', icon: 'Landmark', path: '/hr/payroll-compliance', permission: { action: 'update', resource: 'employee' } },
          { key: 'finance', label: 'Finance Dashboard', icon: 'Wallet', path: '/finance', permission: { action: 'manage', resource: 'expense' } },
        ]
      },
      {
        key: 'administration',
        label: 'Settings',
        items: [
          { key: 'company-profile', label: 'Company Profile', icon: 'Building', path: '/company-profile', permission: { action: 'update', resource: 'company' } },
          isCompanyAdmin && { key: 'subscription', label: 'Subscription', icon: 'CreditCard', path: '/subscription', alwaysShow: true },
          isCompanyAdmin && { key: 'roles', label: 'Roles & Permissions', icon: 'ShieldCheck', path: '/settings/roles', alwaysShow: true },
          isCompanyAdmin && { key: 'user-permissions', label: 'User Permissions', icon: 'UserCog', path: '/settings/user-permissions', alwaysShow: true },
        ].filter(Boolean)
      }
    ].filter(Boolean);

    // Note: the platform-only view (System Admin section) is granted to the
    // global owner ONLY, handled above via `isGlobalOwner`. Being in the legacy
    // admin email allowlist (`isSystemAdmin`) means "company admin" — those users
    // must see the full company sidebar, not the cross-company platform tools
    // (which the backend restricts to the super owner anyway).
    return adminSections;
  }, [user, isAdmin, isSystemAdmin, isPlatformAdmin, isGlobalOwner, can, isManager]);

  const normalizedSections = useMemo(() => {
    return sections
      .map((section) => ({
        ...section,
        items: section.items
          .map((item) => {
            if (!item.children) {
              return canAccess(item.permission, item.alwaysShow) ? item : null;
            }

            const visibleChildren = item.children.filter((child) => canAccess(child.permission, child.alwaysShow));
            if (!visibleChildren.length) return null;
            return { ...item, children: visibleChildren };
          })
          .filter(Boolean)
      }))
      .filter((section) => section.items.length > 0);
  }, [sections]);

  // Open the group containing the active route BEFORE the browser paints, so a
  // freshly-mounted sidebar (each route renders its own) never flashes all-collapsed
  // then snaps open — that snap was the "jerk" on navigation.
  // Open the group containing the active route BEFORE the browser paints
  useLayoutEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      normalizedSections.forEach((section) => {
        section.items.forEach((item) => {
          if (item.children && item.children.some((child) => activePath.startsWith(child.path))) {
            next[item.key] = true; // ensure active group is open; keep user's other toggles
          }
        });
      });
      return next;
    });

    // Immediately restore scroll position before the browser paints
    if (desktopNavRef.current && savedDesktopScroll > 0) {
      desktopNavRef.current.scrollTop = savedDesktopScroll;
    }
  }, [activePath, normalizedSections]);

  // Secondary effect to ensure scroll stays in place after groups expand / child items layout
  useEffect(() => {
    if (desktopNavRef.current && savedDesktopScroll > 0) {
      desktopNavRef.current.scrollTop = savedDesktopScroll;
    }
  }, [activePath, openGroups]);

  // Mobile drawer: close on Escape and stop the page behind it from scrolling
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

  const isPathActive = (path) => activePath === path || activePath.startsWith(`${path}/`);
  const isGroupActive = (item) => item.children?.some((child) => isPathActive(child.path));

  const handleLeafNavigation = (path) => {
    // Save current sidebar scroll position right before routing
    if (desktopNavRef.current) {
      savedDesktopScroll = desktopNavRef.current.scrollTop;
      try {
        sessionStorage.setItem('dashflow_sidebar_scroll', String(savedDesktopScroll));
      } catch {}
    }

    // Don't re-navigate to the page we're already on — that would remount the
    // whole page (and this sidebar) for nothing, which reads as a jump.
    // Only skip exact matches: from a sub-route (e.g. /payroll/123) clicking
    // the parent item must still navigate back to it.
    if (path && activePath !== path) {
      navigate(path);
    }
    onMobileClose?.();
  };

  const handleGroupClick = (item) => {
    if (isCollapsed) {
      const firstChild = item.children?.[0];
      if (firstChild?.path) {
        handleLeafNavigation(firstChild.path);
      }
      return;
    }
    setOpenGroups((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
  };

  const renderLeafItem = (item, mobile = false) => {
    const isActive = isPathActive(item.path);
    return (
      <button
        key={item.key}
        onClick={() => handleLeafNavigation(item.path)}
        className={`group w-full flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs leading-snug transition-all duration-150 ${isActive
          ? 'bg-primary/[0.08] text-primary font-medium'
          : 'text-slate-600 dark:text-slate-400 font-normal hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
        } ${isCollapsed && !mobile ? 'justify-center' : ''}`}
        title={isCollapsed && !mobile ? item.label : undefined}
      >
        <Icon
          name={item.icon}
          size={14}
          strokeWidth={isActive ? 2.2 : 1.75}
          className="shrink-0"
        />
        {(!isCollapsed || mobile) && <span className="truncate">{item.label}</span>}
      </button>
    );
  };

  const renderGroupItem = (item, mobile = false) => {
    const active = isGroupActive(item);

    if (isCollapsed && !mobile) {
      return (
        <button
          key={item.key}
          onClick={() => {
            const firstChild = item.children?.[0];
            if (firstChild?.path) handleLeafNavigation(firstChild.path);
          }}
          className={`w-full flex items-center justify-center rounded-lg px-3 py-2 text-xs leading-snug transition-colors ${active
            ? 'text-primary font-medium bg-sidebar-active'
            : 'text-sidebar-muted hover:bg-muted hover:text-sidebar-foreground'
          }`}
          title={item.label}
        >
          <Icon name={item.icon} size={14} />
        </button>
      );
    }

    return (
      <div key={item.key} className="space-y-0.5">
        <div
          className="w-full flex items-center gap-2.5 rounded-lg px-3 pt-2 pb-1 text-[11px] font-medium uppercase tracking-wide text-sidebar-muted"
        >
          <Icon name={item.icon} size={14} className="text-sidebar-muted" />
          <span className="flex-1 truncate text-left">{item.label}</span>
        </div>

        <div className="ml-3 space-y-0.5 border-l border-sidebar-border pl-2">
          {item.children.map((child) => {
            const childActive = isPathActive(child.path);
            return (
              <button
                key={child.key}
                onClick={() => handleLeafNavigation(child.path)}
                className={`w-full rounded-lg px-3 py-1.5 text-left text-xs leading-snug transition-colors ${childActive
                  ? 'bg-sidebar-active text-primary font-medium'
                  : 'text-sidebar-muted hover:bg-muted hover:text-sidebar-foreground'
                }`}
              >
                {child.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderSectionContent = (mobile = false) => (
    <div className="space-y-3">
      {normalizedSections.map((section) => (
        <div key={section.key} className="space-y-0.5">
          {(!isCollapsed || mobile) && (
            <p className="px-2.5 text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-0.5">
              {section.label}
            </p>
          )}
          <div className="space-y-px">
            {section.items.map((item) => item.children ? renderGroupItem(item, mobile) : renderLeafItem(item, mobile))}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <div
        className={`lg:hidden fixed inset-0 bg-black/50 z-40 transition-opacity duration-300 ${isMobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
 }`}
        onClick={onMobileClose}
        aria-hidden="true"
      />

      <aside className={`lg:hidden fixed inset-y-0 left-0 z-50 w-72 bg-sidebar text-sidebar-foreground border-r border-sidebar-border transform transition-transform duration-300 ease-in-out overflow-hidden flex flex-col ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'
 }`}>
        <div className="flex items-center justify-between px-4 border-b border-sidebar-border/80 h-14 shrink-0">
          <BrandMark />
          <button type="button" onClick={onMobileClose} aria-label="Close menu" className="p-2 text-sidebar-muted hover:bg-muted hover:text-sidebar-foreground rounded-lg">
            <Icon name="X" size={20} />
          </button>
        </div>
        <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-4 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          {renderSectionContent(true)}
        </nav>
      </aside>

      <aside className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-50 lg:w-60 lg:h-screen lg:flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border/80 overflow-hidden">
        <div className={`flex items-center border-b border-sidebar-border/80 h-14 shrink-0 ${isCollapsed ? 'justify-center px-2' : 'px-4'}`}>
          {isCollapsed ? <BrandGlyph size={26} /> : <BrandMark />}
        </div>

        <nav
          ref={desktopNavRef}
          onScroll={handleScroll}
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain py-3 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] ${isCollapsed ? 'px-2' : 'px-3'}`}
        >
          {renderSectionContent(false)}
        </nav>

        <div className="shrink-0 border-t border-sidebar-border/80 p-2">
          <button
            type="button"
            onClick={toggleCollapsed}
            className={`flex items-center gap-2.5 w-full rounded-lg px-2.5 py-1.5 text-xs leading-snug font-normal text-slate-500 hover:bg-slate-100/80 hover:text-slate-900 dark:hover:bg-slate-800/60 dark:hover:text-slate-100 transition-colors ${isCollapsed ? 'justify-center' : ''}`}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <Icon name={isCollapsed ? 'PanelLeftOpen' : 'PanelLeftClose'} size={14} />
            {!isCollapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
