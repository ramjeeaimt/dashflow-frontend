import React, { useState, useEffect } from 'react';
import Icon from 'components/AppIcon';
import apiClient from 'api/client';
import { API_ENDPOINTS } from 'api/endpoints';
import DataLoader from 'components/ui/DataLoader';
import ModalBehavior from '../../../components/ui/ModalBehavior';

const TYPE_COLORS = {
  'Full-time': 'bg-primary/10 text-primary border-border',
  'Part-time': 'bg-amber-50 text-amber-700 border-amber-200',
  'Internship': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Contract': 'bg-primary/10 text-primary border-border',
};

const STATUS_CONFIG = {
  Active: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500' },
  Paused: { cls: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  Closed: { cls: 'bg-red-50 text-red-600 border-red-200', dot: 'bg-red-500' },
};

const EMPTY_FORM = { title: '', department: '', location: '', type: 'Full-time', experience: '', salary: '', description: '', responsibilities: '', requirements: '', applicationStartDate: '', applicationEndDate: '', isActive: true };

export default function JobsTab({ setActiveTab }) {
  const [jobs, setJobs] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterType, setFilterType] = useState('All');
  const [deleteId, setDeleteId] = useState(null);
  const [editingJob, setEditingJob] = useState(null); // New: for edit mode
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => { fetchJobs(); }, []);

  async function fetchJobs() {
    try {
      setIsLoading(true);
      const res = await apiClient.get(API_ENDPOINTS.JOBS.BASE, { params: { limit: 100 } });
      const list = Array.isArray(res.data) ? res.data : res.data?.jobs;
      setJobs(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Failed to fetch jobs', err);
    } finally {
      setIsLoading(false);
    }
  }

  const filtered = jobs.filter(j => {
    const q = search.toLowerCase();
    const matchQ = !q || j.title.toLowerCase().includes(q) || (j.department || j.dept || '').toLowerCase().includes(q);
    const matchS = filterStatus === 'All' || (j.isActive ? 'Active' : 'Paused') === filterStatus;
    const matchT = filterType === 'All' || j.type === filterType;
    return matchQ && matchS && matchT;
  });

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      const payload = {
        title: form.title,
        department: form.department,
        location: form.location,
        type: form.type,
        experience: form.experience,
        salary: form.salary,
        description: form.description,
        slug: form.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        responsibilities: form.responsibilities ? (Array.isArray(form.responsibilities) ? form.responsibilities : form.responsibilities.split(',').map(s => s.trim())) : [],
        requirements: form.requirements ? (Array.isArray(form.requirements) ? form.requirements : form.requirements.split(',').map(s => s.trim())) : [],
        applicationStartDate: form.applicationStartDate || null,
        applicationEndDate: form.applicationEndDate || null,
        isActive: !!form.isActive,
      };

      if (editingJob) {
        await apiClient.patch(API_ENDPOINTS.JOBS.BY_ID(editingJob.id || editingJob._id), payload);
      } else {
        await apiClient.post(API_ENDPOINTS.JOBS.BASE, payload);
      }

      await fetchJobs();
      setIsOpen(false);
      setEditingJob(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      console.error('Job submission failed', err);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleEdit(job) {
    setEditingJob(job);
    setForm({
      ...job,
      responsibilities: Array.isArray(job.responsibilities) ? job.responsibilities.join(', ') : (job.responsibilities || ''),
      requirements: Array.isArray(job.requirements) ? job.requirements.join(', ') : (job.requirements || ''),
      applicationStartDate: job.applicationStartDate ? job.applicationStartDate.split('T')[0] : '',
      applicationEndDate: job.applicationEndDate ? job.applicationEndDate.split('T')[0] : '',
      isActive: job.isActive ?? true
    });
    setIsOpen(true);
  }

  async function toggleStatus(id) {
    const job = jobs.find(j => j.id === id);
    if (!job) return;
    try {
      await apiClient.patch(API_ENDPOINTS.JOBS.BY_ID(id), { isActive: !job.isActive });
      await fetchJobs();
    } catch (err) {
      console.error('Failed to update status', err);
    }
  }

  function confirmDelete(id) { setDeleteId(id); }
  async function doDelete() {
    try {
      setIsSubmitting(true);
      await apiClient.delete(API_ENDPOINTS.JOBS.BY_ID(deleteId));
      await fetchJobs();
      setDeleteId(null);
    } catch (err) {
      console.error('Delete failed', err);
    } finally {
      setIsSubmitting(false);
    }
  }

  const stats = {
    total: jobs.length,
    active: jobs.filter(j => j.isActive).length,
    paused: jobs.filter(j => !j.isActive).length,
    totalApplicants: jobs.reduce((s, j) => s + (j.applicants || 0), 0),
  };

  return (
    <div className="w-full">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Job postings</h2>
          <p className="text-muted-foreground text-xs mt-0.5">Manage and track active listings</p>
        </div>
        <button
          onClick={() => { setEditingJob(null); setForm(EMPTY_FORM); setIsOpen(true); }}
          className="inline-flex items-center gap-1.5 h-8 px-3 bg-primary text-white rounded-md text-xs font-medium hover:bg-primary/90 transition-colors"
        >
          <Icon name="Plus" size="14" />
          Post job
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mb-3">
        {[
          { label: 'Total Postings', value: stats.total, icon: 'Briefcase', color: 'text-primary', bg: 'bg-primary/10' },
          { label: 'Active Jobs', value: stats.active, icon: 'CheckCircle', color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Paused Jobs', value: stats.paused, icon: 'PauseCircle', color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'Total Applicants', value: stats.totalApplicants, icon: 'Users', color: 'text-primary', bg: 'bg-primary/10' },
        ].map((s, i) => (
          <div key={i} className="bg-card border border-border rounded-lg px-3 py-2.5 flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-md ${s.bg} flex items-center justify-center flex-shrink-0`}>
              <Icon name={s.icon} size="15" className={s.color} />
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
          <Icon name="Search" size="14" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/70" />
          <input
            type="text"
            placeholder="Search job title or department..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-8 pl-8 pr-3 bg-card border border-border rounded-md text-xs focus:outline-none focus:border-primary focus:ring-1 focus:ring-ring"
          />
        </div>
        <select
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          className="h-8 px-2.5 bg-card border border-border rounded-md text-xs focus:outline-none focus:border-primary focus:ring-1 focus:ring-ring cursor-pointer"
        >
          <option>All Status</option>
          <option>Active</option>
          <option>Paused</option>
          <option>Closed</option>
        </select>
        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="h-8 px-2.5 bg-card border border-border rounded-md text-xs focus:outline-none focus:border-primary focus:ring-1 focus:ring-ring cursor-pointer"
        >
          <option>All Types</option>
          <option>Full-time</option>
          <option>Part-time</option>
          <option>Internship</option>
          <option>Contract</option>
        </select>
      </div>

      {/* Job Cards Grid */}
      {isLoading ? (
        <DataLoader message="Loading job postings..." subMessage="Fetching the latest career opportunities" />
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center bg-card border border-border rounded-lg animate-in fade-in duration-500">
          <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center mb-3">
            <Icon name="Briefcase" size="24" className="text-muted-foreground/70" />
          </div>
          <p className="text-muted-foreground text-sm">No jobs match your filters</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {filtered.map((job, idx) => {
            const sc = STATUS_CONFIG[job.status] || STATUS_CONFIG.Active;
            const tc = TYPE_COLORS[job.type] || TYPE_COLORS['Full-time'];
            return (
              <div
                key={job.id || job._id}
                className="bg-card border border-border rounded-lg p-3 hover:border-primary/40 transition-colors group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/10 transition-colors">
                    <Icon name="Briefcase" size="18" className="text-primary" />
                  </div>
                  <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full border ${job.isActive ? STATUS_CONFIG.Active.cls : STATUS_CONFIG.Paused.cls}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${job.isActive ? STATUS_CONFIG.Active.dot : STATUS_CONFIG.Paused.dot}`} />
                    {job.isActive ? 'Active' : 'Paused'}
                  </span>
                </div>

                <h3 className="text-base font-medium text-foreground mb-0.5 group-hover:text-primary transition-colors">{job.title}</h3>
                <p className="text-xs text-muted-foreground mb-3">{job.department || job.dept}</p>

                <div className="space-y-1.5 mb-3">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Icon name="MapPin" size="12" className="opacity-60" />
                    <span>{job.location}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Icon name="Clock" size="12" className="opacity-60" />
                    <span>{job.experience}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Icon name="DollarSign" size="12" className="opacity-60" />
                    <span>{job.salary || 'Not specified'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Icon name="CalendarDays" size={12} className="opacity-60" />
                    <span>Posted {job.createdAt ? new Date(job.createdAt).toLocaleDateString() : 'N/A'}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between mb-3 border-t border-border pt-3">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${tc}`}>{job.type}</span>
                  <div className="flex items-center gap-1">
                    <Icon name="Users" size="12" className="text-muted-foreground/70" />
                    <span className="text-xs font-medium text-foreground/80">{job.applicants || 0}</span>
                    <span className="text-xs text-muted-foreground/70">applicants</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleStatus(job.id || job._id)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md bg-muted/50 hover:bg-muted text-muted-foreground transition-colors border border-transparent hover:border-border"
                    title={job.isActive ? 'Pause' : 'Activate'}
                  >
                    <Icon name={job.isActive ? 'PauseCircle' : 'PlayCircle'} size="12" />
                    {job.isActive ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    onClick={() => handleEdit(job)}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md bg-primary/10 hover:bg-primary/10 text-primary transition-colors border border-transparent hover:border-border"
                    title="Edit Job"
                  >
                    <Icon name="Edit" size="12" />
                    Edit
                  </button>
                  <button
                    onClick={() => setActiveTab('applications')}
                    className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md bg-primary/10 hover:bg-primary/10 text-primary transition-colors border border-transparent hover:border-border"
                    title="View Applications"
                  >
                    <Icon name="Users" size="12" />
                    Apps
                  </button>
                  <button
                    onClick={() => confirmDelete(job.id || job._id)}
                    className="p-1.5 text-xs font-medium rounded-md bg-muted/50 hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors border border-transparent hover:border-red-100"
                    title="Delete Job"
                  >
                    <Icon name="Trash2" size="12" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Job Modal */}
      {isOpen  && <ModalBehavior onClose={() => { setIsOpen(false); setForm(EMPTY_FORM); setEditingJob(null); }} />}
      {isOpen && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100] p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-in zoom-in-95 duration-300 shadow-sm">
            <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-card z-10">
              <div>
                <h3 className="text-lg font-semibold text-foreground">{editingJob ? 'Update Job Posting' : 'Post New Job'}</h3>
                <p className="text-sm text-muted-foreground">{editingJob ? 'Correct the job details below' : 'Fill in the job details below'}</p>
              </div>
              <button type="button" onClick={() => { setIsOpen(false); setForm(EMPTY_FORM); setEditingJob(null); }} className="p-1.5 hover:bg-muted rounded-md transition-colors">
                <Icon name="X" size="18" className="text-muted-foreground" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Job Title *</label>
                  <input
                    required
                    placeholder="e.g. Senior React Developer"
                    value={form.title}
                    onChange={e => setForm({ ...form, title: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Department</label>
                  <input
                    placeholder="e.g. Engineering"
                    value={form.department}
                    onChange={e => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Location</label>
                  <input
                    placeholder="e.g. Remote, Onsite · Pune"
                    value={form.location}
                    onChange={e => setForm({ ...form, location: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Experience Required</label>
                  <input
                    placeholder="e.g. 2-4 years"
                    value={form.experience}
                    onChange={e => setForm({ ...form, experience: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Salary Range</label>
                  <input
                    placeholder="e.g. ₹8–12 LPA"
                    value={form.salary}
                    onChange={e => setForm({ ...form, salary: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Employment Type</label>
                  <select
                    value={form.type}
                    onChange={e => setForm({ ...form, type: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-ring cursor-pointer"
                  >
                    <option>Full-time</option>
                    <option>Part-time</option>
                    <option>Internship</option>
                    <option>Contract</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Job Description</label>
                  <textarea
                    rows={4}
                    placeholder="Describe the role, responsibilities, and requirements..."
                    value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-ring resize-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Responsibilities (comma separated)</label>
                  <input value={form.responsibilities} onChange={e => setForm({ ...form, responsibilities: e.target.value })} placeholder="Develop frontend, Write APIs" className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Requirements (comma separated)</label>
                  <input value={form.requirements} onChange={e => setForm({ ...form, requirements: e.target.value })} placeholder="MERN Stack, React" className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Application Start</label>
                  <input type="date" value={form.applicationStartDate} onChange={e => setForm({ ...form, applicationStartDate: e.target.value })} className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground/80 mb-1">Application End</label>
                  <input type="date" value={form.applicationEndDate} onChange={e => setForm({ ...form, applicationEndDate: e.target.value })} className="w-full px-3 py-2 bg-card border border-border rounded-lg text-sm" />
                </div>
                <div className="flex items-center gap-2">
                  <input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} id="isActive" className="rounded text-primary focus:ring-ring border-border" />
                  <label htmlFor="isActive" className="text-sm font-medium text-foreground/80 cursor-pointer">Active / Visible</label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 mt-4 border-t border-border">
                <button type="button" onClick={() => { setIsOpen(false); setForm(EMPTY_FORM); setEditingJob(null); }} className="px-4 py-2 border border-border rounded-lg text-sm font-medium hover:bg-muted/50 transition-colors">
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-all shadow-sm flex items-center justify-center gap-2 min-w-[100px]"
                >
                  {isSubmitting && <Icon name="Loader2" size="14" className="animate-spin" />}
                  {editingJob ? 'Update Job' : 'Post Job'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteId  && <ModalBehavior onClose={() => setDeleteId(null)} />}
      {deleteId && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100] p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-xl w-full max-w-sm p-6 text-center shadow-sm animate-in zoom-in-95 duration-300">
            <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4 border border-red-100">
              <Icon name="Trash2" size="20" className="text-red-500" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-1">Remove Job Posting?</h3>
            <p className="text-sm text-muted-foreground mb-6">This job and all its data will be permanently deleted.</p>
            <div className="flex gap-3">
              <button type="button" onClick={() => setDeleteId(null)} className="flex-1 py-2.5 border border-border rounded-lg text-sm font-medium hover:bg-muted/50 transition-colors">Cancel</button>
              <button 
                type="button" 
                onClick={doDelete} 
                disabled={isSubmitting}
                className="flex-1 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 transition-all shadow-sm flex items-center justify-center gap-2"
              >
                {isSubmitting && <Icon name="Loader2" size="14" className="animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
