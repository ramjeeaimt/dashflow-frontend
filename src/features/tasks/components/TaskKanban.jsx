import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import TaskCard from './TaskCard';
import { STATUS_COLUMNS, statusMeta } from '../taskConstants';

/**
 * Kanban board using native HTML5 drag-and-drop (no external DnD dependency,
 * which keeps the bundle lean and sidesteps the artifact CSP concerns).
 *
 * Dropping a card calls `onMove(taskId, status, order, beforeId)`; the parent
 * persists it and refreshes. The server places the card above `beforeId` (or
 * at the top); `order` is only for the optimistic redraw.
 */
const TaskKanban = ({ tasks, statuses = STATUS_COLUMNS, onTaskClick, onMove, onCreateInColumn, onCustomizeStatuses }) => {
  const [dragId, setDragId] = useState(null);
  const [overCol, setOverCol] = useState(null);

  const byStatus = (status) => tasks.filter((t) => t.status === status);

  // Dropping on a card puts the dragged card just above it; dropping on the
  // column's empty space puts it at the top. The server works out the order.
  const handleDrop = (e, status, beforeId = null) => {
    e.preventDefault();
    e.stopPropagation();
    setOverCol(null);
    const id = e.dataTransfer.getData('text/plain') || dragId;
    if (!id || id === beforeId) return;
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    const columnTasks = byStatus(status).filter((t) => t.id !== id);
    if (task.status === status && !beforeId) return; // dropped on its own column's background
    const before = beforeId ? columnTasks.find((t) => t.id === beforeId) : null;
    // Optimistic order only, so the card shows in the right place until the reload.
    const topOrder = columnTasks.length ? Math.min(...columnTasks.map((t) => t.order ?? 0)) : 0;
    const order = before ? (before.order ?? 0) - 0.5 : topOrder - 1;
    onMove(id, status, order, before ? before.id : null);
  };

  return (
    <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1">
      {statuses.map((col) => {
        const meta = statusMeta(col.key, statuses);
        const columnTasks = byStatus(col.key);
        const isOver = overCol === col.key;

        return (
          <div
            key={col.key}
            onDragOver={(e) => {
              e.preventDefault();
              setOverCol(col.key);
            }}
            onDragLeave={() => setOverCol((c) => (c === col.key ? null : c))}
            onDrop={(e) => handleDrop(e, col.key)}
            className={`flex-shrink-0 w-[272px] rounded-lg border transition-colors ${
              isOver ? 'border-primary bg-primary/[0.03]' : 'border-transparent bg-muted/40'
            }`}
          >
            <div className="flex items-center justify-between px-2.5 py-2">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                <span className="text-xs font-semibold text-foreground">{col.label}</span>
                <span className="text-xs text-muted-foreground bg-card border border-border rounded-full px-1.5">
                  {columnTasks.length}
                </span>
              </div>
              {onCreateInColumn && (
                <button
                  onClick={() => onCreateInColumn(col.key)}
                  className="p-1 text-muted-foreground hover:text-foreground hover:bg-card rounded transition-colors"
                  aria-label={`Add task to ${col.label}`}
                >
                  <Plus size={15} />
                </button>
              )}
            </div>

            <div className="px-1.5 pb-1.5 space-y-1.5 min-h-[96px] max-h-[calc(100vh-260px)] overflow-y-auto">
              {columnTasks.length === 0 ? (
                !onCreateInColumn ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">No tasks</p>
                ) : <button
                  onClick={() => onCreateInColumn(col.key)}
                  className="w-full py-6 text-xs text-muted-foreground border border-dashed border-border rounded-lg hover:border-primary/40 hover:text-foreground transition-colors"
                >
                  + Add task
                </button>
              ) : (
                columnTasks.map((task) => (
                  <div
                    key={task.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => handleDrop(e, col.key, task.id)}
                  >
                  <TaskCard
                    task={task}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', task.id);
                      e.dataTransfer.effectAllowed = 'move';
                      setDragId(task.id);
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverCol(null);
                    }}
                    onClick={onTaskClick}
                  />
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
      {onCustomizeStatuses && (
        <button
          type="button"
          onClick={onCustomizeStatuses}
          className="flex-shrink-0 w-[200px] h-12 rounded-lg border border-dashed border-border text-xs font-medium text-muted-foreground hover:border-primary/50 hover:text-foreground flex items-center justify-center gap-1.5 transition-colors"
        >
          <Plus size={14} /> Add / Edit Status
        </button>
      )}
    </div>
  );
};

export default TaskKanban;
