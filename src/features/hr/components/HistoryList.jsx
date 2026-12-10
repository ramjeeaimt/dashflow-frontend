import React from 'react';
import { Empty, Icon, fmtDate, label, money } from '../ui';

const META = {
  salary_revision: { icon: 'TrendingUp', title: 'Salary revised', tone: 'text-emerald-600' },
  promotion: { icon: 'Award', title: 'Promoted', tone: 'text-violet-600' },
  transfer: { icon: 'ArrowRightLeft', title: 'Transferred', tone: 'text-sky-600' },
  confirmation: { icon: 'BadgeCheck', title: 'Employment confirmed', tone: 'text-emerald-600' },
  probation_extension: { icon: 'CalendarClock', title: 'Probation extended', tone: 'text-amber-600' },
  manager_change: { icon: 'Users', title: 'Reporting manager changed', tone: 'text-muted-foreground' },
};

const show = (k, v) => {
  if (v === null || v === undefined || v === '') return '—';
  if (k === 'salary') return money(v);
  if (k === 'changePercent') return `${v > 0 ? '+' : ''}${v}%`;
  if (/date/i.test(k)) return fmtDate(v);
  return label(String(v));
};

/** Timeline of career events (revisions, promotions, transfers…). */
export const HistoryList = ({ rows }) => {
  if (!rows?.length) return <Empty icon="History" title="No changes recorded yet" hint="Salary revisions, promotions, transfers and confirmations appear here." />;
  return (
    <ol className="relative border-l border-border ml-3 space-y-5">
      {rows.map((h) => {
        const m = META[h.type] || { icon: 'Dot', title: label(h.type), tone: '' };
        const keys = [...new Set([...Object.keys(h.after || {}), ...Object.keys(h.before || {})])].filter((k) => k !== 'changePercent');
        return (
          <li key={h.id} className="ml-5">
            <span className={`absolute -left-3 w-6 h-6 rounded-full bg-card border border-border flex items-center justify-center ${m.tone}`}><Icon name={m.icon} size={13} /></span>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-sm font-medium text-foreground">{m.title}</span>
              <span className="text-xs text-muted-foreground">from {fmtDate(h.effectiveDate)}</span>
              {h.after?.changePercent !== undefined && <span className="text-xs font-semibold text-emerald-600">{show('changePercent', h.after.changePercent)}</span>}
            </div>
            {keys.length > 0 && (
              <div className="mt-1 text-xs text-muted-foreground space-y-0.5">
                {keys.map((k) => (
                  <div key={k}>{label(k)}: {show(k, h.before?.[k])} <Icon name="ArrowRight" size={11} className="inline mx-0.5" /> <span className="text-foreground">{show(k, h.after?.[k])}</span></div>
                ))}
              </div>
            )}
            {h.note && <p className="mt-1 text-xs text-muted-foreground italic">“{h.note}”</p>}
            {h.createdByName && <p className="mt-0.5 text-[11px] text-muted-foreground/80">by {h.createdByName}</p>}
          </li>
        );
      })}
    </ol>
  );
};

export default HistoryList;
