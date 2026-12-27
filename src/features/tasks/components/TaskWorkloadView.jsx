import React, { useMemo } from 'react';
import { Plus, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { initials, priorityMeta, statusMeta, formatDate } from '../taskConstants';

/**
 * ClickUp / Monday.com-style Employee Workload view:
 * Groups top-level tasks by assignee so managers and teammates can see
 * who is overloaded, who has overdue items, and add tasks straight to someone.
 */
const TaskWorkloadView = ({ tasks, employees, onTaskClick, onQuickAddForEmployee }) => {
  const buckets = useMemo(() => {
    const map = new Map();
    for (const emp of employees) {
      map.set(emp.id, { id: emp.id, name: emp.name, tasks: [] });
    }
    const unassigned = { id: '__unassigned__', name: 'Unassigned', tasks: [] };

    for (const t of tasks) {
      if (t.assigneeId && map.has(t.assigneeId)) {
        map.get(t.assigneeId).tasks.push(t);
      } else if (t.assigneeId) {
        map.set(t.assigneeId, { id: t.assigneeId, name: t.assigneeName || 'Teammate', tasks: [t] });
      } else {
        unassigned.tasks.push(t);
      }
    }

    const list = [...map.values()].sort((a, b) => b.tasks.length - a.tasks.length || a.name.localeCompare(b.name));
    if (unassigned.tasks.length > 0) list.push(unassigned);
    return list;
  }, [tasks, employees]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {buckets.map((b) => {
        const total = b.tasks.length;
        const done = b.tasks.filter((t) => t.status === 'done').length;
        const active = total - done;
        const overdue = b.tasks.filter((t) => t.isOverdue && t.status !== 'done').length;
        const pct = total ? Math.round((done / total) * 100) : 0;

        return (
          <div key={b.id} className="bg-card border border-border rounded-xl flex flex-col overflow-hidden">
            <div className="p-3.5 border-b border-border flex items-center justify-between gap-2 bg-muted/20">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                  {b.id === '__unassigned__' ? '?' : initials(b.name)}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">{b.name}</p>
                  <p className="text-[11px] text-muted-foreground flex items-center gap-2">
                    <span>{active} active</span>
                    <span>·</span>
                    <span className="text-success inline-flex items-center gap-0.5">
                      <CheckCircle2 size={11} /> {done} done
                    </span>
                    {overdue > 0 && (
                      <>
                        <span>·</span>
                        <span className="text-error inline-flex items-center gap-0.5 font-medium">
                          <AlertTriangle size={11} /> {overdue} overdue
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>
              {onQuickAddForEmployee && b.id !== '__unassigned__' && (
                <button
                  type="button"
                  onClick={() => onQuickAddForEmployee(b.id)}
                  className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  title={`Assign new task to ${b.name}`}
                >
                  <Plus size={15} />
                </button>
              )}
            </div>

            {/* Completion bar */}
            <div className="h-1 bg-muted">
              <div className="h-full bg-success transition-all" style={{ width: `${pct}%` }} />
            </div>

            <div className="p-2 space-y-1 max-h-64 overflow-y-auto flex-1">
              {b.tasks.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">No tasks assigned</p>
              ) : (
                b.tasks.map((t) => {
                  const s = statusMeta(t.status);
                  const p = priorityMeta(t.priority);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onTaskClick(t)}
                      className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-muted/50 transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${s.dot}`} />
                        <span className={`text-xs truncate ${t.status === 'done' ? 'line-through text-muted-foreground' : 'text-foreground font-medium'}`}>
                          {t.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {t.deadline && (
                          <span className={`text-[10px] inline-flex items-center gap-0.5 ${t.isOverdue && t.status !== 'done' ? 'text-error font-medium' : 'text-muted-foreground'}`}>
                            <Clock size={10} /> {formatDate(t.deadline)}
                          </span>
                        )}
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${p.badge}`}>
                          {p.label}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default TaskWorkloadView;
