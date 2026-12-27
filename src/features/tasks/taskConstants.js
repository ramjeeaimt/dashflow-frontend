// Shared vocabulary for the task board so the columns, badges and calendar all
// agree on labels, order and colour. Keys match the values the API stores.

export const STATUS_COLUMNS = [
  { key: 'todo', label: 'To do', color: 'slate' },
  { key: 'in-progress', label: 'In progress', color: 'blue' },
  { key: 'review', label: 'In review', color: 'amber' },
  { key: 'done', label: 'Done', color: 'emerald' },
];

export const STATUS_COLOR_PRESETS = {
  slate: { label: 'Slate', dot: 'bg-muted-foreground', badge: 'bg-muted text-muted-foreground', accent: 'border-t-muted-foreground/40' },
  blue: { label: 'Blue', dot: 'bg-primary', badge: 'bg-primary/10 text-primary', accent: 'border-t-primary' },
  amber: { label: 'Amber', dot: 'bg-warning', badge: 'bg-warning/10 text-warning', accent: 'border-t-warning' },
  emerald: { label: 'Green', dot: 'bg-success', badge: 'bg-success/10 text-success', accent: 'border-t-success' },
  purple: { label: 'Purple', dot: 'bg-purple-500', badge: 'bg-purple-500/10 text-purple-600 dark:text-purple-400', accent: 'border-t-purple-500' },
  rose: { label: 'Red', dot: 'bg-error', badge: 'bg-error/10 text-error', accent: 'border-t-error' },
};

export const STATUS_META = {
  todo: STATUS_COLOR_PRESETS.slate,
  'in-progress': STATUS_COLOR_PRESETS.blue,
  review: STATUS_COLOR_PRESETS.amber,
  done: STATUS_COLOR_PRESETS.emerald,
};

const statusStorageKey = (companyId) => `dashflow.taskStatuses.${companyId || 'default'}`;

export const loadStatuses = (companyId) => {
  try {
    const raw = localStorage.getItem(statusStorageKey(companyId));
    if (!raw) return STATUS_COLUMNS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore storage errors
  }
  return STATUS_COLUMNS;
};

export const saveStatuses = (companyId, list) => {
  try {
    localStorage.setItem(statusStorageKey(companyId), JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
};

export const toStatusSlug = (name = '') =>
  String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || `status-${Date.now()}`;

export const PRIORITY_META = {
  urgent: { label: 'Urgent', badge: 'bg-error/10 text-error border-error/20', dot: 'bg-error', rank: 0 },
  high: { label: 'High', badge: 'bg-error/10 text-error border-error/20', dot: 'bg-error', rank: 1 },
  medium: { label: 'Medium', badge: 'bg-warning/10 text-warning border-warning/20', dot: 'bg-warning', rank: 2 },
  low: { label: 'Low', badge: 'bg-muted text-muted-foreground border-border', dot: 'bg-muted-foreground', rank: 3 },
};

export const statusMeta = (s, customStatuses = null) => {
  if (Array.isArray(customStatuses)) {
    const found = customStatuses.find((x) => x.key === s);
    if (found) {
      const preset = STATUS_COLOR_PRESETS[found.color] || STATUS_COLOR_PRESETS.slate;
      return { ...preset, label: found.label };
    }
  }
  if (STATUS_META[s]) return STATUS_META[s];
  return { ...STATUS_COLOR_PRESETS.purple, label: String(s || 'To do').replace(/-/g, ' ') };
};
export const priorityMeta = (p) => PRIORITY_META[p] || PRIORITY_META.medium;

export const initials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
};

export const formatDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

export const dueLabel = (task) => {
  if (task.status === 'done') return { text: 'Done', tone: 'text-success' };
  if (task.daysRemaining == null) return null;
  if (task.daysRemaining < 0)
    return { text: `${Math.abs(task.daysRemaining)}d overdue`, tone: 'text-error' };
  if (task.daysRemaining === 0) return { text: 'Due today', tone: 'text-warning' };
  if (task.daysRemaining === 1) return { text: 'Due tomorrow', tone: 'text-warning' };
  return { text: `${task.daysRemaining}d left`, tone: 'text-muted-foreground' };
};

/** Relative time for activity/comment feeds, e.g. "3h ago". */
export const timeAgo = (value) => {
  if (!value) return '';
  const then = new Date(value).getTime();
  const diff = Math.max(0, Date.now() - then);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
};

/** The server's message for a failed request, or a fallback. */
export const apiError = (err, fallback) =>
  err?.response?.data?.message ? [].concat(err.response.data.message).join(' ') : fallback;
