import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, ArrowUp, ArrowDown, RotateCcw } from 'lucide-react';
import { STATUS_COLUMNS, STATUS_COLOR_PRESETS, toStatusSlug } from '../taskConstants';

/**
 * ClickUp-style Custom Statuses modal:
 * Lets teams rename any status column, pick its badge color, add new custom
 * statuses (e.g. "Blocked", "QA Testing", "Client Review"), reorder, or reset.
 */
const StatusManagerModal = ({ open, statuses, onClose, onSave }) => {
  const [items, setItems] = useState(statuses || STATUS_COLUMNS);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('purple');

  useEffect(() => {
    if (open) setItems(statuses || STATUS_COLUMNS);
  }, [open, statuses]);

  if (!open) return null;

  const updateItem = (idx, patch) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const move = (idx, dir) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  };

  const remove = (idx) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const add = () => {
    const label = newName.trim();
    if (!label) return;
    let key = toStatusSlug(label);
    if (items.some((it) => it.key === key)) key = `${key}-${Date.now().toString().slice(-4)}`;
    setItems((prev) => [...prev, { key, label, color: newColor }]);
    setNewName('');
  };

  const save = () => {
    const cleaned = items.map((it) => ({ ...it, label: it.label.trim() || it.key }));
    onSave(cleaned);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-xl border border-border bg-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Customize Task Statuses</h2>
            <p className="text-xs text-muted-foreground">Rename, recolor, reorder, or add custom ClickUp-style statuses.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-muted-foreground hover:text-foreground rounded">
            <X size={16} />
          </button>
        </div>

        <div className="p-4 space-y-2.5 max-h-[55vh] overflow-y-auto">
          {items.map((st, idx) => {
            const preset = STATUS_COLOR_PRESETS[st.color] || STATUS_COLOR_PRESETS.slate;
            const lockedKey = st.key === 'todo' || st.key === 'done';
            return (
              <div key={st.key} className="flex items-center gap-2 rounded-lg border border-border bg-background p-2">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${preset.dot}`} />
                <input
                  value={st.label}
                  onChange={(e) => updateItem(idx, { label: e.target.value })}
                  className="flex-1 h-7 px-2 rounded border border-border bg-card text-xs font-medium text-foreground outline-none focus:border-primary"
                />
                <select
                  value={st.color || 'slate'}
                  onChange={(e) => updateItem(idx, { color: e.target.value })}
                  className="h-7 px-2 rounded border border-border bg-card text-xs text-foreground"
                >
                  {Object.entries(STATUS_COLOR_PRESETS).map(([ck, cv]) => (
                    <option key={ck} value={ck}>{cv.label}</option>
                  ))}
                </select>
                <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30">
                  <ArrowUp size={13} />
                </button>
                <button type="button" onClick={() => move(idx, 1)} disabled={idx === items.length - 1} className="p-1 text-muted-foreground hover:text-foreground disabled:opacity-30">
                  <ArrowDown size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => remove(idx)}
                  disabled={lockedKey}
                  title={lockedKey ? 'Core status can be renamed but not deleted' : 'Remove status'}
                  className="p-1 text-muted-foreground hover:text-error disabled:opacity-25"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}

          <div className="pt-2 border-t border-border flex items-center gap-2">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
              placeholder="New status name (e.g. Client Review, Blocked)…"
              className="flex-1 h-8 px-2.5 rounded-md border border-border bg-background text-xs outline-none focus:border-primary"
            />
            <select
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="h-8 px-2 rounded-md border border-border bg-background text-xs"
            >
              {Object.entries(STATUS_COLOR_PRESETS).map(([ck, cv]) => (
                <option key={ck} value={ck}>{cv.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={add}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-muted text-xs font-medium text-foreground hover:bg-muted/80"
            >
              <Plus size={13} /> Add
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-muted/20">
          <button
            type="button"
            onClick={() => setItems(STATUS_COLUMNS)}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <RotateCcw size={13} /> Reset defaults
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="h-8 px-3 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted">
              Cancel
            </button>
            <button type="button" onClick={save} className="h-8 px-3.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90">
              Save statuses
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StatusManagerModal;
