import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import Header from '../../components/ui/Header';
import Sidebar from '../../components/ui/Sidebar';
import Icon from '../../components/AppIcon';
import Modal, { Btn } from '../documents/components/Modal';
import hr, { errMsg } from '../../services/hr.service';
import apiClient from '../../api/client';

export { Modal, Btn, Icon, errMsg };

// ── Formatting ────────────────────────────────────────────────────────────

export const money = (n) =>
  n === null || n === undefined || n === '' ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
export const fmtDate = (d) => {
  if (!d) return '—';
  const v = typeof d === 'string' && d.length === 10 ? new Date(`${d}T00:00:00`) : new Date(d);
  return Number.isNaN(v.getTime()) ? '—' : v.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};
export const fmtDateTime = (d) => {
  if (!d) return '—';
  const v = new Date(d);
  return Number.isNaN(v.getTime()) ? '—' : v.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fyLabel = (start) => `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
/** Indian financial year containing today, e.g. 2026-27. */
export const currentFy = () => { const d = new Date(); return fyLabel(d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1); };
export const fyOptions = () => { const c = Number(currentFy().slice(0, 4)); return [c + 1, c, c - 1, c - 2].map(fyLabel); };
/** Next calendar month as YYYY-MM. */
export const nextMonth = () => { const d = new Date(); const n = new Date(d.getFullYear(), d.getMonth() + 1, 1); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; };
export const label = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

// ── Data loading ──────────────────────────────────────────────────────────

/** Runs an async loader on mount (and when deps change). */
export function useLoad(loader, deps = [], initial = null) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const alive = useRef(true);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const v = await loader();
      if (alive.current) { setData(v); setError(null); }
    } catch (err) {
      if (alive.current) setError(errMsg(err));
    } finally {
      if (alive.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    alive.current = true;
    reload();
    return () => { alive.current = false; };
  }, [reload]);
  return { data, setData, loading, error, reload };
}

/** Wraps an action with a busy flag and success / error toasts. */
export function useAction() {
  const [busy, setBusy] = useState(null);
  const run = useCallback(async (key, fn, success) => {
    setBusy(key);
    try {
      const out = await fn();
      if (success) toast.success(success);
      return out ?? true;
    } catch (err) {
      toast.error(errMsg(err));
      return false;
    } finally {
      setBusy(null);
    }
  }, []);
  return [busy, run];
}

/** GET a plain list from any API (e.g. departments); always an array. */
export const useList = (url) => useLoad(async () => {
  const res = await apiClient.get(url);
  const d = res?.data?.data ?? res?.data;
  return Array.isArray(d) ? d : [];
}, [url], []);

let peopleCache = null;
/** Active employees (id, name, code, designation, department, reportingManagerId). */
export function usePeople() {
  const [people, setPeople] = useState(peopleCache || []);
  useEffect(() => {
    if (peopleCache) return;
    hr.team.orgChart().then((rows) => {
      peopleCache = rows.sort((a, b) => a.name.localeCompare(b.name));
      setPeople(peopleCache);
    }).catch(() => {});
  }, []);
  return people;
}
export const resetPeopleCache = () => { peopleCache = null; };

/** Who is asking: { employeeId, isHr, isManager }. */
export function useHrRole() {
  const { data } = useLoad(() => hr.me(), [], null);
  return data;
}

// ── Layout ────────────────────────────────────────────────────────────────

export const Page = ({ title, subtitle, actions, children, wide = true }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header onToggleSidebar={() => setMobileOpen(true)} />
      <Sidebar isMobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <main className="transition-all duration-300 lg:ml-60 pt-14 pb-10">
        <div className={`p-3 sm:p-4 md:p-5 ${wide ? 'max-w-[1400px]' : 'max-w-5xl'} mx-auto space-y-4`}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
              {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
};

export const Card = ({ title, subtitle, actions, children, className = '', bodyClassName = 'p-4' }) => (
  <section className={`bg-card border border-border rounded-xl ${className}`}>
    {(title || actions) && (
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-border">
        <div className="min-w-0">
          {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
    )}
    <div className={bodyClassName}>{children}</div>
  </section>
);

export const Tabs = ({ tabs, value, onChange }) => (
  <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-border -mx-1 px-1">
    {tabs.filter(Boolean).map((t) => (
      <button
        key={t.key}
        type="button"
        role="tab"
        aria-selected={value === t.key}
        onClick={() => onChange(t.key)}
        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${
          value === t.key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
        }`}
      >
        {t.icon && <Icon name={t.icon} size={15} />}
        {t.label}
        {t.count > 0 && <span className="ml-0.5 min-w-5 h-5 px-1.5 rounded-full bg-primary/10 text-primary text-[11px] font-semibold inline-flex items-center justify-center">{t.count}</span>}
      </button>
    ))}
  </div>
);

const TONES = {
  gray: 'bg-muted text-muted-foreground',
  blue: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  green: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  amber: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
  red: 'bg-rose-500/10 text-rose-700 dark:text-rose-300',
  violet: 'bg-violet-500/10 text-violet-700 dark:text-violet-300',
  primary: 'bg-primary/10 text-primary',
};
const STATUS_TONE = {
  pending: 'amber', pending_approval: 'amber', open: 'amber', requested: 'amber', self_review: 'amber', manager_review: 'blue', draft: 'gray',
  approved: 'green', active: 'green', completed: 'green', done: 'green', resolved: 'green', verified: 'green', accepted: 'green', assigned: 'blue', submitted: 'blue', in_progress: 'blue', sent: 'blue', scheduled: 'blue', on_track: 'green',
  rejected: 'red', declined: 'red', cancelled: 'gray', closed: 'gray', lost: 'red', at_risk: 'red', no_show: 'red', maintenance: 'amber', retired: 'gray', available: 'green', skipped: 'gray', not_started: 'gray',
};
export const Badge = ({ tone = 'gray', children, className = '' }) => (
  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${TONES[tone] || TONES.gray} ${className}`}>{children}</span>
);
export const StatusBadge = ({ status }) => {
  const key = String(status || '').toLowerCase();
  return <Badge tone={STATUS_TONE[key] || 'gray'}>{label(key)}</Badge>;
};

export const Stat = ({ icon, label: text, value, hint, tone = 'primary' }) => (
  <div className="bg-card border border-border rounded-xl p-3.5 flex items-center gap-3">
    <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${TONES[tone]}`}><Icon name={icon} size={18} /></span>
    <div className="min-w-0">
      <div className="text-lg font-semibold text-foreground leading-tight">{value ?? '—'}</div>
      <div className="text-xs text-muted-foreground truncate">{text}</div>
      {hint && <div className="text-[11px] text-muted-foreground/80 truncate">{hint}</div>}
    </div>
  </div>
);

export const Empty = ({ icon = 'Inbox', title, hint, action }) => (
  <div className="py-10 px-4 text-center">
    <span className="mx-auto w-11 h-11 rounded-full bg-muted text-muted-foreground flex items-center justify-center"><Icon name={icon} size={20} /></span>
    <p className="mt-3 text-sm font-medium text-foreground">{title}</p>
    {hint && <p className="mt-1 text-xs text-muted-foreground max-w-sm mx-auto">{hint}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Loading = ({ text = 'Loading…' }) => (
  <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
    <Icon name="Loader2" size={16} className="animate-spin" /> {text}
  </div>
);

export const Avatar = ({ name, size = 'sm' }) => (
  <span className={`${size === 'sm' ? 'w-8 h-8 text-xs' : 'w-10 h-10 text-sm'} rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0`}>
    {initials(name)}
  </span>
);

export const Person = ({ name, sub }) => (
  <div className="flex items-center gap-2.5 min-w-0">
    <Avatar name={name} />
    <div className="min-w-0">
      <div className="text-sm font-medium text-foreground truncate">{name}</div>
      {sub && <div className="text-xs text-muted-foreground truncate">{sub}</div>}
    </div>
  </div>
);

/** Plain table; columns: [{ key, label, render?, className?, align? }]. */
export const Table = ({ columns, rows, onRowClick, empty, rowKey = 'id' }) => {
  if (!rows?.length) return empty || <Empty title="Nothing here yet" />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground border-b border-border">
            {columns.map((c) => (
              <th key={c.key} className={`px-4 py-2.5 font-medium whitespace-nowrap ${c.align === 'right' ? 'text-right' : ''} ${c.className || ''}`}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r, i) => (
            <tr
              key={r[rowKey] ?? i}
              onClick={onRowClick ? () => onRowClick(r) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onKeyDown={onRowClick ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onRowClick(r)) : undefined}
              className={onRowClick ? 'hover:bg-muted/40 cursor-pointer focus:outline-none focus-visible:bg-muted/60' : ''}
            >
              {columns.map((c) => (
                <td key={c.key} className={`px-4 py-2.5 align-middle ${c.align === 'right' ? 'text-right tabular-nums' : ''} ${c.className || ''}`}>
                  {c.render ? c.render(r) : r[c.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ── Forms ─────────────────────────────────────────────────────────────────

export const inputCls =
  'w-full h-9 px-3 rounded-md border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 disabled:opacity-60';
export const textareaCls = inputCls.replace('h-9', 'min-h-[84px] py-2');

export const Field = ({ label: text, hint, children, className = '' }) => (
  <label className={`block space-y-1 ${className}`}>
    <span className="text-xs font-medium text-muted-foreground">{text}</span>
    {children}
    {hint && <span className="block text-[11px] text-muted-foreground/80">{hint}</span>}
  </label>
);

export const Input = (props) => <input {...props} className={`${inputCls} ${props.className || ''}`} />;
export const Textarea = (props) => <textarea {...props} className={`${textareaCls} ${props.className || ''}`} />;
export const Select = ({ options, placeholder, ...props }) => (
  <select {...props} className={`${inputCls} ${props.className || ''}`}>
    {placeholder !== undefined && <option value="">{placeholder}</option>}
    {options.map((o) => (typeof o === 'string'
      ? <option key={o} value={o}>{label(o)}</option>
      : <option key={o.value} value={o.value}>{o.label}</option>))}
  </select>
);
export const Toggle = ({ checked, onChange, label: text, hint }) => (
  <label className="flex items-start gap-3 cursor-pointer select-none">
    <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-border accent-[var(--color-primary)]" />
    <span>
      <span className="block text-sm text-foreground">{text}</span>
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </span>
  </label>
);

export const EmployeeSelect = ({ value, onChange, placeholder = 'Choose employee', exclude = [], allowEmpty = true }) => {
  const people = usePeople();
  return (
    <Select
      value={value || ''}
      onChange={(e) => onChange(e.target.value || null)}
      placeholder={allowEmpty ? placeholder : undefined}
      options={people.filter((p) => !exclude.includes(p.id)).map((p) => ({ value: p.id, label: `${p.name}${p.employeeCode ? ` · ${p.employeeCode}` : ''}` }))}
    />
  );
};

/** Checkbox list of employees with search. */
export const EmployeeMultiSelect = ({ value = [], onChange }) => {
  const people = usePeople();
  const [q, setQ] = useState('');
  const shown = people.filter((p) => `${p.name} ${p.employeeCode || ''} ${p.department || ''}`.toLowerCase().includes(q.toLowerCase()));
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <div className="border border-border rounded-md">
      <div className="p-2 border-b border-border flex items-center gap-2">
        <Input placeholder="Search people" value={q} onChange={(e) => setQ(e.target.value)} />
        <Btn variant="ghost" onClick={() => onChange(value.length === shown.length ? [] : shown.map((p) => p.id))}>
          {value.length === shown.length && shown.length ? 'None' : 'All'}
        </Btn>
      </div>
      <div className="max-h-56 overflow-y-auto divide-y divide-border">
        {shown.map((p) => (
          <label key={p.id} className="flex items-center gap-2.5 px-3 py-2 text-sm cursor-pointer hover:bg-muted/40">
            <input type="checkbox" checked={value.includes(p.id)} onChange={() => toggle(p.id)} className="h-4 w-4 accent-[var(--color-primary)]" />
            <span className="truncate">{p.name}</span>
            <span className="ml-auto text-xs text-muted-foreground truncate">{p.department || p.employeeCode || ''}</span>
          </label>
        ))}
        {!shown.length && <p className="px-3 py-4 text-xs text-muted-foreground">No one matches.</p>}
      </div>
    </div>
  );
};

/** Asks for an optional note, then approves or rejects. */
export const DecisionModal = ({ open, onClose, decision, title, onConfirm, busy, extra }) => {
  const [note, setNote] = useState('');
  useEffect(() => { if (open) setNote(''); }, [open]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title || (decision === 'approve' ? 'Approve request' : 'Reject request')}
      footer={(
        <>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant={decision === 'approve' ? 'primary' : 'danger'} loading={busy} onClick={() => onConfirm(note)}>
            {decision === 'approve' ? 'Approve' : 'Reject'}
          </Btn>
        </>
      )}
    >
      <div className="p-5 space-y-3">
        {extra}
        <Field label={decision === 'approve' ? 'Note (optional)' : 'Reason (shared with the employee)'}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={decision === 'approve' ? 'Anything to add?' : 'Why is this rejected?'} autoFocus />
        </Field>
      </div>
    </Modal>
  );
};

/** Yes / no confirmation. */
export const ConfirmModal = ({ open, onClose, title, message, confirmLabel = 'Confirm', danger, busy, onConfirm }) => (
  <Modal
    open={open}
    onClose={onClose}
    title={title}
    footer={(
      <>
        <Btn onClick={onClose}>Cancel</Btn>
        <Btn variant={danger ? 'danger' : 'primary'} loading={busy} onClick={onConfirm}>{confirmLabel}</Btn>
      </>
    )}
  >
    <p className="p-5 text-sm text-muted-foreground">{message}</p>
  </Modal>
);

/** Saves text as a file in the browser. */
export const downloadText = (text, filename, type = 'text/csv') => {
  const blob = new Blob([text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Shows children only to HR (or, with allowManagers, reporting managers too). */
export const HrOnly = ({ children, allowManagers = false }) => {
  const role = useHrRole();
  if (!role) return <Page title=""><Loading /></Page>;
  if (role.isHr || (allowManagers && role.isManager)) return children;
  return (
    <Page title="No access">
      <Card><Empty icon="Lock" title="This page is for HR" hint="Ask your HR team if you need something from here." /></Card>
    </Page>
  );
};

