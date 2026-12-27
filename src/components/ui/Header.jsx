import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../AppIcon';
import UserProfileDropdown from './UserProfileDropdown';
import NotificationCenter from './NotificationCenter';
import useAuthStore from '../../store/useAuthStore';
import useThemeStore from '../../store/useThemeStore';
import useAssistantStore from '../../store/useAssistantStore';
import CompanySwitcher from './CompanySwitcher';
import SubscriptionChip from '../../features/subscription/SubscriptionChip';
import ImpersonationBar from '../../features/subscription/ImpersonationBar';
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
  { label: 'Exits', path: '/offboarding', keywords: 'offboarding resignation termination notice period exit relieving settlement', admin: true },
  { label: 'Resignation', path: '/employee/resignation', keywords: 'resign quit leave company notice period exit' },
  { label: 'Documents', path: '/documents', keywords: 'experience letter relieving offer certificate lor recommendation policy proposal agreement template design send', admin: true },
  { label: 'My documents', path: '/employee/documents', keywords: 'privacy policy policies letters certificates acknowledge' },
  { label: 'Payroll', path: '/payroll', keywords: 'salary payslip finance', admin: true },
  { label: 'Finance', path: '/finance', keywords: 'expenses invoices money', admin: true },
  { label: 'Projects', path: '/projects', keywords: 'work clients delivery' },
  { label: 'Tasks', path: '/task-management', keywords: 'todo assignments board kanban' },
  { label: 'Time tracking', path: '/time-tracking', keywords: 'timesheet hours timer' },
  { label: 'Careers jobs', path: '/difmo-jobs', keywords: 'jobs careers website postings', admin: true },
  { label: 'Hiring', path: '/hr/hiring', keywords: 'recruitment candidates interviews offers jobs openings', admin: true },
  { label: 'Approvals', path: '/hr/approvals', keywords: 'approve pending requests inbox team leave regularization comp-off overtime claims loans' },
  { label: 'Onboarding', path: '/hr/onboarding', keywords: 'joiners new hire checklist induction', admin: true },
  { label: 'Leave policy', path: '/hr/leave-policy', keywords: 'leave types balances accrual carry forward encashment', admin: true },
  { label: 'Shifts & roster', path: '/hr/shifts', keywords: 'shift roster schedule timings night', admin: true },
  { label: 'Performance', path: '/hr/performance', keywords: 'appraisal review cycle ratings goals kra', admin: true },
  { label: 'Assets', path: '/hr/assets', keywords: 'laptop equipment inventory id card', admin: true },
  { label: 'Engagement', path: '/hr/engagement', keywords: 'announcements training surveys enps helpdesk tickets', admin: true },
  { label: 'HR reports', path: '/hr/reports', keywords: 'headcount attrition analytics turnover', admin: true },
  { label: 'Payroll compliance', path: '/hr/payroll-compliance', keywords: 'pf esi professional tax tds bank file declarations loans claims statutory', admin: true },
  { label: 'Org chart', path: '/org-chart', keywords: 'hierarchy reporting manager team structure' },
  { label: 'My requests', path: '/my/requests', keywords: 'regularization comp-off overtime expense claim reimbursement loan advance' },
  { label: 'My HR profile', path: '/my/hr', keywords: 'bank pan aadhaar tax declaration salary structure assets shift onboarding' },
  { label: 'My performance', path: '/my/performance', keywords: 'goals self review appraisal interviews feedback' },
  { label: 'Engage', path: '/engage', keywords: 'announcements news training surveys ask hr helpdesk' },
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
  ['/employee/resignation', 'Resignation'],
  ['/employee/documents', 'My documents'],
  ['/documents', 'Documents'],
  ['/offboarding', 'Exits'],
  ['/holiday-calendar', 'Holiday Calendar'],
  ['/holidays', 'Holiday Calendar'],
  ['/add-new-employee', 'New employee'],
  ['/company-registration', 'Company setup'],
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
  ['/difmo-jobs', 'Jobs'],
  ['/hr/approvals', 'Approvals'],
  ['/hr/people/', 'HR record'],
  ['/hr/onboarding', 'Onboarding'],
  ['/hr/leave-policy', 'Leave policy'],
  ['/hr/shifts', 'Shifts & roster'],
  ['/hr/performance', 'Performance'],
  ['/hr/hiring', 'Hiring'],
  ['/hr/assets', 'Assets'],
  ['/hr/engagement', 'Engagement'],
  ['/hr/reports', 'HR reports'],
  ['/hr/payroll-compliance', 'Payroll compliance'],
  ['/org-chart', 'Org chart'],
  ['/my/requests', 'My requests'],
  ['/my/hr', 'My HR profile'],
  ['/my/performance', 'My performance'],
  ['/engage', 'Engage'],
  ['/global-users', 'All admins'],
  ['/system/companies', 'Companies'],
  ['/finance', 'Finance'],
  ['/payroll', 'Payroll'],
  ['/projects', 'Projects'],
  ['/dashboard', 'Home'],
  ['/profile', 'Profile'],
].sort((a, b) => b[0].length - a[0].length); // longest prefix wins

// Match a route exactly or as a path-segment prefix ("/projects" must not
// match "/projects-archive").
const matchesPrefix = (path, prefix) =>
  path === prefix ||
  (prefix.endsWith('/') ? path.startsWith(prefix) : path.startsWith(`${prefix}/`));

const isTypingTarget = (el) =>
  !!el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);

const Header = ({ onToggleSidebar }) => {
  const { user } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdmin = isAdminUser(user);

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const searchRef = useRef(null);
  const inputRef = useRef(null);

  const pageTitle = useMemo(() => {
    const path = location.pathname;
    if (/^\/payroll\/[^/]+\/attendance\/?$/.test(path)) return 'Attendance';
    const hit = PAGE_TITLES.find(([prefix]) => matchesPrefix(path, prefix));
    return hit ? hit[1] : 'Workspace';
  }, [location.pathname]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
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
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !isTypingTarget(document.activeElement)) {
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

  // Reset highlighted result whenever the result list changes
  useEffect(() => setActiveIndex(0), [results]);

  const go = (path) => {
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
    navigate(path);
  };

  const onSearchKeyDown = (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!results.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (i + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(results[activeIndex]?.path ?? results[0].path);
    }
  };

  const showDropdown = open && query.trim().length > 0;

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
              onKeyDown={onSearchKeyDown}
              placeholder="Search pages…"
              aria-label="Search pages"
              role="combobox"
              aria-expanded={showDropdown}
              aria-controls="header-search-results"
              aria-autocomplete="list"
              className="w-full h-8 pl-8 pr-9 bg-background border border-border focus:border-primary/40 focus:bg-card focus:ring-1 focus:ring-primary/15 rounded-md text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors"
            />
            <kbd aria-hidden="true" className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground border border-border rounded px-1 py-0.5 bg-card">
              /
            </kbd>
          </div>

          {showDropdown && (
            <div
              id="header-search-results"
              role="listbox"
              className="absolute top-9 left-0 right-0 bg-popover border border-border rounded-md shadow-md overflow-hidden z-50 py-1"
            >
              {results.length === 0 ? (
                <p className="px-2.5 py-2 text-xs text-muted-foreground">No pages match “{query.trim()}”</p>
              ) : (
                results.map((r, i) => (
                  <button
                    key={r.path}
                    type="button"
                    role="option"
                    aria-selected={i === activeIndex}
                    onMouseEnter={() => setActiveIndex(i)}
                    onClick={() => go(r.path)}
                    className={`w-full flex items-center gap-2 px-2.5 py-2 text-xs text-foreground text-left transition-colors ${
                      i === activeIndex ? 'bg-muted' : 'hover:bg-muted'
                    }`}
                  >
                    <Icon name="CornerDownRight" size={12} className="text-muted-foreground" />
                    {r.label}
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          {isAdmin && <CompanySwitcher />}
          <button
            type="button"
            onClick={() => useAssistantStore.getState().toggle()}
            aria-label="Ask Dashflow AI"
            title="Ask Dashflow AI"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-primary bg-primary/10 hover:bg-primary/15 transition-colors"
          >
            <Icon name="Sparkles" size={14} />
            <span className="hidden sm:inline">Ask AI</span>
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} size={17} />
          </button>
          <ImpersonationBar />
          <SubscriptionChip />
          <NotificationCenter />
          <div className="h-5 w-px bg-border hidden sm:block mx-0.5" />
          <UserProfileDropdown />
        </div>
      </div>
    </header>
  );
};

export default Header;
