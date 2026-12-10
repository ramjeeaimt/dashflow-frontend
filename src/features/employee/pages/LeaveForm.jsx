import Header from 'components/ui/Header';
import Sidebar from 'components/ui/Sidebar';
import React, { useState, useEffect } from 'react';
import { useLeaveStore } from 'store/useLeaveStore';
import { Search, Filter, Clock, CheckCircle, List, Plus, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import hr from 'services/hr.service';

const LeaveDashboard = ({ employeeId: propEmployeeId }) => {
  const { isLoading, submitLeave, error: storeError, leaves, fetchEmployeeLeaves } = useLeaveStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [isSuccess, setIsSuccess] = useState(false);

  const user = JSON.parse(localStorage.getItem("user"));
  const activeId = propEmployeeId || user?.id || "";

  const EMPTY_FORM = { startDate: '', endDate: '', leaveTypeId: '', halfDay: false, reason: '' };
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [balances, setBalances] = useState([]);
  const loadBalances = React.useCallback(() => {
    hr.leave.myBalances().then((rows) => {
      setBalances(rows);
      setFormData((f) => (f.leaveTypeId || !rows.length ? f : { ...f, leaveTypeId: (rows.find((b) => b.code === 'CL') || rows[0]).leaveTypeId }));
    }).catch(() => setBalances([]));
  }, []);
  useEffect(() => { loadBalances(); }, [loadBalances]);
  const selectedBalance = balances.find((b) => b.leaveTypeId === formData.leaveTypeId);
  const singleDay = formData.startDate && formData.startDate === formData.endDate;

  // Calculate actual working days excluding company holidays & weekends
  const dateCalculation = React.useMemo(() => {
    if (!formData.startDate || !formData.endDate) return null;
    const start = new Date(formData.startDate + 'T00:00:00');
    const end = new Date(formData.endDate + 'T00:00:00');
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return null;

    const companyHolidays = Array.isArray(user?.company?.holidays) ? user.company.holidays : [];
    let calendarDays = 0;
    let workingDays = 0;
    const holidayHits = [];
    let weekendDays = 0;

    const cur = new Date(start);
    while (cur <= end) {
      calendarDays++;
      const isoStr = cur.toISOString().split('T')[0];
      const dayOfWeek = cur.getDay(); // 0 = Sun, 6 = Sat

      const holiday = companyHolidays.find((h) => h.date === isoStr);
      if (holiday) {
        holidayHits.push(holiday);
      } else if (dayOfWeek === 0 || dayOfWeek === 6) {
        weekendDays++;
      } else {
        workingDays++;
      }
      cur.setDate(cur.getDate() + 1);
    }

    return { calendarDays, workingDays, holidayHits, weekendDays };
  }, [formData.startDate, formData.endDate, user?.company?.holidays]);

  useEffect(() => {
    if (activeId) fetchEmployeeLeaves(activeId);
  }, [activeId]);

  // --- Search & Filter Logic ---
  const filteredLeaves = leaves?.filter(leave => {
    const matchesSearch = leave.reason?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      leave.type?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === "ALL" || (leave.status || 'PENDING').toUpperCase() === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { leaveTypeId, halfDay, ...rest } = formData;
    const payload = { ...rest, employeeId: activeId, status: 'PENDING', halfDay: Boolean(halfDay && singleDay) };
    if (selectedBalance) { payload.leaveTypeId = leaveTypeId; payload.type = selectedBalance.name; } else payload.type = 'casual';
    const result = await submitLeave(payload);
    if (result.success) {
      setIsSuccess(true);
      setFormData({ ...EMPTY_FORM, leaveTypeId });
      fetchEmployeeLeaves(activeId);
      loadBalances();
      alert("Leave application submitted successfully!");
    } else {
      alert(`Failed to submit leave application: ${result.error || "Please try again."}`);
    }
  };

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;

  return (
    <div className="min-h-screen bg-background">
      <Sidebar 
        isCollapsed={sidebarCollapsed} 
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />

      <div className={`transition-all duration-300 ${
 sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'
 } min-h-screen flex flex-col pt-16 pb-8`}>
        <Header onToggleSidebar={() => setIsMobileSidebarOpen(true)} />

        <main className="flex-1 px-4 sm:px-6 md:px-8 w-full">

          {/* 1. Header & Stats Component */}
          <div className="flex flex-col gap-8 mb-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <p className="text-sm text-muted-foreground font-medium">Manage and track your leave applications</p>
              <div className="flex gap-2 text-xs">
                <Link to="/my/requests?tab=compoff" className="px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted font-medium">Claim comp-off</Link>
                <Link to="/my/requests?tab=regularization" className="px-3 py-1.5 rounded-md border border-border bg-card hover:bg-muted font-medium">Fix attendance</Link>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Total" value={leaves?.length} icon={<List size={16} />} />
              <StatCard label="Approved" value={leaves?.filter(l => l.status === 'APPROVED').length} icon={<CheckCircle size={16} />} color="text-emerald-600" />
              <StatCard label="Pending" value={leaves?.filter(l => l.status === 'PENDING').length} icon={<Clock size={16} />} color="text-amber-500" />
              <StatCard label="Rejected" value={leaves?.filter(l => l.status === 'REJECTED').length} icon={<X size={16} />} color="text-rose-500" />
            </div>

            {balances.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wide mb-2">Leave balance {new Date().getFullYear()}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {balances.map((b) => (
                    <div key={b.leaveTypeId} className="bg-card border border-border rounded-xl p-3" style={{ borderTopColor: b.color, borderTopWidth: 3 }}>
                      <p className="text-xs text-muted-foreground truncate">{b.name}</p>
                      <p className="text-xl font-bold text-foreground mt-0.5">{b.allowNegative && b.available <= 0 ? '—' : b.available}<span className="text-xs font-normal text-muted-foreground ml-1">{b.allowNegative && b.available <= 0 ? 'unpaid' : 'left'}</span></p>
                      <p className="text-[11px] text-muted-foreground">{b.used} used{b.pending ? ` · ${b.pending} pending` : ''}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">

            {/* 2. Left: Application Form (Flat Design) */}
            <div className="lg:col-span-5 border border-border bg-card rounded-xl p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground/70 mb-6 flex items-center gap-2">
                <Plus size={14} /> Request Leave
              </h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase">Category</label>
                  <select name="leaveTypeId" required={balances.length > 0} value={formData.leaveTypeId} onChange={(e) => setFormData({ ...formData, leaveTypeId: e.target.value })} className="w-full h-10 px-3 bg-muted/60 border border-border rounded-lg text-sm outline-none focus:border-primary">
                    {!balances.length && <option value="">Casual Leave</option>}
                    {balances.map((b) => (
                      <option key={b.leaveTypeId} value={b.leaveTypeId}>{b.name}{b.allowNegative ? '' : ` (${b.available} left)`}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-muted-foreground uppercase">From</label>
                    <input type="date" required min={todayStr} value={formData.startDate} onChange={(e) => setFormData({ ...formData, startDate: e.target.value })} className="w-full h-10 px-3 bg-muted/60 border border-border rounded-lg text-sm outline-none focus:border-slate-900" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-muted-foreground uppercase">To</label>
                    <input type="date" required min={formData.startDate || todayStr} value={formData.endDate} onChange={(e) => setFormData({ ...formData, endDate: e.target.value })} className="w-full h-10 px-3 bg-muted/60 border border-border rounded-lg text-sm outline-none focus:border-slate-900" />
                  </div>
                </div>

                {singleDay && (
                  <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                    <input type="checkbox" checked={formData.halfDay} onChange={(e) => setFormData({ ...formData, halfDay: e.target.checked })} className="h-4 w-4 accent-[var(--color-primary)]" />
                    Half day
                  </label>
                )}

                {/* Holiday & Working Days Calculation Preview */}
                {dateCalculation && (
                  <div className="p-3 rounded-lg bg-muted/50 border border-border/80 text-xs space-y-1.5 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-muted-foreground">Duration:</span>
                      <span className="text-foreground">
                        {formData.halfDay && singleDay ? 'Half a day' : `${dateCalculation.workingDays} working ${dateCalculation.workingDays === 1 ? 'day' : 'days'}`}
                        <span className="text-muted-foreground font-normal ml-1">
                          ({dateCalculation.calendarDays} calendar {dateCalculation.calendarDays === 1 ? 'day' : 'days'})
                        </span>
                      </span>
                    </div>

                    {dateCalculation.holidayHits.length > 0 && (
                      <div className="pt-1 border-t border-border/50 text-[11px] text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                        <span>✨ Includes {dateCalculation.holidayHits.length} company holiday:</span>
                        <span className="font-semibold">{dateCalculation.holidayHits.map(h => h.name).join(', ')}</span>
                      </div>
                    )}

                    {selectedBalance && !selectedBalance.allowNegative && (formData.halfDay && singleDay ? 0.5 : dateCalculation.workingDays) > selectedBalance.available && (
                      <p className="text-[11px] font-semibold text-rose-600">Only {selectedBalance.available} day(s) of {selectedBalance.name} left. Choose Loss of Pay or shorten the leave.</p>
                    )}

                    {dateCalculation.weekendDays > 0 && (
                      <p className="text-[11px] text-muted-foreground">
                        Excludes {dateCalculation.weekendDays} weekend {dateCalculation.weekendDays === 1 ? 'day' : 'days'}.
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-muted-foreground uppercase">Note</label>
                  <textarea required value={formData.reason} onChange={(e) => setFormData({ ...formData, reason: e.target.value })} className="w-full h-24 p-3 bg-muted/60 border border-border rounded-lg text-sm outline-none resize-none focus:border-slate-900" placeholder="Type your reason..."></textarea>
                </div>
                <button type="submit" disabled={isLoading} className="w-full h-11 bg-sidebar text-white rounded-lg text-xs font-bold uppercase tracking-wide hover:bg-black transition-all">
                  {isLoading ? 'Sending...' : 'Submit Application'}
                </button>
              </form>
            </div>

            {/* 3. Right: List with Search & Filter */}
            <div className="lg:col-span-7">
              {/* Search & Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/70" size={14} />
                  <input
                    type="text"
                    placeholder="Search by reason or type..."
                    className="w-full h-10 pl-9 pr-4 bg-card border border-border rounded-lg text-xs outline-none focus:border-slate-400"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2 bg-card border border-border rounded-lg px-2">
                  <Filter size={14} className="text-muted-foreground/70 ml-1" />
                  <select
                    className="h-9 text-xs font-bold text-muted-foreground outline-none bg-transparent pr-2"
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                  >
                    <option value="ALL">All Status</option>
                    <option value="PENDING">Pending</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                </div>
              </div>

              {/* Leave Cards */}
              <div className="space-y-3">
                {filteredLeaves?.length > 0 ? (
                  filteredLeaves.map((leave, idx) => (
                    <div key={idx} className="bg-card border border-border p-4 rounded-lg flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-border transition-all group">
                      <div className="flex items-start gap-4">
                        <div className={`mt-1 w-2 h-2 rounded-full ${getStatusColor(leave.status)}`} />
                        <div className="flex-1">
                          <h4 className="text-sm font-bold text-foreground capitalize">{/leave/i.test(leave.type || '') ? leave.type : `${leave.type} Leave`}</h4>
                          <p className="text-[11px] text-muted-foreground/70 font-medium">{leave.startDate} — {leave.endDate}{leave.days != null ? ` · ${leave.days} day${leave.days === 1 ? '' : 's'}` : ''}{leave.halfDay ? ' (half day)' : ''}</p>
                          {leave.managerStatus && leave.managerStatus !== 'skipped' && (
                            <p className="text-[11px] mt-1 text-muted-foreground">
                              Manager{leave.managerName ? ` (${leave.managerName})` : ''}:{' '}
                              <span className={leave.managerStatus === 'approved' ? 'text-emerald-600 font-semibold' : leave.managerStatus === 'rejected' ? 'text-rose-600 font-semibold' : 'text-amber-600 font-semibold'}>
                                {leave.managerStatus === 'pending' ? 'waiting' : leave.managerStatus}
                              </span>
                              {leave.managerComment ? ` · "${leave.managerComment}"` : ''}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground mt-2 line-clamp-1 italic">"{leave.reason}"</p>
                          
                          {/* Display Admin Note if it exists */}
                          {leave.adminComment && (
                            <div className={`mt-3 p-3 rounded-lg border text-xs font-medium leading-relaxed
 ${leave.status === 'APPROVED' ? 'bg-emerald-50/50 border-emerald-100 text-emerald-800' : 
 leave.status === 'REJECTED' ? 'bg-rose-50/50 border-rose-100 text-rose-800' : 
 'bg-muted/60 border-border text-foreground'}`}
                            >
                              <span className="block text-[9px] font-semibold uppercase tracking-wide mb-1 opacity-60">
                                Administrator Note
                              </span>
                              {leave.adminComment}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex md:flex-col items-center md:items-end justify-between gap-1">
                        <span className={`text-[10px] font-semibold uppercase tracking-tighter ${getStatusText(leave.status)}`}>
                          {leave.status || 'PENDING'}
                        </span>
                        <span className="text-[9px] font-mono text-muted-foreground/70">REF:{leave.id?.slice(-5)}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-20 text-center border-2 border-dashed border-border rounded-xl">
                    <p className="text-xs font-bold text-muted-foreground/70 uppercase tracking-wide">No matching records</p>
                  </div>
                )}
              </div>
            </div>

          </div>
        </main>
      </div>
    </div>
  );
};

// Helper Components & Logic
const StatCard = ({ label, value, icon, color = "text-foreground" }) => (
  <div className="bg-card border border-border p-4 flex items-center justify-between">
    <div>
      <p className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide">{label}</p>
      <h3 className={`text-xl font-bold mt-1 ${color}`}>{value || 0}</h3>
    </div>
    <div className="text-slate-200">{icon}</div>
  </div>
);

const getStatusColor = (s) => {
  if (s === 'APPROVED') return 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]';
  if (s === 'REJECTED') return 'bg-rose-500';
  return 'bg-amber-400 animate-pulse';
};

const getStatusText = (s) => {
  if (s === 'APPROVED') return 'text-emerald-600';
  if (s === 'REJECTED') return 'text-rose-600';
  return 'text-amber-500';
};

export default LeaveDashboard;