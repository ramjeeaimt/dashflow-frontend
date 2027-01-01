import React, { useState, useEffect } from 'react';
import Icon from 'components/AppIcon';
import apiClient from 'api/client';
import { API_ENDPOINTS } from 'api/endpoints';
import DataLoader from 'components/ui/DataLoader';
import ModalBehavior from '../../../components/ui/ModalBehavior';

const ALL_STATUSES = ['ALL', 'PENDING', 'REVIEWED', 'SHORTLISTED', 'CALL DONE', 'INTERVIEW DONE', 'GOOGLE MEET DONE', 'SELECTED', 'REJECTED'];

const STATUS_CONFIG = {
  PENDING: { cls: 'bg-muted text-muted-foreground border-border', dot: 'bg-slate-400', icon: 'Clock' },
  REVIEWED: { cls: 'bg-primary/10 text-primary border-border', dot: 'bg-primary', icon: 'Eye' },
  SHORTLISTED: { cls: 'bg-primary/10 text-primary border-border', dot: 'bg-primary', icon: 'Star' },
  'CALL DONE': { cls: 'bg-primary/10 text-primary border-border', dot: 'bg-primary', icon: 'Phone' },
  'INTERVIEW DONE': { cls: 'bg-amber-50 text-amber-600 border-amber-200', dot: 'bg-amber-500', icon: 'Users' },
  'GOOGLE MEET DONE': { cls: 'bg-primary/10 text-primary border-border', dot: 'bg-primary', icon: 'Video' },
  SELECTED: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', icon: 'CheckCircle' },
  REJECTED: { cls: 'bg-red-50 text-red-600 border-red-200', dot: 'bg-red-400', icon: 'XCircle' },
};

const AVATAR_COLORS = ['bg-primary', 'bg-primary', 'bg-emerald-500', 'bg-amber-500', 'bg-primary', 'bg-primary', 'bg-primary', 'bg-rose-500'];

const EMPTY_CANDIDATE = { job: '', name: '', email: '', phone: '', experience: '', location: '' };

export default function ApplicationsTab() {
  const [apps, setApps] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0, limit: 10 });
  const [filter, setFilter] = useState({ status: 'ALL', query: '' });
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [candidate, setCandidate] = useState(EMPTY_CANDIDATE);
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState('table'); // 'table' | 'kanban'
  const [jobs, setJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => { fetchApps(); fetchJobs(); }, []);

  async function fetchJobs() {
    try {
      const res = await apiClient.get(API_ENDPOINTS.JOBS.BASE, { params: { limit: 100 } });
      const list = Array.isArray(res.data) ? res.data : res.data?.jobs;
      setJobs(Array.isArray(list) ? list : []);
    } catch (err) { console.error('Fetch jobs failed', err); }
  }

  async function fetchApps(page = 1) {
    try {
      setIsLoading(true);
      const params = {
        page,
        limit: pagination.limit,
        status: filter.status !== 'ALL' ? filter.status : undefined,
      };

      const res = await apiClient.get(API_ENDPOINTS.JOB_APPLICATIONS.BASE, { params });

      const { applications, total, pages, page: currentPage } = res.data || {};
      setApps(Array.isArray(applications) ? applications : []);
      setPagination(prev => ({ ...prev, total, totalPages: pages, page: currentPage }));
    } catch (err) { 
      console.error('Fetch applications failed', err); 
    } finally {
      setIsLoading(false);
    }
  }

  // Trigger fetch on filter change or page change
  useEffect(() => {
    fetchApps(1);
  }, [filter.status]); // We still filter by query client-side for now, or we could add it to backend too.

  const filtered = apps.filter(a => {
    const q = filter.query.toLowerCase();
    const role = a.job?.title || a.jobTitle || '';
    const name = a.fullName || a.name || '';
    const matchQ = !q || name.toLowerCase().includes(q) || role.toLowerCase().includes(q) || a.email.toLowerCase().includes(q);
    const appStatusMatch = (a.status || 'pending').toUpperCase();
    const matchS = filter.status === 'ALL' || appStatusMatch === filter.status;
    return matchQ && matchS;
  });

  async function addCandidate(e) {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      let jobId = candidate.job;
      let jobTitle = candidate.job;
      if (jobs.length > 0) {
        const found = jobs.find(j => j.title === candidate.job || j.id === candidate.job || j._id === candidate.job);
        if (found) {
          jobId = found.id || found._id;
          jobTitle = found.title;
        }
      }

      // An application always belongs to one of the company's jobs.
      const job = jobs.find(j => (j.id || j._id) === jobId);
      if (!job) {
        alert(`Choose one of your job openings${jobTitle ? ` (no job called "${jobTitle}")` : ''}.`);
        return;
      }
      await apiClient.post(API_ENDPOINTS.JOBS.CREATE_APPLICATION(job.id || job._id), {
        fullName: candidate.name,
        email: candidate.email,
        phone: candidate.phone,
        experience: candidate.experience || undefined,
        location: candidate.location || undefined,
      });

      await fetchApps();
      setIsAddOpen(false);
      setCandidate(EMPTY_CANDIDATE);
    } catch (err) {
      console.error('Failed to add candidate', err);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function changeStatus(id, newStatus) {
    try {
      const formattedStatus = newStatus.toLowerCase();
      await apiClient.patch(API_ENDPOINTS.JOB_APPLICATIONS.UPDATE_STATUS(id), { status: formattedStatus });
      await fetchApps();
      if (selected?.id === id || selected?._id === id) {
        setSelected(prev => ({ ...prev, status: formattedStatus }));
      }
    } catch (err) {
      console.error('Failed to update status', err);
    }
  }

  const stats = [
    { label: 'Total Applications', value: pagination.total, color: 'bg-primary/10 text-primary', icon: 'ClipboardList' },
    { label: 'Shortlisted', value: apps.filter(a => (a.status || '').toUpperCase() === 'SHORTLISTED').length, color: 'bg-primary/10 text-primary', icon: 'Star' }, // NOTE: These sub-stats might needing backend counts too if more than one page is shortlisted
    { label: 'Selected', value: apps.filter(a => (a.status || '').toUpperCase() === 'SELECTED' || (a.status || '').toUpperCase() === 'HIRED').length, color: 'bg-emerald-100 text-emerald-600', icon: 'CheckCircle' },
    { label: 'Rejected', value: apps.filter(a => (a.status || '').toUpperCase() === 'REJECTED').length, color: 'bg-red-100 text-red-600', icon: 'XCircle' },
  ];

  const KANBAN_COLS = ['PENDING', 'REVIEWED', 'SHORTLISTED', 'CALL DONE', 'INTERVIEW DONE', 'GOOGLE MEET DONE', 'SELECTED', 'REJECTED'];

  return (
    <div className="w-full">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Applications</h2>
          <p className="text-muted-foreground text-xs mt-0.5">Review candidate applications</p>
        </div>
        <button
          onClick={() => setIsAddOpen(true)}
          className="inline-flex items-center gap-1.5 h-8 px-3 bg-primary text-white rounded-md text-xs font-medium hover:bg-primary/90 transition-colors"
        >
          <Icon name="UserPlus" size={14} />
          Add candidate
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-3">
        {stats.map((s, i) => (
          <div key={i} className="bg-card border border-border rounded-lg px-3 py-2.5 flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-md ${s.color} flex items-center justify-center flex-shrink-0`}>
              <Icon name={s.icon} size={15} />
            </div>
            <div>
              <p className="text-lg font-semibold text-foreground leading-tight">{s.value}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-2 mb-3">
        <div className="relative flex-1">
          <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/70" />
          <input
            type="text"
            placeholder="Search by name, role, or email..."
            value={filter.query}
            onChange={e => setFilter(f => ({ ...f, query: e.target.value }))}
            className="w-full h-8 pl-8 pr-3 bg-card border border-border rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-ring focus:border-primary"
          />
        </div>
        <select
          value={filter.status}
          onChange={e => setFilter(f => ({ ...f, status: e.target.value }))}
          className="h-8 px-2.5 bg-card border border-border rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-ring focus:border-primary cursor-pointer"
        >
          {ALL_STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
        {/* View toggle */}
        <div className="flex items-center bg-card border border-border rounded-md overflow-hidden h-8">
          {[['table', 'LayoutList'], ['', 'Columns']].map(([v, icon]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`flex items-center gap-1 px-2.5 h-full text-xs font-medium transition-colors ${view === v ? 'bg-primary text-white' : 'text-muted-foreground hover:bg-muted'}`}
            >
              <Icon name={icon} size={15} />
              <span className="capitalize">{v}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Table View ── */}
      {view === 'table' && (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          {isLoading ? (
            <DataLoader message="Loading applications..." subMessage="Fetching the latest candidate profiles" size="medium" />
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  {['Candidate', 'Applied For', 'Contact', 'Status', 'Date', 'Actions'].map(h => (
                    <th key={h} className="text-left px-5 py-3.5 text-xs font-bold text-muted-foreground uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-16 text-muted-foreground">No applications found</td></tr>
                ) : filtered.map((app, idx) => {
                  const statusUp = (app.status || 'PENDING').toUpperCase();
                  const sc = STATUS_CONFIG[statusUp] || STATUS_CONFIG.PENDING;
                  const avatarColor = AVATAR_COLORS[idx % AVATAR_COLORS.length];
                  return (
                    <tr key={app.id || app._id} className="hover:bg-muted/50 transition-colors group">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full ${avatarColor} flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}>
                            {app.avatar || app.name?.[0]?.toUpperCase() || 'C'}
                          </div>
                          <div>
                            <p className="font-semibold text-foreground group-hover:text-primary transition-colors">{app.fullName || app.name}</p>
                            <p className="text-xs text-muted-foreground">{app.experience} exp · {app.location}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-sm font-medium text-foreground">{app.job?.title || app.jobTitle || 'N/A'}</span>
                      </td>
                      <td className="px-3 py-2">
                        <p className="text-xs text-muted-foreground">{app.email}</p>
                        <p className="text-xs text-muted-foreground">{app.phone}</p>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${sc.cls}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                          {statusUp}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-xs text-muted-foreground">{app.createdAt ? new Date(app.createdAt).toLocaleDateString() : (app.date || 'N/A')}</span>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setSelected(app)}
                            className="p-1.5 text-muted-foreground/70 hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
                            title="View Details"
                          >
                            <Icon name="Eye" size={15} />
                          </button>
                          <select
                            value={statusUp}
                            onChange={e => changeStatus(app.id || app._id, e.target.value)}
                            className="text-xs px-2 py-1 border border-border rounded-lg bg-card focus:outline-none focus:ring-1 focus:ring-blue-300 cursor-pointer text-foreground/80"
                          >
                            {ALL_STATUSES.filter(s => s !== 'ALL').map(s => <option key={s}>{s}</option>)}
                          </select>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="px-5 py-4 border-t border-border flex items-center justify-between bg-gray-50/50">
              <p className="text-xs text-muted-foreground">
                Showing <span className="font-semibold text-foreground">{apps.length}</span> of <span className="font-semibold text-foreground">{pagination.total}</span> applications
              </p>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => fetchApps(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted/50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <Icon name="ChevronLeft" size={16} />
                </button>
                {[...Array(pagination.totalPages)].map((_, i) => (
                  <button
                    key={i + 1}
                    onClick={() => fetchApps(i + 1)}
                    className={`min-w-[32px] h-8 flex items-center justify-center rounded-lg text-xs font-medium transition-all ${pagination.page === i + 1
 ? 'bg-primary text-white shadow-sm '
 : 'border border-border bg-card text-muted-foreground hover:bg-muted/50'
 }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  onClick={() => fetchApps(pagination.page + 1)}
                  disabled={pagination.page === pagination.totalPages}
                  className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:bg-muted/50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <Icon name="ChevronRight" size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Kanban View ── */}
      {view === 'kanban' && (
        <div className="overflow-x-auto pb-4 animate-in fade-in duration-500">
          {isLoading ? (
            <DataLoader message="Loading Kanban board..." size="large" />
          ) : (
            <div className="flex gap-4 min-w-max">
            {KANBAN_COLS.map(col => {
              const colApps = filtered.filter(a => (a.status || '').toUpperCase() === col);
              const sc = STATUS_CONFIG[col] || STATUS_CONFIG.PENDING;
              return (
                <div key={col} className="w-64 flex-shrink-0">
                  <div className={`flex items-center gap-2 mb-3 px-3 py-2 rounded-xl border ${sc.cls}`}>
                    <Icon name={sc.icon} size={13} />
                    <span className="text-xs font-bold uppercase tracking-wide">{col}</span>
                    <span className="ml-auto text-xs font-bold bg-white/50 px-1.5 py-0.5 rounded-md">{colApps.length}</span>
                  </div>
                  <div className="space-y-3">
                    {colApps.length === 0 ? (
                      <div className="bg-card border border-dashed border-border rounded-xl p-4 text-center text-xs text-muted-foreground/70">Empty</div>
                    ) : colApps.map((app, idx) => {
                      const avatarColor = AVATAR_COLORS[apps.indexOf(app) % AVATAR_COLORS.length];
                      return (
                        <div key={app.id || app._id} className="bg-card border border-border rounded-xl p-4 hover:border-blue-300 hover:shadow-md transition-all duration-200 cursor-pointer" onClick={() => setSelected(app)}>
                          <div className="flex items-center gap-2.5 mb-2">
                            <div className={`w-8 h-8 rounded-full ${avatarColor} flex items-center justify-center text-white text-xs font-bold`}>{app.avatar || app.name?.[0]?.toUpperCase() || 'C'}</div>
                            <div>
                              <p className="text-sm font-semibold text-foreground line-clamp-1">{app.fullName || app.name}</p>
                              <p className="text-xs text-muted-foreground">{app.experience}</p>
                            </div>
                          </div>
                          <p className="text-xs font-medium text-primary mb-1">{app.job?.title || app.jobTitle || 'N/A'}</p>
                          <p className="text-xs text-muted-foreground/70">{app.createdAt ? new Date(app.createdAt).toLocaleDateString() : (app.date || 'N/A')}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* ── Candidate Detail Drawer ── */}
      {selected  && <ModalBehavior onClose={() => setSelected(null)} />}
      {selected && (
        <div className="fixed inset-0 z-[200] flex justify-end animate-in fade-in duration-200">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setSelected(null)} />
          <div className="relative bg-card w-full max-w-md h-full shadow-sm overflow-y-auto animate-in slide-in-from-right-full duration-300 border-l border-border">
            <div className="p-6 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
              <h3 className="font-bold text-lg text-foreground">Candidate Profile</h3>
              <button onClick={() => setSelected(null)} className="p-2 hover:bg-muted rounded-xl transition-colors">
                <Icon name="X" size={18} className="text-muted-foreground" />
              </button>
            </div>
            <div className="p-6">
              {/* Avatar */}
              <div className="flex items-center gap-4 mb-6">
                <div className={`w-16 h-16 rounded-lg ${AVATAR_COLORS[apps.indexOf(selected) % AVATAR_COLORS.length]} flex items-center justify-center text-white text-2xl font-bold shadow-md`}>
                  {selected.avatar || selected.name?.[0]?.toUpperCase() || 'C'}
                </div>
                <div>
                  <h4 className="text-xl font-bold text-foreground">{selected.fullName || selected.name}</h4>
                  <p className="text-sm text-muted-foreground font-medium">{selected.job?.title || selected.jobTitle || 'N/A'}</p>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 mt-2 rounded-full border ${(STATUS_CONFIG[(selected.status || '').toUpperCase()] || STATUS_CONFIG.PENDING).cls}`}>
                    {(selected.status || 'PENDING').toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Details */}
              <div className="space-y-3 mb-6">
                {[
                  { icon: 'Mail', label: 'Email', value: selected.email },
                  { icon: 'Phone', label: 'Phone', value: selected.phone || 'N/A' },
                  { icon: 'MapPin', label: 'Location', value: selected.location || 'N/A' },
                  { icon: 'Briefcase', label: 'Experience', value: selected.experience || 'N/A' },
                  { icon: 'CalendarDays', label: 'Applied On', value: selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : (selected.date || 'N/A') },
                ].map(item => (
                  <div key={item.label} className="flex items-center gap-3 p-3 bg-muted/50 rounded-xl border border-border">
                    <div className="w-8 h-8 rounded-lg bg-card shadow-sm border border-border flex items-center justify-center flex-shrink-0">
                      <Icon name={item.icon} size={15} className="text-primary" />
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground font-medium">{item.label}</p>
                      <p className="text-sm font-semibold text-foreground">{item.value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Update Status */}
              <div>
                <label className="block text-sm font-bold text-foreground mb-3">Update Status</label>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_STATUSES.filter(s => s !== 'ALL').map(s => {
                    const sc = STATUS_CONFIG[s] || STATUS_CONFIG.PENDING;
                    const isActive = (selected.status || '').toUpperCase() === s;
                    return (
                      <button
                        key={s}
                        onClick={() => changeStatus(selected.id || selected._id, s)}
                        className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${isActive ? sc.cls + ' ring-2 ring-offset-2 ring-ring' : 'bg-muted/50 border-border text-muted-foreground hover:bg-muted hover:border-border'}`}
                      >
                        <Icon name={sc.icon} size={12} className={isActive ? '' : 'opacity-70'} />
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Add Candidate Modal ── */}
      {isAddOpen  && <ModalBehavior onClose={() => { setIsAddOpen(false); setCandidate(EMPTY_CANDIDATE); }} />}
      {isAddOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-lg w-full max-w-lg shadow-sm animate-in zoom-in-95 duration-300 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-card z-10">
              <div>
                <h3 className="text-xl font-bold text-foreground">Add Candidate</h3>
                <p className="text-sm text-muted-foreground">Manually add a new application</p>
              </div>
              <button onClick={() => { setIsAddOpen(false); setCandidate(EMPTY_CANDIDATE); }} className="p-2 hover:bg-muted rounded-xl transition-colors">
                <Icon name="X" size={20} className="text-muted-foreground" />
              </button>
            </div>
            <form onSubmit={addCandidate} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-foreground mb-1.5">Job Role *</label>
                  <select
                    required
                    value={candidate.job}
                    onChange={e => setCandidate(c => ({ ...c, job: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-blue-400 transition-all cursor-pointer shadow-sm"
                  >
                    <option value="">Select a Job Posting</option>
                    {jobs.map(j => (
                      <option key={j.id || j._id} value={j.id || j._id}>{j.title} ({j.department || j.dept})</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-semibold text-foreground mb-1.5">Candidate Full Name *</label>
                  <input
                    required
                    placeholder="e.g. Alice Smith"
                    value={candidate.name}
                    onChange={e => setCandidate(c => ({ ...c, name: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-blue-400 transition-all shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-1.5">Email *</label>
                  <input
                    required
                    type="email"
                    placeholder="candidate@email.com"
                    value={candidate.email}
                    onChange={e => setCandidate(c => ({ ...c, email: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-blue-400 transition-all shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-1.5">Phone Number</label>
                  <input
                    placeholder="+91 98765 43210"
                    value={candidate.phone}
                    onChange={e => setCandidate(c => ({ ...c, phone: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-blue-400 transition-all shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-1.5">Experience</label>
                  <input
                    placeholder="e.g. 2.5 years"
                    value={candidate.experience}
                    onChange={e => setCandidate(c => ({ ...c, experience: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-blue-400 transition-all shadow-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-1.5">Current Location</label>
                  <input
                    placeholder="e.g. Pune, Remote"
                    value={candidate.location}
                    onChange={e => setCandidate(c => ({ ...c, location: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-card border border-border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-ring/20 focus:border-blue-400 transition-all shadow-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-border mt-2">
                <button type="button" onClick={() => { setIsAddOpen(false); setCandidate(EMPTY_CANDIDATE); }} className="px-5 py-2.5 bg-card border border-border rounded-xl text-sm font-semibold hover:bg-muted/50 transition-all shadow-sm">Cancel</button>
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-primary/90 transition-all shadow-sm flex items-center justify-center gap-2 min-w-[140px]"
                >
                  {isSubmitting && <Icon name="Loader2" size="16" className="animate-spin" />}
                  Add Candidate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
