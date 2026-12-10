export const EXIT_TYPES = [
  { value: 'resignation', label: 'Resignation', icon: 'LogOut' },
  { value: 'termination', label: 'Termination', icon: 'UserX' },
  { value: 'retirement', label: 'Retirement', icon: 'Armchair' },
  { value: 'contract_end', label: 'Contract ended', icon: 'FileClock' },
  { value: 'absconding', label: 'Absconding', icon: 'UserMinus' },
];

export const EXIT_STATUS = {
  requested: { label: 'Awaiting review', tone: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' },
  notice_period: { label: 'Serving notice', tone: 'bg-primary/10 text-primary border-primary/20' },
  completed: { label: 'Exited', tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' },
  rejected: { label: 'Declined', tone: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' },
  withdrawn: { label: 'Withdrawn', tone: 'bg-muted text-muted-foreground border-border' },
};

export const STATUS_TABS = [
  { key: 'open', label: 'In progress', statuses: 'requested,notice_period' },
  { key: 'requested', label: 'Awaiting review', statuses: 'requested' },
  { key: 'notice_period', label: 'Serving notice', statuses: 'notice_period' },
  { key: 'completed', label: 'Exited', statuses: 'completed' },
  { key: 'closed', label: 'Declined / withdrawn', statuses: 'rejected,withdrawn' },
];

export const EXIT_REASONS = [
  'Better opportunity',
  'Compensation',
  'Career growth',
  'Work-life balance',
  'Manager / team',
  'Relocation',
  'Higher studies',
  'Health / personal',
  'Other',
];

export const typeLabel = (v) => EXIT_TYPES.find((t) => t.value === v)?.label || v || '—';

export const employeeName = (emp) => {
  const u = emp?.user;
  return [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.email || 'Employee';
};

export const initials = (emp) => {
  const u = emp?.user;
  return ((u?.firstName?.[0] || '') + (u?.lastName?.[0] || u?.firstName?.[1] || '')).toUpperCase() || '?';
};

export const todayIso = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const addDaysIso = (iso, days) => {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + Number(days || 0));
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const formatDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(String(iso).length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

/** Whole days from today until `iso` (negative when it has passed). */
export const daysUntil = (iso) => {
  if (!iso) return null;
  const ms = new Date(`${iso}T00:00:00`) - new Date(`${todayIso()}T00:00:00`);
  return Math.round(ms / 86400000);
};

export const countdownLabel = (iso) => {
  const d = daysUntil(iso);
  if (d == null) return '';
  if (d === 0) return 'Last day today';
  if (d === 1) return 'Leaves tomorrow';
  if (d > 1) return `${d} days left`;
  return `${Math.abs(d)} day${d === -1 ? '' : 's'} overdue`;
};

export const formatMoney = (n) =>
  `₹${(Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export const checklistProgress = (checklist = []) => {
  const total = checklist.length || 0;
  const done = checklist.filter((i) => i.done).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
};
