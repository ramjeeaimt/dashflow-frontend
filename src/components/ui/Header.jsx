import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../AppIcon';
import UserProfileDropdown from './UserProfileDropdown';
import NotificationCenter from './NotificationCenter';
import useAuthStore from '../../store/useAuthStore';
import CompanySwitcher from './CompanySwitcher';
import { isAdminUser } from '../../config/roles';

// Quick-nav destinations searched from the header. Admin-only routes are
// filtered by role before matching.
const NAV_TARGETS = [
  { label: 'Home', path: '/dashboard', keywords: 'home overview dashboard' },
  { label: 'People', path: '/employee-management', keywords: 'employees staff team directory', admin: true },
  { label: 'Attendance', path: '/attendance-management', keywords: 'checkin checkout presence' },
  { label: 'Holiday calendar', path: '/holiday-calendar', keywords: 'holiday calendar festival vacation days off public holidays' },
  { label: 'Leave requests', path: '/employee-leave', keywords: 'vacation time off approvals', admin: true },
  { label: 'My leave', path: '/employee/leaves', keywords: 'vacation time off request' },
  { label: 'Payroll', path: '/payroll', keywords: 'salary payslip finance', admin: true },
  { label: 'Finance', path: '/finance', keywords: 'expenses invoices money', admin: true },
  { label: 'Projects', path: '/projects', keywords: 'work clients delivery' },
  { label: 'Tasks', path: '/task-management', keywords: 'todo assignments board kanban' },
  { label: 'Time tracking', path: '/time-tracking', keywords: 'timesheet hours timer' },
  { label: 'Hiring', path: '/difmo-jobs', keywords: 'jobs careers recruitment', admin: true },
  { label: 'Inbox', path: '/notifications', keywords: 'alerts messages notifications' },
  { label: 'Company', path: '/company-profile', keywords: 'settings profile organization', admin: true },
  { label: 'Permissions', path: '/settings/user-permissions', keywords: 'roles permissions access settings', admin: true },
  { label: 'Roles', path: '/settings/roles', keywords: 'roles access settings', admin: true },
  { label: 'Clients', path: '/client-management', keywords: 'customers accounts', admin: true },
  { label: 'Profile', path: '/profile', keywords: 'account me password' },
];

const PAGE_TITLES = [
  ['/employee-dashboard', 'Home'],
  ['/employee-management', 'People'],
  ['/employees/', 'Employee'],
  ['/employee-leave', 'Leave requests'],
  ['/employee/leaves', 'My leave'],
  ['/holiday-calendar', 'Holiday Calendar'],
  ['/employee/payroll', 'My payroll'],
  ['/employee-attendance', 'My attendance'],
  ['/employee-check-in-check-out', 'Check in'],
  ['/attendance-analytics', 'Attendance analytics'],
  ['/attendance-management', 'Attendance'],
  ['/add-project', 'New project'],
  ['/edit-project', 'Edit project'],
  ['/project-details', 'Project'],
  ['/my-companies', 'Workspaces'],
  ['/task-management', 'Tasks'],
  ['/time-tracking', 'Time'],
  ['/monitoring-dashboard', 'Monitoring'],
  ['/notifications/templates', 'Email templates'],
  ['/notifications', 'Inbox'],
  ['/company-profile', 'Company'],
  ['/subscription', 'Subscription'],
  ['/settings/user-permissions', 'Permissions'],
  ['/settings/roles', 'Roles'],
  ['/client-management', 'Clients'],
  ['/client-details', 'Client'],
  ['/difmo-jobs', 'Hiring'],
  ['/global-users', 'All users'],
  ['/system/companies', 'Companies'],
  ['/finance', 'Finance'],
  ['/payroll', 'Payroll'],
  ['/projects', 'Projects'],
  ['/dashboard', 'Home'],
  ['/profile', 'Profile'],
];

const Header = ({ onToggleSidebar }) => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = isAdminUser(user);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const searchRef = useRef(null);
  const inputRef = useRef(null);

  const pageTitle = useMemo(() => {
    const path = location.pathname;
    if (/^\/payroll\/[^/]+\/attendance\/?$/.test(path)) return 'Attendance';
    const hit = [...PAGE_TITLES]
      .sort((a, b) => b[0].length - a[0].length)
      .find(([prefix]) => path === prefix || path.startsWith(prefix));
    return hit ? hit[1] : 'Workspace';
  }, [location.pathname]);

  const results = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return NAV_TARGETS.filter(
      (t) =>
        (!t.admin || isAdmin) &&
        (t.label.toLowerCase().includes(q) || t.keywords.includes(q)),
    ).slice(0, 6);
  }, [query, isAdmin]);

  // Close on outside click; focus search with "/"
  useEffect(() => {
    const onClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const go = (path) => {
    setQuery('');
    setOpen(false);
    navigate(path);
  };

  return (
    <header className="fixed top-0 left-0 lg:left-60 right-0 bg-card border-b border-border z-40 h-14">
      <div className="flex items-center justify-between gap-2 h-full px-3 sm:px-4 lg:px-5">

        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-1.5 -ml-0.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-colors"
            aria-label="Open menu"
          >
            <Icon name="Menu" size={20} />
          </button>
          {location.pathname.startsWith('/client-details') ? (
            <button
              type="button"
              onClick={() => navigate('/client-management')}
              className="inline-flex items-center gap-1.5 min-w-0 text-sm font-semibold tracking-tight text-foreground hover:text-primary transition-colors"
            >
              <Icon name="ArrowLeft" size={16} />
              <span className="truncate">Clients</span>
            </button>
          ) : (
            <h2 className="font-display text-sm font-semibold tracking-tight text-foreground truncate">
              {pageTitle}
            </h2>
          )}
        </div>

        <div ref={searchRef} className="relative hidden md:block w-full max-w-sm">
          <div className="relative">
            <Icon
              name="Search"
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
            />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => query && setOpen(true)}
              placeholder="Search…"
              className="w-full h-8 pl-8 pr-9 bg-background border border-border focus:border-primary/40 focus:bg-card focus:ring-1 focus:ring-primary/15 rounded-md text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors"
            />
            <kbd className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground border border-border rounded px-1 py-0.5 bg-card">
              /
            </kbd>
          </div>

          {open && results.length > 0 && (
            <div className="absolute top-9 left-0 right-0 bg-popover border border-border rounded-md shadow-sm overflow-hidden z-50">
              {results.map((r) => (
                <button
                  key={r.path}
                  onClick={() => go(r.path)}
                  className="w-full flex items-center gap-2 px-2.5 py-2 text-xs text-foreground hover:bg-muted text-left transition-colors"
                >
                  <Icon name="CornerDownRight" size={12} className="text-muted-foreground" />
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          {isAdmin && <CompanySwitcher />}
          <NotificationCenter />
          <div className="h-5 w-px bg-border hidden sm:block mx-0.5" />
          <UserProfileDropdown />
        </div>
      </div>
    </header>
  );
};

export default Header;
