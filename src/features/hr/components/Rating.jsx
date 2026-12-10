import React from 'react';

export const Stars = ({ value }) => (value == null ? <span className="text-muted-foreground">—</span> : (
  <span className="inline-flex items-center gap-1 tabular-nums"><span className="text-amber-500" aria-hidden>★</span>{Number(value).toFixed(1)}</span>
));

export const RatingPicker = ({ value, onChange, name = 'Rating' }) => (
  <div role="radiogroup" aria-label={name} className="flex gap-1">
    {[1, 2, 3, 4, 5].map((n) => (
      <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} of 5`} onClick={() => onChange(n)}
        className={`w-9 h-9 rounded-md border text-sm font-semibold transition-colors ${value >= n ? 'bg-amber-500/15 border-amber-500/50 text-amber-700 dark:text-amber-300' : 'border-border text-muted-foreground hover:border-amber-500/50'}`}>{n}</button>
    ))}
  </div>
);
export const RATING_TEXT = { 1: 'Needs improvement', 2: 'Below expectations', 3: 'Meets expectations', 4: 'Exceeds expectations', 5: 'Outstanding' };
