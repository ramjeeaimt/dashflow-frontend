import React from 'react';
import { Badge, Icon, fmtDate, label } from '../ui';

export const OWNER = { hr: ['HR', 'primary'], employee: ['Employee', 'blue'], it: ['IT', 'violet'], manager: ['Manager', 'amber'] };

export const Checklist = ({ items, canToggle, onToggle, busyKey }) => (
  <ul className="divide-y divide-border">
    {items.map((i) => {
      const allowed = canToggle(i);
      return (
        <li key={i.key} className="flex items-start gap-3 py-2.5">
          <button
            type="button"
            disabled={!allowed || busyKey === i.key}
            onClick={() => onToggle(i)}
            aria-label={i.done ? `Mark "${i.label}" not done` : `Mark "${i.label}" done`}
            className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${i.done ? 'bg-primary border-primary text-primary-foreground' : 'border-border bg-card'} ${allowed ? 'hover:border-primary' : 'opacity-60 cursor-not-allowed'}`}
          >
            {busyKey === i.key ? <Icon name="Loader2" size={12} className="animate-spin" /> : i.done && <Icon name="Check" size={13} />}
          </button>
          <div className="min-w-0 flex-1">
            <div className={`text-sm ${i.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{i.label}</div>
            {i.done && i.doneByName && <div className="text-[11px] text-muted-foreground">Done by {i.doneByName} · {fmtDate(i.doneAt)}</div>}
          </div>
          <Badge tone={OWNER[i.owner]?.[1]}>{OWNER[i.owner]?.[0] || label(i.owner)}</Badge>
        </li>
      );
    })}
  </ul>
);
