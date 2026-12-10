import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';
import useAuthStore from '../../../store/useAuthStore';
import offboardingService, { apiErrorMessage } from '../../../services/offboarding.service';
import StartExitModal from '../components/StartExitModal';
import ExitDetailsDrawer from '../components/ExitDetailsDrawer';
import {
  EXIT_STATUS,
  STATUS_TABS,
  checklistProgress,
  countdownLabel,
  daysUntil,
  employeeName,
  formatDate,
  initials,
  typeLabel,
} from '../constants';

const StatCard = ({ icon, label, value, tone, onClick, active }) => (
  <button
    type="button"
    onClick={onClick}
    className={`text-left bg-card border rounded-lg px-4 py-3 flex items-center gap-3 transition-colors hover:border-primary/40 ${active ? 'border-primary/50 ring-1 ring-primary/20' : 'border-border'}`}
  >
    <span className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${tone}`}>
      <Icon name={icon} size={18} />
    </span>
    <span className="min-w-0">
      <span className="block text-xl font-semibold text-foreground leading-tight">{value ?? '–'}</span>
      <span className="block text-xs text-muted-foreground truncate">{label}</span>
    </span>
  </button>
);

const OffboardingPage = () => {
  const { user } = useAuthStore();
  const companyId = user?.company?.id || user?.companyId;
  const [searchParams, setSearchParams] = useSearchParams();

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [tab, setTab] = useState('open');
  const [search, setSearch] = useState('');
  const [exits, setExits] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openExitIds, setOpenExitIds] = useState([]); // employees who already have an open exit
  const [startOpen, setStartOpen] = useState(false);
  const [startEmployeeId, setStartEmployeeId] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  // Deep links: /offboarding?employeeId=… opens "Start exit", ?exit=… opens a record
  useEffect(() => {
    const employeeId = searchParams.get('employeeId');
    const exitId = searchParams.get('exit');
    if (employeeId) {
      setStartEmployeeId(employeeId);
      setStartOpen(true);
    }
    if (exitId) setSelectedId(exitId);
    if (employeeId || exitId) setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statuses = STATUS_TABS.find((t) => t.key === tab)?.statuses;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, s, open] = await Promise.all([
        offboardingService.getAll({ status: statuses }),
        offboardingService.getStats(),
        offboardingService.getAll({ status: 'requested,notice_period' }),
      ]);
      setExits(list);
      setStats(s);
      setOpenExitIds(open.map((e) => e.employeeId));
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not load exits'));
    } finally {
      setLoading(false);
    }
  }, [statuses]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return exits;
    return exits.filter((e) =>
      [employeeName(e.employee), e.employee?.employeeCode, e.employee?.user?.email, e.employee?.department?.name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [exits, search]);

  const openStart = () => {
    setStartEmployeeId('');
    setStartOpen(true);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header onToggleSidebar={() => setIsMobileSidebarOpen(true)} />
      <Sidebar isMobileOpen={isMobileSidebarOpen} onMobileClose={() => setIsMobileSidebarOpen(false)} />

      <main className="transition-all duration-300 lg:ml-60 pt-14 pb-8">
        <div className="p-3 sm:p-4 md:p-5 max-w-[1400px] mx-auto space-y-4">
          {/* Title */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">Exits</h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                Resignations, notice periods, handover and final settlement in one place.
              </p>
            </div>
            <button
              type="button"
              onClick={openStart}
              className="h-9 px-4 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center gap-2 self-start sm:self-auto"
            >
              <Icon name="UserMinus" size={16} />
              Start exit
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon="Inbox" label="Awaiting review" value={stats?.requested} tone="bg-amber-500/10 text-amber-600 dark:text-amber-400" active={tab === 'requested'} onClick={() => setTab('requested')} />
            <StatCard icon="Hourglass" label="Serving notice" value={stats?.noticePeriod} tone="bg-primary/10 text-primary" active={tab === 'notice_period'} onClick={() => setTab('notice_period')} />
            <StatCard
              icon="CalendarClock"
              label={stats?.overdue ? `Leaving this week · ${stats.overdue} overdue` : 'Leaving this week'}
              value={stats?.leavingThisWeek}
              tone={stats?.overdue ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'bg-sky-500/10 text-sky-600 dark:text-sky-400'}
              onClick={() => setTab('notice_period')}
            />
            <StatCard icon="DoorOpen" label="Exited this month" value={stats?.completedThisMonth} tone="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" active={tab === 'completed'} onClick={() => setTab('completed')} />
          </div>

          {/* Table card */}
          <div className="bg-card border border-border rounded-lg overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 py-3 border-b border-border">
              <div className="flex gap-1 overflow-x-auto -mx-1 px-1" role="tablist">
                {STATUS_TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.key}
                    onClick={() => setTab(t.key)}
                    className={`h-8 px-3 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                      tab === t.key ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="relative md:w-64">
                <Icon name="Search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, code, team…"
                  aria-label="Search exits"
                  className="w-full h-8 pl-8 pr-3 rounded-md border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            {loading ? (
              <div className="divide-y divide-border">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-9 h-9 rounded-full bg-muted animate-pulse" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 w-40 bg-muted rounded animate-pulse" />
                      <div className="h-2.5 w-24 bg-muted rounded animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-14 px-4">
                <span className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                  <Icon name="DoorOpen" size={22} className="text-muted-foreground" />
                </span>
                <p className="text-sm font-medium text-foreground">{search ? 'No exits match your search' : 'Nothing here'}</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                  {search
                    ? 'Try another name or employee code.'
                    : 'When someone resigns or you start an exit, it shows up here with its notice period and checklist.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide text-muted-foreground bg-muted/40">
                      <th className="px-4 py-2 font-medium">Employee</th>
                      <th className="px-4 py-2 font-medium">Type</th>
                      <th className="px-4 py-2 font-medium">Status</th>
                      <th className="px-4 py-2 font-medium">Last working day</th>
                      <th className="px-4 py-2 font-medium">Checklist</th>
                      <th className="px-4 py-2" aria-label="Open" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map((e) => {
                      const st = EXIT_STATUS[e.status] || EXIT_STATUS.withdrawn;
                      const prog = checklistProgress(e.checklist);
                      const left = daysUntil(e.lastWorkingDay);
                      const urgent = e.status === 'notice_period' && left != null && left <= 7;
                      return (
                        <tr
                          key={e.id}
                          tabIndex={0}
                          onClick={() => setSelectedId(e.id)}
                          onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), setSelectedId(e.id))}
                          className="hover:bg-muted/40 cursor-pointer focus:outline-none focus-visible:bg-muted/60"
                        >
                          <td className="px-4 py-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-8 h-8 rounded-full bg-primary/10 text-primary text-xs font-semibold flex items-center justify-center shrink-0">
                                {initials(e.employee)}
                              </span>
                              <span className="min-w-0">
                                <span className="block font-medium text-foreground truncate">{employeeName(e.employee)}</span>
                                <span className="block text-[11px] text-muted-foreground truncate">
                                  {[e.employee?.employeeCode, e.employee?.department?.name].filter(Boolean).join(' · ') || '—'}
                                </span>
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">{typeLabel(e.type)}</td>
                          <td className="px-4 py-2.5">
                            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border whitespace-nowrap ${st.tone}`}>{st.label}</span>
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <span className="text-foreground">{formatDate(e.lastWorkingDay)}</span>
                            {e.status === 'notice_period' && (
                              <span className={`block text-[11px] ${urgent ? (left < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400') : 'text-muted-foreground'}`}>
                                {countdownLabel(e.lastWorkingDay)}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5">
                            {['notice_period', 'completed'].includes(e.status) ? (
                              <div className="flex items-center gap-2 min-w-[110px]">
                                <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                                  <div className={`h-full ${prog.pct === 100 ? 'bg-emerald-500' : 'bg-primary'}`} style={{ width: `${prog.pct}%` }} />
                                </div>
                                <span className="text-[11px] text-muted-foreground tabular-nums">{prog.done}/{prog.total}</span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <Icon name="ChevronRight" size={16} className="text-muted-foreground inline" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      <StartExitModal
        isOpen={startOpen}
        onClose={() => setStartOpen(false)}
        onCreated={load}
        companyId={companyId}
        defaultEmployeeId={startEmployeeId}
        excludeEmployeeIds={openExitIds}
      />
      <ExitDetailsDrawer exitId={selectedId} onClose={() => setSelectedId(null)} onChanged={load} />
    </div>
  );
};

export default OffboardingPage;
