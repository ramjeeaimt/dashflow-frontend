import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, X } from 'lucide-react';
import { formatDate } from '../taskConstants';

const dateValue = (value) => (value ? String(value).slice(0, 10) : '');
const addDays = (value, days) => {
  const base = value ? new Date(`${value}T12:00:00`) : new Date();
  base.setDate(base.getDate() + days);
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
};

export default function TaskDueDate({ task, onUpdate }) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState('');
  const [due, setDue] = useState('');
  const [saving, setSaving] = useState(false);
  const canEdit = task.canEdit && onUpdate;
  const rangeInvalid = start && due && start > due;

  const close = () => {
    if (!saving) setOpen(false);
  };
  const label = (
    <span
      className={`inline-flex items-center gap-1.5 text-xs ${task.isOverdue ? 'text-error' : 'text-muted-foreground'}`}
    >
      <Calendar size={14} className="shrink-0" />
      {task.deadline ? formatDate(task.deadline) : 'Set date'}
    </span>
  );

  return (
    <>
      {canEdit ? (
        <button
          type="button"
          title={`${task.deadline ? 'Change or extend' : 'Set'} due date for ${task.title}`}
          aria-label={`${task.deadline ? 'Change or extend' : 'Set'} due date for ${task.title}`}
          onClick={(e) => {
            e.stopPropagation();
            setStart(dateValue(task.startDate));
            setDue(dateValue(task.deadline));
            setOpen(true);
          }}
          className="rounded-md px-2 py-1.5 -ml-2 hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary"
        >
          {label}
        </button>
      ) : (
        <span title="Only the task creator or a manager can change dates">
          {task.deadline ? label : <span className="text-xs text-muted-foreground">No due date</span>}
        </span>
      )}
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4"
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) close();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') close();
              if (e.key === 'Tab') {
                const controls = [
                  ...e.currentTarget.querySelectorAll('button:not(:disabled), input:not(:disabled)'),
                ];
                const first = controls[0];
                const last = controls[controls.length - 1];
                if (e.shiftKey && document.activeElement === first) {
                  e.preventDefault();
                  last?.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                  e.preventDefault();
                  first?.focus();
                }
              }
            }}
          >
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby={`task-date-${task.id}`}
              className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 shadow-xl space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (rangeInvalid || saving) return;
                setSaving(true);
                try {
                  const ok = await onUpdate(task.id, { startDate: start || null, deadline: due || null });
                  if (ok !== false) setOpen(false);
                } finally {
                  setSaving(false);
                }
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 id={`task-date-${task.id}`} className="text-base font-semibold text-foreground">
                    Task dates
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 break-words">{task.title}</p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={close}
                  aria-label="Close task dates"
                  className="p-1 rounded hover:bg-muted"
                >
                  <X size={16} />
                </button>
              </div>
              <label className="block text-xs font-medium text-muted-foreground">
                Start date
                <input
                  autoFocus
                  type="date"
                  value={start}
                  disabled={saving}
                  onChange={(e) => setStart(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <label className="block text-xs font-medium text-muted-foreground">
                Due date
                <input
                  type="date"
                  value={due}
                  min={start || undefined}
                  disabled={saving}
                  onChange={(e) => setDue(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </label>
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">Extend due date</p>
                <div className="flex gap-2">
                  {[1, 3, 7].map((days) => (
                    <button
                      key={days}
                      type="button"
                      disabled={saving}
                      onClick={() => setDue(addDays(due, days))}
                      className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
                    >
                      +{days} {days === 1 ? 'day' : 'days'}
                    </button>
                  ))}
                </div>
              </div>
              {rangeInvalid && (
                <p role="alert" className="text-xs text-error">
                  Due date must be on or after the start date.
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setStart('');
                    setDue('');
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Clear dates
                </button>
                <button
                  type="submit"
                  disabled={saving || rangeInvalid}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save dates'}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </>
  );
}
