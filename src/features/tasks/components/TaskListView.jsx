import React, { useState, useMemo } from 'react';
import {
  ChevronRight, ChevronDown, Circle, CircleDashed, CircleDot, CheckCircle2,
  Flag, Calendar, Plus, UserPlus,
} from 'lucide-react';
import { STATUS_COLUMNS, statusMeta, priorityMeta, initials, formatDate } from '../taskConstants';

/**
 * ClickUp-style grouped list: top-level tasks grouped by status, each expandable
 * to reveal its subtasks inline, with a quick-add row per group. Columns are
 * Name / Assignee / Due / Priority to match the reference layout.
 */

const StatusIcon = ({ status, className = '' }) => {
  const common = { size: 16, className };
  if (status === 'done') return <CheckCircle2 {...common} className={`text-success ${className}`} />;
  if (status === 'in-progress') return <CircleDot {...common} className={`text-primary ${className}`} />;
  if (status === 'review') return <CircleDot {...common} className={`text-warning ${className}`} />;
  return <CircleDashed {...common} className={`text-muted-foreground ${className}`} />;
};

const TaskListView = ({
  tasks,
  statuses = STATUS_COLUMNS,
  onTaskClick,
  onQuickAdd,
  groupBy = 'status',
  employees = [],
  onBulkUpdate,
  onBulkDelete,
}) => {
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const toggleOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleGroup = (items) => {
    const ids = items.map((t) => t.id);
    const allSelected = ids.length > 0 && ids.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) ids.forEach((id) => next.delete(id));
      else ids.forEach((id) => next.add(id));
      return next;
    });
  };

  const runBulk = async (action, payload) => {
    if (!selectedIds.size || bulkBusy) return;
    setBulkBusy(true);
    try {
      const ids = [...selectedIds];
      if (action === 'delete' && onBulkDelete) await onBulkDelete(ids);
      else if (onBulkUpdate) await onBulkUpdate(ids, payload);
      setSelectedIds(new Set());
    } finally {
      setBulkBusy(false);
    }
  };

  // Build the parent → children map once; a row is "top level" when it has no
  // parent (or its parent isn't in view, so it isn't orphaned out of the list).
  const { groups, childrenOf } = useMemo(() => {
    const ids = new Set(tasks.map((t) => t.id));
    const childrenOf = new Map();
    const top = [];
    for (const t of tasks) {
      if (t.parentTaskId && ids.has(t.parentTaskId)) {
        if (!childrenOf.has(t.parentTaskId)) childrenOf.set(t.parentTaskId, []);
        childrenOf.get(t.parentTaskId).push(t);
      } else {
        top.push(t);
      }
    }

    if (groupBy === 'assignee') {
      const map = new Map();
      for (const t of top) {
        const key = t.assigneeId || '__unassigned__';
        const label = t.assigneeName || 'Unassigned';
        if (!map.has(key)) map.set(key, { key, label, meta: statusMeta('in-progress'), items: [], statusForAdd: 'todo' });
        map.get(key).items.push(t);
      }
      return { groups: [...map.values()].sort((a, b) => a.label.localeCompare(b.label)), childrenOf };
    }

    if (groupBy === 'priority') {
      const order = ['urgent', 'high', 'medium', 'low'];
      const groups = order.map((p) => ({
        key: p,
        label: priorityMeta(p).label,
        meta: { badge: priorityMeta(p).badge },
        items: top.filter((t) => (t.priority || 'medium') === p),
        statusForAdd: 'todo',
      }));
      return { groups, childrenOf };
    }

    if (groupBy === 'project') {
      const map = new Map();
      for (const t of top) {
        const key = t.projectId || '__none__';
        const label = t.projectName || 'No Project';
        if (!map.has(key)) map.set(key, { key, label, meta: statusMeta('todo'), items: [], statusForAdd: 'todo' });
        map.get(key).items.push(t);
      }
      return { groups: [...map.values()].sort((a, b) => a.label.localeCompare(b.label)), childrenOf };
    }

    const groups = statuses.map((col) => ({
      key: col.key,
      label: col.label,
      meta: statusMeta(col.key, statuses),
      items: top.filter((t) => t.status === col.key),
      statusForAdd: col.key,
    }));
    return { groups, childrenOf };
  }, [tasks, groupBy]);

  return (
    <div className="space-y-3 pb-14">
      {groups.map((g) => (
        <StatusGroup
          key={g.key}
          status={g.statusForAdd}
          label={g.label}
          meta={g.meta}
          items={g.items}
          childrenOf={childrenOf}
          onTaskClick={onTaskClick}
          onQuickAdd={groupBy === 'status' ? onQuickAdd : undefined}
          selectedIds={selectedIds}
          onToggleOne={toggleOne}
          onToggleGroup={() => toggleGroup(g.items)}
        />
      ))}

      {selectedIds.size > 0 && (onBulkUpdate || onBulkDelete) && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 shadow-xl">
          <span className="text-xs font-semibold text-foreground">{selectedIds.size} selected</span>
          <select
            disabled={bulkBusy}
            defaultValue=""
            onChange={(e) => { if (e.target.value) runBulk('update', { status: e.target.value }); e.target.value = ''; }}
            className="h-7 px-2 rounded border border-border bg-background text-xs"
          >
            <option value="">Move status…</option>
            {statuses.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          <select
            disabled={bulkBusy}
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) runBulk('update', { assigneeId: e.target.value === '__unassign__' ? null : e.target.value });
              e.target.value = '';
            }}
            className="h-7 px-2 rounded border border-border bg-background text-xs"
          >
            <option value="">Assign employee…</option>
            <option value="__unassign__">Unassigned</option>
            {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.name}</option>)}
          </select>
          <select
            disabled={bulkBusy}
            defaultValue=""
            onChange={(e) => { if (e.target.value) runBulk('update', { priority: e.target.value }); e.target.value = ''; }}
            className="h-7 px-2 rounded border border-border bg-background text-xs"
          >
            <option value="">Priority…</option>
            {['urgent', 'high', 'medium', 'low'].map((p) => <option key={p} value={p} className="capitalize">{p}</option>)}
          </select>
          {onBulkDelete && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => runBulk('delete')}
              className="h-7 px-2.5 rounded bg-error/10 text-error text-xs font-medium hover:bg-error/20"
            >
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
};

const StatusGroup = ({ status, label, meta, items, childrenOf, onTaskClick, onQuickAdd, selectedIds, onToggleOne, onToggleGroup }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving) return;
    if (!draft.trim()) {
      setAdding(false);
      return;
    }
    setSaving(true);
    const ok = await onQuickAdd({ title: draft.trim(), status });
    setSaving(false);
    // Keep what was typed if the save failed, so nothing is lost.
    if (ok !== false) setDraft('');
  };

  return (
    <div>
      {/* Group header — colored status pill + count */}
      <div className="flex items-center gap-2 mb-1.5">
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="p-0.5 text-muted-foreground hover:text-foreground rounded transition-colors"
          aria-label={collapsed ? 'Expand' : 'Collapse'}
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
        </button>
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold uppercase tracking-wide ${meta.badge}`}>
          {label}
        </span>
        <span className="text-sm text-muted-foreground">{items.length}</span>
      </div>

      {!collapsed && (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          {/* Column header */}
          <div className="hidden md:grid grid-cols-[24px_1fr_130px_120px_110px] gap-2 px-4 py-2 border-b border-border bg-muted/30 items-center">
            <input
              type="checkbox"
              checked={items.length > 0 && items.every((t) => selectedIds.has(t.id))}
              onChange={onToggleGroup}
              className="rounded border-border accent-primary cursor-pointer"
              aria-label={`Select all in ${label}`}
            />
            <span className="text-xs font-medium text-muted-foreground">Name</span>
            <span className="text-xs font-medium text-muted-foreground">Assignee</span>
            <span className="text-xs font-medium text-muted-foreground">Due date</span>
            <span className="text-xs font-medium text-muted-foreground">Priority</span>
          </div>

          <div className="divide-y divide-border">
            {items.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                depth={0}
                childrenOf={childrenOf}
                onTaskClick={onTaskClick}
                selectedIds={selectedIds}
                onToggleOne={onToggleOne}
              />
            ))}

            {items.length === 0 && !adding && (
              <div className="px-4 py-3 text-sm text-muted-foreground">No tasks</div>
            )}

            {/* Inline quick add */}
            {onQuickAdd && (
              adding ? (
                <div className="px-4 py-2.5 flex items-center gap-2 bg-muted/20">
                  <StatusIcon status={status} />
                  <input
                    autoFocus
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submit();
                      if (e.key === 'Escape') { setAdding(false); setDraft(''); }
                    }}
                    onBlur={submit}
                    disabled={saving}
                    placeholder="Task name, then Enter…"
                    className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
                  />
                </div>
              ) : (
                <button
                  onClick={() => setAdding(true)}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors"
                >
                  <Plus size={15} />
                  Add Task
                </button>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const TaskRow = ({ task, depth, childrenOf, onTaskClick, selectedIds, onToggleOne }) => {
  const [expanded, setExpanded] = useState(false);
  const children = childrenOf.get(task.id) || [];
  const hasChildren = children.length > 0;
  const priority = priorityMeta(task.priority);
  const doneChildren = children.filter((c) => c.status === 'done').length;

  return (
    <>
      <div
        onClick={() => onTaskClick(task)}
        className="grid grid-cols-[1fr_auto] md:grid-cols-[24px_1fr_130px_120px_110px] gap-2 px-4 py-2.5 items-center hover:bg-muted/40 transition-colors cursor-pointer group"
        style={{ paddingLeft: depth ? `${16 + depth * 24}px` : undefined }}
      >
        <input
          type="checkbox"
          checked={selectedIds?.has(task.id) || false}
          onClick={(e) => e.stopPropagation()}
          onChange={() => onToggleOne?.(task.id)}
          className="hidden md:block rounded border-border accent-primary cursor-pointer"
          aria-label={`Select ${task.title}`}
        />
        {/* Name cell */}
        <div className="flex items-center gap-1.5 min-w-0">
          {hasChildren ? (
            <button
              onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
              className="p-0.5 text-muted-foreground hover:text-foreground rounded shrink-0"
              aria-label={expanded ? 'Collapse subtasks' : 'Expand subtasks'}
            >
              {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : (
            <span className="w-[18px] shrink-0" />
          )}
          <StatusIcon status={task.status} className="shrink-0" />
          <span className={`text-sm truncate ${task.status === 'done' ? 'text-muted-foreground line-through' : 'text-foreground'}`}>
            {task.title}
          </span>
          {hasChildren && (
            <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground shrink-0 ml-1" title="Subtasks">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3v18h18" /><path d="M7 12h10M7 17h6" /></svg>
              {doneChildren}/{children.length}
            </span>
          )}
          {task.tags?.slice(0, 2).map((tag) => (
            <span key={tag} className="hidden lg:inline px-1.5 py-0.5 rounded text-[10px] bg-muted text-muted-foreground shrink-0">{tag}</span>
          ))}
        </div>

        {/* Assignee */}
        <div className="hidden md:flex items-center">
          {task.assigneeName ? (
            <span
              title={task.assigneeName}
              className="w-7 h-7 rounded-full bg-muted overflow-hidden flex items-center justify-center text-[10px] font-medium text-muted-foreground"
            >
              {task.assigneeAvatar ? (
                <img src={task.assigneeAvatar} alt={task.assigneeName} className="w-full h-full object-cover" />
              ) : (
                initials(task.assigneeName)
              )}
            </span>
          ) : (
            <span className="w-7 h-7 rounded-full border border-dashed border-border flex items-center justify-center text-muted-foreground/50">
              <UserPlus size={13} />
            </span>
          )}
        </div>

        {/* Due date */}
        <div className="hidden md:flex items-center text-sm">
          {task.deadline ? (
            <span className={`inline-flex items-center gap-1 ${task.isOverdue ? 'text-error' : 'text-muted-foreground'}`}>
              <Calendar size={13} />
              {formatDate(task.deadline)}
            </span>
          ) : (
            <span className="text-muted-foreground/40"><Calendar size={15} /></span>
          )}
        </div>

        {/* Priority */}
        <div className="flex items-center justify-end md:justify-start">
          {task.priority && task.priority !== 'medium' ? (
            <span className={`inline-flex items-center gap-1 text-xs font-medium ${task.priority === 'urgent' || task.priority === 'high' ? 'text-error' : 'text-muted-foreground'}`}>
              <Flag size={13} className="fill-current" />
              <span className="hidden md:inline capitalize">{priority.label}</span>
            </span>
          ) : (
            <Flag size={15} className="text-muted-foreground/30" />
          )}
        </div>
      </div>

      {/* Nested subtasks */}
      {expanded && children.map((child) => (
        <TaskRow
          key={child.id}
          task={child}
          depth={depth + 1}
          childrenOf={childrenOf}
          onTaskClick={onTaskClick}
          selectedIds={selectedIds}
          onToggleOne={onToggleOne}
        />
      ))}
    </>
  );
};

export default TaskListView;
