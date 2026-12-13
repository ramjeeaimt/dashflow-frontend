import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  LayoutGrid, List as ListIcon, Calendar as CalendarIcon, Plus, Search, CheckSquare,
} from 'lucide-react';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import useAuthStore from '../../../store/useAuthStore';
import { taskService } from '../../../services/task.service';
import { projectService } from '../../../services/project.service';
import { employeeService } from '../../../services/employee.service';
import hr from '../../../services/hr.service';
import TaskKanban from '../components/TaskKanban';
import TaskListView from '../components/TaskListView';
import TaskCalendar from '../components/TaskCalendar';
import TaskFormModal from '../components/TaskFormModal';
import { apiError } from '../taskConstants';
import TaskDetailDrawer from '../components/TaskDetailDrawer';
import { PageSkeleton } from '../../../components/ui/Skeleton';

const VIEWS = [
  { key: 'board', label: 'Board', icon: LayoutGrid },
  { key: 'list', label: 'List', icon: ListIcon },
  { key: 'calendar', label: 'Calendar', icon: CalendarIcon },
];

const PRIVILEGED = ['admin', 'super admin', 'owner', 'manager', 'cto', 'hr'];

const TaskBoardPage = () => {
  const { user, can } = useAuthStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [view, setView] = useState('board');
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [mineOnly, setMineOnly] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [defaultStatus, setDefaultStatus] = useState('todo');
  const [searchParams, setSearchParams] = useSearchParams();
  // ?task=<id> (from a notification) opens that task's drawer.
  const openTaskId = searchParams.get('task');
  const setOpenTaskId = useCallback(
    (id) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (id) next.set('task', id);
          else next.delete('task');
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  // Creating needs `create task` on the role (same rule the API applies).
  const canCreate = Boolean(can?.('create', 'task'));

  const canManage = useMemo(() => {
    const roles = (user?.roles || []).map((r) => String(r.name || r).toLowerCase());
    return roles.some((r) => PRIVILEGED.includes(r));
  }, [user]);

  const loadTasks = useCallback(async () => {
    try {
      const data = await taskService.list({ projectId: projectFilter || undefined });
      setTasks(data);
    } catch (err) {
      toast.error(apiError(err, 'Could not load tasks.'));
    }
  }, [projectFilter]);

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      if (!user?.company?.id) return;
      setLoading(true);
      const [taskList, projList, empList] = await Promise.allSettled([
        taskService.list(),
        projectService.getAll(user.company.id),
        employeeService.getAll(user.company.id),
      ]);
      if (cancelled) return;
      if (taskList.status === 'fulfilled') setTasks(taskList.value);
      else toast.error(apiError(taskList.reason, 'Could not load tasks.'));
      if (projList.status === 'fulfilled') setProjects(projList.value || []);
      let people = empList.status === 'fulfilled'
        ? (empList.value || []).map((e) => ({
            id: e.id,
            name: `${e.user?.firstName || ''} ${e.user?.lastName || ''}`.trim() || 'Unnamed',
          }))
        : [];
      // Employees can't read the full employee list; the company directory
      // (org chart) still lets them pick a teammate or themselves.
      if (!people.length) {
        try {
          people = (await hr.team.orgChart()).map((p) => ({ id: p.id, name: p.name || 'Unnamed' }));
        } catch {
          people = [];
        }
      }
      if (cancelled) return;
      setEmployees(people.sort((a, b) => a.name.localeCompare(b.name)));
      setLoading(false);
    };
    boot();
    return () => {
      cancelled = true;
    };
  }, [user?.company?.id]);

  // Re-fetch when the project filter changes (server-side filter).
  useEffect(() => {
    if (!loading) loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectFilter]);

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (search && !`${t.title} ${t.description || ''}`.toLowerCase().includes(search.toLowerCase()))
        return false;
      if (assigneeFilter && t.assigneeId !== assigneeFilter) return false;
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (mineOnly && !t.isMine) return false;
      return true;
    });
  }, [tasks, search, assigneeFilter, priorityFilter, mineOnly]);

  const counts = useMemo(
    () => ({
      total: filtered.length,
      done: filtered.filter((t) => t.status === 'done').length,
      overdue: filtered.filter((t) => t.isOverdue).length,
    }),
    [filtered],
  );

  const handleMove = async (id, status, order) => {
    // Optimistic: reflect the column change immediately, then persist.
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status, order } : t)));
    try {
      await taskService.move(id, status, order);
      loadTasks();
    } catch (err) {
      toast.error(apiError(err, 'Could not move the task.'));
      loadTasks();
    }
  };

  const handleSubmit = async (payload) => {
    if (editingTask) {
      await taskService.update(editingTask.id, payload);
      toast.success('Task saved');
    } else {
      await taskService.create(payload);
      toast.success('Task created');
    }
    setFormOpen(false);
    setEditingTask(null);
    await loadTasks();
  };

  // Inline quick-add from the list groups (and subtask rows). Title-only create;
  // inherits the group's status and carries the current project filter.
  const handleQuickAdd = async ({ title, status, parentTaskId }) => {
    try {
      await taskService.create({
        title,
        status: status || 'todo',
        parentTaskId: parentTaskId || undefined,
        projectId: projectFilter || undefined,
      });
      await loadTasks();
      return true;
    } catch (err) {
      toast.error(apiError(err, 'Could not add the task.'));
      return false;
    }
  };

  // Board and calendar show only top-level tasks; subtasks nest in the list.
  const topLevel = useMemo(() => filtered.filter((t) => !t.parentTaskId), [filtered]);

  const openCreate = (status = 'todo') => {
    setEditingTask(null);
    setDefaultStatus(status);
    setFormOpen(true);
  };

  const openEdit = (task) => {
    setOpenTaskId(null);
    setEditingTask(task);
    setFormOpen(true);
  };

  const selectClass =
    'h-8 px-2.5 bg-card border border-border rounded-md text-xs text-foreground focus:border-primary focus:ring-1 focus:ring-ring outline-none transition-colors';

  return (
    <div className="min-h-screen bg-background">
      <Header onToggleSidebar={() => setIsMobileSidebarOpen((v) => !v)} />
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />

      <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14 pb-6`}>
        <div className="p-3 sm:p-4 md:p-5 max-w-[1700px] mx-auto space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <p className="text-xs text-muted-foreground">
                {counts.total} tasks · {counts.done} done
                {counts.overdue > 0 && <span className="text-error"> · {counts.overdue} overdue</span>}
              </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex bg-muted rounded-md p-0.5 gap-0.5">
                {VIEWS.map((v) => {
                  const Icon = v.icon;
                  return (
                    <button
                      key={v.key}
                      onClick={() => setView(v.key)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                        view === v.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Icon size={13} />
                      <span className="hidden sm:inline">{v.label}</span>
                    </button>
                  );
                })}
              </div>
              {canCreate && <button
                onClick={() => openCreate('todo')}
                className="inline-flex items-center gap-1.5 h-8 px-3 bg-primary text-primary-foreground text-xs font-medium rounded-md hover:bg-primary/90 transition-colors"
              >
                <Plus size={14} />
                <span className="hidden sm:inline">New task</span>
              </button>}
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks…"
                className="w-full h-8 pl-8 pr-3 bg-card border border-border rounded-md text-xs focus:border-primary focus:ring-1 focus:ring-ring outline-none transition-colors"
              />
            </div>
            <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className={selectClass}>
              <option value="">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.projectName}</option>
              ))}
            </select>
            {canManage && (
              <select value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)} className={selectClass}>
                <option value="">Anyone</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.name}</option>
                ))}
              </select>
            )}
            <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className={`${selectClass} capitalize`}>
              <option value="">Any priority</option>
              {['urgent', 'high', 'medium', 'low'].map((p) => (
                <option key={p} value={p} className="capitalize">{p}</option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 h-8 px-2 text-xs text-muted-foreground cursor-pointer select-none">
              <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} className="rounded border-border accent-primary" />
              My tasks
            </label>
          </div>

          {/* Content */}
          {loading ? (
            <PageSkeleton />
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-4">
                <CheckSquare size={22} className="text-muted-foreground" />
              </div>
              <h3 className="text-base font-medium text-foreground mb-1">
                {tasks.length === 0 ? 'No tasks yet' : 'No tasks match your filters'}
              </h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-5">
                {tasks.length === 0
                  ? (canCreate
                    ? 'Create a task and assign it to someone to start tracking work.'
                    : 'Tasks assigned to you, or in projects you are on, will show up here.')
                  : 'Try clearing a filter or widening your search.'}
              </p>
              {tasks.length === 0 && canCreate && (
                <button
                  onClick={() => openCreate('todo')}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <Plus size={16} />
                  New task
                </button>
              )}
            </div>
          ) : view === 'board' ? (
            <TaskKanban tasks={topLevel} onTaskClick={(t) => setOpenTaskId(t.id)} onMove={handleMove} onCreateInColumn={canCreate ? openCreate : null} />
          ) : view === 'list' ? (
            <TaskListView
              tasks={filtered}
              onTaskClick={(t) => setOpenTaskId(t.id)}
              onQuickAdd={canCreate ? handleQuickAdd : null}
            />
          ) : (
            <TaskCalendar tasks={topLevel} onTaskClick={(t) => setOpenTaskId(t.id)} />
          )}
        </div>
      </main>

      <TaskFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSubmit}
        task={editingTask}
        projects={projects}
        employees={employees}
        defaultStatus={defaultStatus}
      />

      {openTaskId && (
        <TaskDetailDrawer
          taskId={openTaskId}
          onClose={() => setOpenTaskId(null)}
          onChanged={loadTasks}
          onEdit={openEdit}
          onOpenTask={(id) => setOpenTaskId(id)}
          canCreate={canCreate}
        />
      )}
    </div>
  );
};

export default TaskBoardPage;
