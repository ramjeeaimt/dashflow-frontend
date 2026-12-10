import React, { useEffect, useState } from 'react';
import Icon from '../../../components/AppIcon';
import { SWATCHES } from '../constants';

export const Section = ({ title, children, action }) => (
  <div className="px-4 py-3 border-b border-border">
    {(title || action) && (
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
        {action}
      </div>
    )}
    <div className="space-y-2.5">{children}</div>
  </div>
);

export const Row = ({ label, children }) => (
  <div className="flex items-center gap-2">
    <span className="w-20 shrink-0 text-xs text-muted-foreground">{label}</span>
    <div className="flex-1 min-w-0 flex items-center gap-1.5">{children}</div>
  </div>
);

/** Number box that only commits valid numbers, so typing "1" then "14" works. */
export const NumberInput = ({ value, onChange, min, max, step = 1, suffix, className = '', ariaLabel }) => {
  const [text, setText] = useState(String(value ?? ''));
  useEffect(() => setText(String(value ?? '')), [value]);
  const commit = (raw) => {
    const n = Number(raw);
    if (raw === '' || Number.isNaN(n)) return;
    const clamped = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
    onChange(Math.round(clamped * 100) / 100);
  };
  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        type="number"
        aria-label={ariaLabel}
        value={text}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          setText(e.target.value);
          commit(e.target.value);
        }}
        onBlur={() => setText(String(value ?? ''))}
        className="w-full h-8 rounded-md border border-border bg-background px-2 pr-6 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
      {suffix && <span className="pointer-events-none absolute right-2 text-[10px] text-muted-foreground">{suffix}</span>}
    </div>
  );
};

export const Select = ({ value, onChange, options, ariaLabel, className = '' }) => (
  <select
    aria-label={ariaLabel}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className={`h-8 w-full rounded-md border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 ${className}`}
  >
    {options.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ))}
  </select>
);

/**
 * Icon toggle. `keepFocus` stops the button stealing focus (so formatting a
 * selection inside a text box being edited keeps that selection).
 */
export const IconToggle = ({ icon, label, active, onClick, keepFocus, disabled, danger }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={active}
    disabled={disabled}
    onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
    onClick={onClick}
    className={`h-8 min-w-8 px-1.5 inline-flex items-center justify-center rounded-md border text-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
      active
        ? 'border-primary/40 bg-primary/10 text-primary'
        : danger
          ? 'border-border text-destructive hover:bg-destructive/10'
          : 'border-border text-foreground hover:bg-muted'
    }`}
  >
    <Icon name={icon} size={15} />
  </button>
);

export const Segmented = ({ value, onChange, options }) => (
  <div className="flex w-full rounded-md border border-border p-0.5 bg-muted/40">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        onClick={() => onChange(o.value)}
        className={`flex-1 h-7 rounded text-xs transition-colors ${value === o.value ? 'bg-card text-foreground shadow-sm font-medium' : 'text-muted-foreground hover:text-foreground'}`}
      >
        {o.label}
      </button>
    ))}
  </div>
);

/** Colour swatches + picker + hex. `allowNone` adds a "no colour" swatch. */
export const ColorField = ({ value, onChange, allowNone, keepFocus, onPickSwatch }) => {
  const [hex, setHex] = useState(value || '');
  useEffect(() => setHex(value || ''), [value]);
  const pick = (c) => (onPickSwatch ? onPickSwatch(c) : onChange(c));
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-8 gap-1">
        {allowNone && (
          <button
            type="button"
            title="None"
            aria-label="No colour"
            onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
            onClick={() => pick(null)}
            className={`h-6 rounded border ${!value ? 'ring-2 ring-primary ring-offset-1 ring-offset-card' : 'border-border'} bg-card relative overflow-hidden`}
          >
            <span className="absolute inset-0 m-auto h-px w-[140%] -translate-x-[15%] rotate-45 bg-destructive" />
          </button>
        )}
        {SWATCHES.slice(0, allowNone ? 15 : 16).map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            aria-label={`Colour ${c}`}
            onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
            onClick={() => pick(c)}
            className={`h-6 rounded border ${String(value).toLowerCase() === c ? 'ring-2 ring-primary ring-offset-1 ring-offset-card' : 'border-border'}`}
            style={{ background: c }}
          />
        ))}
      </div>
      {!keepFocus && (
        <div className="flex items-center gap-1.5">
          <input
            type="color"
            aria-label="Custom colour"
            value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#ffffff'}
            onChange={(e) => onChange(e.target.value)}
            className="h-8 w-9 shrink-0 cursor-pointer rounded-md border border-border bg-background p-0.5"
          />
          <input
            type="text"
            aria-label="Hex colour"
            value={hex}
            placeholder="#000000"
            onChange={(e) => {
              setHex(e.target.value);
              if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(e.target.value)) onChange(e.target.value);
            }}
            className="h-8 flex-1 min-w-0 rounded-md border border-border bg-background px-2 text-xs font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
      )}
    </div>
  );
};

export const Slider = ({ value, onChange, min = 0, max = 1, step = 0.01, format }) => (
  <div className="flex items-center gap-2 w-full">
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="flex-1 accent-primary"
    />
    <span className="w-10 text-right text-[11px] tabular-nums text-muted-foreground">{format ? format(value) : value}</span>
  </div>
);
