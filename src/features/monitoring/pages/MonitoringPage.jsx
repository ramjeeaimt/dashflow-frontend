import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Users, Activity, Clock, Home, RefreshCw, Loader2, Camera, Video, BarChart3,
  LayoutGrid, TrendingUp, Info,
} from 'lucide-react';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import timeTrackingService from '../../../services/time-tracking.service';
import useAuthStore from '../../../store/useAuthStore';
import WorkModeBadge, { policyFromEmployee } from '../../attendance/components/WorkModeBadge';
import { initials } from '../../tasks/taskConstants';

// Same list the Time Tracking page uses; the server checks again.
const PRIVILEGED = ['admin', 'super admin', 'owner', 'manager', 'cto', 'hr', 'ceo', 'cfo'];

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'activity', label: 'Activity', icon: BarChart3 },
  { id: 'benchmarks', label: 'Benchmarks', icon: TrendingUp },
  { id: 'screenshots', label: 'Screenshots', icon: Camera },
  { id: 'camera', label: 'Camera', icon: Video },
];

const fmtHours = (h) => `${(Number(h) || 0).toFixed(1)}h`;
const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : null);

const MonitoringDashboard = () => {
  const { user } = useAuthStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');

  const [team, setTeam] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const canSeeTeam = useMemo(
    () => (user?.roles || []).some((r) => PRIVILEGED.includes(String(r.name || r).toLowerCase())),
    [user],
  );

  const [deptFilter, setDeptFilter] = useState('');
  const [modeFilter, setModeFilter] = useState('');

  const load = useCallback(async () => {
    if (!user?.company?.id || !canSeeTeam) {
      setTeam([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const teamData = await timeTrackingService.getTeamSummary(user.company.id);
      setTeam(Array.isArray(teamData) ? teamData : []);
      setLastUpdated(new Date());
    } catch {
      setTeam([]);
    } finally {
      setLoading(false);
    }
  }, [user?.company?.id, canSeeTeam]);

  useEffect(() => { load(); }, [load]);

  // Roster comes from the backend already limited to active employees.
  const roster = useMemo(() => {
    return (team || []).map((t) => {
      const policy = policyFromEmployee({
        employeeType: t.employeeType,
        workFromHome: t.workFromHome,
      });
      return {
        id: t.employeeId,
        name: t.name || 'Unknown',
        department: t.department || '—',
        avatar: t.avatar || null,
        policy,
        isWfh: policy?.mode === 'permanent' || policy?.mode === 'hybrid',
        active: t.active || false,
        hoursToday: t.todayHours || 0,
        currentTask: t.currentTask || null,
        lastActivity: t.lastActivity || null,
      };
    });
  }, [team]);

  const rows = useMemo(() => {
    return roster
      .filter((r) => (!deptFilter || r.department === deptFilter))
      .filter((r) => (!modeFilter || (modeFilter === 'wfh' ? r.isWfh : !r.isWfh)))
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  }, [roster, deptFilter, modeFilter]);

  const stats = useMemo(() => ({
    total: roster.length,
    active: rows.filter((r) => r.active).length,
    hoursToday: Math.round(rows.reduce((s, r) => s + r.hoursToday, 0) * 10) / 10,
    wfh: roster.filter((r) => r.isWfh).length,
  }), [roster, rows]);

  const departments = useMemo(
    () => [...new Set(roster.map((r) => r.department).filter((d) => d && d !== '—'))],
    [roster],
  );

  const selectClass = 'h-8 px-2.5 bg-card border border-border rounded-md text-xs text-foreground focus:border-primary focus:ring-1 focus:ring-ring outline-none transition-colors';

  return (
    <div className="min-h-screen bg-background">
      <Header onToggleSidebar={() => setIsMobileSidebarOpen((v) => !v)} />
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />
      <main className={`pt-14 pb-6 transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'}`}>
        <div className="p-3 sm:p-4 md:p-5 max-w-[1500px] mx-auto space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <p className="text-xs text-muted-foreground">
              Live team status from attendance, work mode and time tracking.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {lastUpdated && (
                <span className="hidden sm:flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Clock size={12} /> Updated {fmtTime(lastUpdated)}
                </span>
              )}
              <button onClick={load} className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-primary-foreground bg-primary rounded-md hover:bg-primary/90 transition-colors">
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className={selectClass}>
              <option value="">All departments</option>
              {departments.map((d) => (<option key={d} value={d}>{d}</option>))}
            </select>
            <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)} className={selectClass}>
              <option value="">All work modes</option>
              <option value="wfh">Work from home</option>
              <option value="office">Office</option>
            </select>
          </div>

          {/* Stat tiles — all real */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3">
            <StatTile icon={<Users size={16} />} label="Total employees" value={stats.total} tone="primary" />
            <StatTile icon={<Activity size={16} />} label="Tracking now" value={stats.active} tone="success" />
            <StatTile icon={<Clock size={16} />} label="Hours tracked today" value={fmtHours(stats.hoursToday)} tone="warning" />
            <StatTile icon={<Home size={16} />} label="WFH employees" value={stats.wfh} tone="muted" />
          </div>

          {/* Tabs */}
          <div className="flex gap-0.5 border-b border-border overflow-x-auto">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button key={t.id} onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border-b-2 -mb-px whitespace-nowrap transition-colors ${
                    activeTab === t.id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
                  }`}>
                  <Icon size={13} /> {t.label}
                </button>
              );
            })}
          </div>

          {!canSeeTeam ? (
            <div className="py-12 text-center text-sm text-foreground">Only managers and HR can see the team board.</div>
          ) : loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 size={22} className="text-primary animate-spin" /></div>
          ) : activeTab === 'overview' ? (
            <OverviewTable rows={rows} />
          ) : activeTab === 'activity' ? (
            <ActivityView rows={rows} />
          ) : activeTab === 'benchmarks' ? (
            <BenchmarkView rows={rows} />
          ) : (
            <AgentRequired kind={activeTab} />
          )}
        </div>
      </main>
    </div>
  );
};

const TONES = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  muted: 'bg-muted text-muted-foreground',
};
const StatTile = ({ icon, label, value, tone }) => (
  <div className="bg-card border border-border rounded-lg px-3.5 py-3 flex items-center justify-between gap-2">
    <div className="min-w-0">
      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className="text-lg font-semibold text-foreground tracking-tight tabular-nums leading-tight mt-0.5">{value}</p>
    </div>
    <span className={`w-8 h-8 shrink-0 rounded-md flex items-center justify-center ${TONES[tone]}`}>{icon}</span>
  </div>
);

const OverviewTable = ({ rows }) => (
  <div className="bg-card border border-border rounded-lg overflow-hidden">
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px]">
        <thead>
          <tr className="border-b border-border bg-muted/30">
            {['Employee', 'Department', 'Work mode', 'Status', 'Tracked today', 'Last activity', 'Current task'].map((h) => (
              <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-2.5 whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                No active employees match these filters.
              </td>
            </tr>
          ) : rows.map((r) => (
            <tr key={r.id} className="hover:bg-muted/40 transition-colors">
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <div className="w-8 h-8 rounded-full bg-muted overflow-hidden flex items-center justify-center text-[10px] font-medium text-muted-foreground">
                      {r.avatar ? <img src={r.avatar} alt={r.name} className="w-full h-full object-cover" /> : initials(r.name)}
                    </div>
                    <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-card ${r.active ? 'bg-success' : 'bg-muted-foreground/40'}`} />
                  </div>
                  <span className="text-sm font-medium text-foreground truncate">{r.name}</span>
                </div>
              </td>
              <td className="px-4 py-2.5 text-xs text-muted-foreground">{r.department}</td>
              <td className="px-4 py-2.5">
                <WorkModeBadge policy={r.policy} hideOffice />
                {r.policy?.mode === 'office' && <span className="text-xs text-muted-foreground">Office</span>}
              </td>
              <td className="px-4 py-2.5">
                {r.active ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                    <span className="w-2 h-2 rounded-full bg-success" /> Tracking
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/40" /> Idle
                  </span>
                )}
              </td>
              <td className="px-4 py-2.5 text-sm font-medium text-foreground tabular-nums">{fmtHours(r.hoursToday)}</td>
              <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                {r.lastActivity ? fmtTime(r.lastActivity) : 'No activity'}
              </td>
              <td className="px-4 py-2.5 text-sm text-foreground max-w-[220px] truncate">{r.currentTask || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

const ActivityView = ({ rows }) => {
  const sorted = [...rows].sort((a, b) => b.hoursToday - a.hoursToday);
  const max = Math.max(0.1, ...sorted.map((r) => r.hoursToday));
  return (
    <div className="bg-card border border-border rounded-lg p-3.5">
      <h3 className="text-sm font-semibold text-foreground mb-3">Hours tracked today by employee</h3>
      {sorted.every((r) => r.hoursToday === 0) ? (
        <p className="text-sm text-muted-foreground">No time tracked yet today.</p>
      ) : (
        <div className="space-y-2">
          {sorted.map((r) => (
            <div key={r.id} className="flex items-center gap-2.5">
              <span className="w-28 shrink-0 text-xs text-foreground truncate">{r.name}</span>
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${r.active ? 'bg-success' : 'bg-primary'}`} style={{ width: `${(r.hoursToday / max) * 100}%` }} />
              </div>
              <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{fmtHours(r.hoursToday)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const BenchmarkView = ({ rows }) => {
  const ranked = [...rows].sort((a, b) => b.hoursToday - a.hoursToday);
  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="border-b border-border bg-muted/30">
            {['#', 'Employee', 'Department', 'Work mode', 'Status', 'Hours today'].map((h) => (
              <th key={h} className="text-left text-xs font-medium text-muted-foreground px-4 py-2.5">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {ranked.map((r, i) => (
            <tr key={r.id} className="hover:bg-muted/40 transition-colors">
              <td className="px-3 py-2 text-xs text-muted-foreground tabular-nums">{i + 1}</td>
              <td className="px-3 py-2 text-xs font-medium text-foreground">{r.name}</td>
              <td className="px-3 py-2 text-xs text-muted-foreground">{r.department}</td>
              <td className="px-3 py-2 text-xs text-muted-foreground">{r.policy?.label || 'Office'}</td>
              <td className="px-3 py-2 text-xs">
                {r.active ? <span className="text-success">Tracking</span> : <span className="text-muted-foreground">Idle</span>}
              </td>
              <td className="px-3 py-2 text-xs font-medium text-foreground tabular-nums">{fmtHours(r.hoursToday)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/**
 * Screenshot and webcam capture require a desktop agent running on each
 * employee's machine — there's no honest way to synthesise that from server
 * data, so we say so plainly instead of showing fabricated feeds.
 */
const AgentRequired = ({ kind }) => (
  <div className="bg-card border border-border rounded-lg p-6 flex flex-col items-center text-center">
    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-4 text-muted-foreground">
      {kind === 'camera' ? <Video size={22} /> : <Camera size={22} />}
    </div>
    <h3 className="text-base font-medium text-foreground mb-1">
      {kind === 'camera' ? 'Camera monitoring' : 'Screenshot capture'} needs a desktop agent
    </h3>
    <p className="text-sm text-muted-foreground max-w-md mb-4">
      {kind === 'camera'
        ? 'Live webcam feeds can only come from a monitoring agent installed on each employee device, with their consent.'
        : 'Periodic screenshots require a monitoring agent installed on each employee device. The server has no such data to show.'}
    </p>
    <div className="inline-flex items-start gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg px-3 py-2 max-w-md text-left">
      <Info size={14} className="mt-0.5 shrink-0" />
      <span>
        The Overview, Activity and Benchmarks tabs are fully live — they run on real attendance,
        work-mode and time-tracking data. This tab is intentionally left inert rather than showing fake feeds.
      </span>
    </div>
  </div>
);

export default MonitoringDashboard;
