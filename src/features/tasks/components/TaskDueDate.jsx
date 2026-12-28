import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronUp, ChevronDown, X } from 'lucide-react';
import { formatDate } from '../taskConstants';

const dateValue = (value) => (value ? String(value).slice(0, 10) : '');

const toIso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const todayIso = () => toIso(new Date());

const addDaysToDate = (d, days) => {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  return next;
};

const shortDay = (d) => d.toLocaleDateString('en-US', { weekday: 'short' });
const shortDayMonth = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const buildPresets = () => {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dow = base.getDay(); // 0=Sun..6=Sat
  const daysToSat = dow === 6 ? 7 : 6 - dow;
  const daysToNextMon = dow === 0 ? 1 : 8 - dow;
  const thisWeekend = addDaysToDate(base, daysToSat);
  const nextWeek = addDaysToDate(base, daysToNextMon);
  const nextWeekend = addDaysToDate(thisWeekend, 7);
  const twoWeeks = addDaysToDate(nextWeek, 7);
  const fourWeeks = addDaysToDate(nextWeek, 21);

  return [
    { label: 'Today', hint: shortDay(base), value: toIso(base) },
    { label: 'Tomorrow', hint: shortDay(addDaysToDate(base, 1)), value: toIso(addDaysToDate(base, 1)) },
    { label: 'This weekend', hint: shortDay(thisWeekend), value: toIso(thisWeekend) },
    { label: 'Next week', hint: shortDayMonth(nextWeek), value: toIso(nextWeek) },
    { label: 'Next weekend', hint: shortDayMonth(nextWeekend), value: toIso(nextWeekend) },
    { label: '2 weeks', hint: shortDayMonth(twoWeeks), value: toIso(twoWeeks) },
    { label: '4 weeks', hint: shortDayMonth(fourWeeks), value: toIso(fourWeeks) },
  ];
};

const DAYS_HEADER = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export default function TaskDueDate({ task, onUpdate }) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState('');
  const [due, setDue] = useState('');
  const [activeField, setActiveField] = useState('due');
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [saving, setSaving] = useState(false);
  const canEdit = task.canEdit && onUpdate;
  const rangeInvalid = Boolean(start && due && start > due);
  const today = todayIso();

  const presets = useMemo(() => (open ? buildPresets() : []), [open]);

  const calendarDays = useMemo(() => {
    const first = new Date(viewMonth.year, viewMonth.month, 1);
    const startOffset = first.getDay();
    const gridStart = new Date(viewMonth.year, viewMonth.month, 1 - startOffset);
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = addDaysToDate(gridStart, i);
      cells.push({
        iso: toIso(d),
        day: d.getDate(),
        inMonth: d.getMonth() === viewMonth.month,
      });
    }
    return cells;
  }, [viewMonth]);

  const monthLabel = new Date(viewMonth.year, viewMonth.month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta) => {
    setViewMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const applyValue = (iso) => {
    if (activeField === 'start') {
      setStart(iso);
      if (!due || iso > due) setActiveField('due');
    } else {
      setDue(iso);
    }
    const [y, m] = iso.split('-').map(Number);
    if (y && m) setViewMonth({ year: y, month: m - 1 });
  };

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
            const s = dateValue(task.startDate);
            const d = dateValue(task.deadline);
            setStart(s);
            setDue(d);
            setActiveField('due');
            const seed = d || s || todayIso();
            const [y, m] = seed.split('-').map(Number);
            setViewMonth({ year: y, month: m - 1 });
            setOpen(true);
          }}
          className="rounded-md px-1.5 py-1 -ml-1.5 hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary"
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
            }}
          >
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby={`task-date-${task.id}`}
              className="w-full max-w-[520px] rounded-xl border border-border bg-card shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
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
              {/* Top Start / Due input bar */}
              <div className="flex items-center gap-2 p-2.5 border-b border-border bg-muted/20">
                <button
                  type="button"
                  onClick={() => setActiveField('start')}
                  className={`flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs text-left transition-colors ${
                    activeField === 'start'
                      ? 'border-primary bg-background text-foreground ring-1 ring-primary/30'
                      : 'border-border bg-background/60 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Calendar size={14} className="shrink-0" />
                  <span className={start ? 'text-foreground font-medium' : ''}>
                    {start ? formatDate(start) : 'Start date'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveField('due')}
                  className={`flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs text-left transition-colors ${
                    activeField === 'due'
                      ? 'border-primary bg-background text-foreground ring-1 ring-primary/30'
                      : 'border-border bg-background/60 text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Calendar size={14} className="shrink-0" />
                  <span className={due ? 'text-foreground font-medium' : ''}>
                    {due ? formatDate(due) : 'Due date'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={close}
                  aria-label="Close task dates"
                  className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted shrink-0"
                >
                  <X size={15} />
                </button>
              </div>

              <h3 id={`task-date-${task.id}`} className="sr-only">
                Task dates for {task.title}
              </h3>

              {/* Two-column body: presets left, calendar right */}
              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr]">
                {/* Quick presets */}
                <div className="p-2 border-b sm:border-b-0 sm:border-r border-border space-y-0.5">
                  {presets.map((p) => {
                    const selected =
                      (activeField === 'start' ? start : due) === p.value;
                    return (
                      <button
                        key={p.label}
                        type="button"
                        disabled={saving}
                        onClick={() => applyValue(p.value)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-colors ${
                          selected
                            ? 'bg-primary/10 text-primary font-medium'
                            : 'text-foreground hover:bg-muted'
                        }`}
                      >
                        <span>{p.label}</span>
                        <span className="text-[11px] text-muted-foreground">{p.hint}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Month calendar */}
                <div className="p-3">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-semibold text-foreground">{monthLabel}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const now = new Date();
                          setViewMonth({ year: now.getFullYear(), month: now.getMonth() });
                        }}
                        className="px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground rounded hover:bg-muted"
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => shiftMonth(-1)}
                        aria-label="Previous month"
                        className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-muted"
                      >
                        <ChevronUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => shiftMonth(1)}
                        aria-label="Next month"
                        className="p-1 text-muted-foreground hover:text-foreground rounded hover:bg-muted"
                      >
                        <ChevronDown size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-y-1 text-center mb-1">
                    {DAYS_HEADER.map((d) => (
                      <span key={d} className="text-[11px] font-medium text-muted-foreground py-0.5">
                        {d}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-y-0.5 text-center">
                    {calendarDays.map((cell) => {
                      const isToday = cell.iso === today;
                      const isStart = start && cell.iso === start;
                      const isDue = due && cell.iso === due;
                      const inRange = start && due && cell.iso > start && cell.iso < due;
                      const selected = isStart || isDue;
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          disabled={saving}
                          onClick={() => applyValue(cell.iso)}
                          className={`h-8 w-8 mx-auto rounded-full text-xs flex items-center justify-center transition-colors ${
                            selected
                              ? 'bg-primary text-primary-foreground font-semibold'
                              : isToday
                              ? 'bg-error/90 text-white font-semibold'
                              : inRange
                              ? 'bg-primary/15 text-foreground rounded-none w-full'
                              : cell.inMonth
                              ? 'text-foreground hover:bg-muted'
                              : 'text-muted-foreground/50 hover:bg-muted/60'
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {rangeInvalid && (
                <p role="alert" className="px-3 py-1.5 text-xs text-error bg-error/10 border-t border-border">
                  Due date must be on or after the start date.
                </p>
              )}

              {/* Footer */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-border bg-muted/20">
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
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={close}
                    className="h-7 px-3 rounded-md border border-border bg-background text-xs text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || rangeInvalid}
                    className="h-7 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50"
                  >
                    {saving ? 'Saving…' : 'Save dates'}
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </>
  );
}
