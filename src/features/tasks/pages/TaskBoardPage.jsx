import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  LayoutGrid,
  List as ListIcon,
  Calendar as CalendarIcon,
  Users,
  Plus,
  Search,
  CheckSquare,
  X,
  SlidersHorizontal,
  FolderKanban,
  Filter,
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
import TaskWorkloadView from '../components/TaskWorkloadView';
import TaskFormModal from '../components/TaskFormModal';
import StatusManagerModal from '../components/StatusManagerModal';
import { apiError, loadStatuses, saveStatuses } from '../taskConstants';
import TaskDetailDrawer from '../components/TaskDetailDrawer';
import ProjectSpacesPanel, {
  loadCustomProjectGroups,
  saveCustomProjectGroups,
} from '../components/ProjectSpacesPanel';
import { PageSkeleton } from '../../../components/ui/Skeleton';

const VIEWS = [
  { key: 'board', label: 'Board', icon: LayoutGrid },
  { key: 'list', label: 'List', icon: ListIcon },
  { key: 'calendar', label: 'Calendar', icon: CalendarIcon },
  { key: 'workload', label: 'Workload', icon: Users },
];

const PRIVILEGED = ['admin', 'super admin', 'owner', 'manager', 'cto', 'hr'];
const INACTIVE_EMPLOYEE_STATUSES = new Set(['inactive', 'terminated', 'resigned', 'left']);
const INACTIVE_PROJECT_STATUSES = new Set([
  'completed',
  'cancelled',
  'canceled',
  'archived',
  'inactive',
  'closed',
]);

const isActiveEmployee = (e) =>
  !e?.isDeleted &&
  !INACTIVE_EMPLOYEE_STATUSES.has(
    String(e?.status || 'active')
      .trim()
      .toLowerCase(),
  );

const isActiveProject = (p) =>
  !p?.isDeleted &&
  !INACTIVE_PROJECT_STATUSES.has(
    String(p?.status || 'active')
      .trim()
      .toLowerCase(),
  ) &&
  !INACTIVE_PROJECT_STATUSES.has(
    String(p?.phase || '')
      .trim()
      .toLowerCase(),
  );

const TaskBoardPage = () => {
  const { user, can } = useAuthStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const [view, setView] = useState('list');
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [showInactive, setShowInactive] = useState(false);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [customGroups, setCustomGroups] = useState(() => loadCustomProjectGroups(user?.company?.id));
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dueFilter, setDueFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [groupBy, setGroupBy] = useState('project');
  const [mineOnly, setMineOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  );

  const [formOpen, setFormOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statuses, setStatuses] = useState(() => loadStatuses(user?.company?.id));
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

  const canManage = useMemo(() => {
    const roles = (user?.roles || []).map((r) => String(r.name || r).toLowerCase());
    return roles.some((r) => PRIVILEGED.includes(r)) || Boolean(can?.('update', 'task'));
  }, [user, can]);

  // Managers, or anyone whose role has `create task` (same rule the API applies).
  const canCreate = canManage || Boolean(can?.('create', 'task'));

  const activeProjects = useMemo(
    () => (showInactive ? projects : projects.filter(isActiveProject)),
    [projects, showInactive],
  );

  const activeEmployees = useMemo(
    () => (showInactive ? employees : employees.filter(isActiveEmployee)),
    [employees, showInactive],
  );

  const visibleEmployees = useMemo(() => {
    if (canManage) return activeEmployees;
    const idsInTasks = new Map();
    for (const t of tasks) {
      if (Array.isArray(t.assignees) && t.assignees.length) {
        t.assignees.forEach((p) => {
          if (p.id && p.name) idsInTasks.set(p.id, p.name);
        });
      } else if (t.assigneeId && t.assigneeName) {
        idsInTasks.set(t.assigneeId, t.assigneeName);
      }
    }
    if (idsInTasks.size <= 1) return [];
    return Array.from(idsInTasks.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [canManage, activeEmployees, tasks]);

  const visibleViews = useMemo(
    () => (canManage ? VIEWS : VIEWS.filter((v) => v.key !== 'workload')),
    [canManage],
  );

  const loadTasks = useCallback(async () => {
    try {
      const data = await taskService.list({
        projectId: projectFilter || undefined,
        assigneeId: assigneeFilter || undefined,
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        due: dueFilter || undefined,
        mine: mineOnly ? true : undefined,
        group: groupFilter || undefined,
        includeInactive: showInactive ? true : undefined,
      });
      setTasks(data);
    } catch (err) {
      toast.error(apiError(err, 'Could not load tasks.'));
    }
  }, [projectFilter, assigneeFilter, search, statusFilter, priorityFilter, dueFilter, mineOnly, groupFilter, showInactive]);

  // Re-fetch from the backend whenever any filter changes.
  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(loadTasks, search ? 250 : 0);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectFilter, assigneeFilter, search, statusFilter, priorityFilter, dueFilter, mineOnly, groupFilter, showInactive]);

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
      let people =
        empList.status === 'fulfilled'
          ? (empList.value || []).map((e) => ({
              id: e.id,
              name: `${e.user?.firstName || ''} ${e.user?.lastName || ''}`.trim() || 'Unnamed',
              status: e.status,
              isDeleted: e.isDeleted,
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

  const filtered = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 86_400_000;
    const endOfWeek = startOfToday + 7 * 86_400_000;

    return tasks.filter((t) => {
      if (projectFilter && t.projectId !== projectFilter) return false;
      const assigneeNames =
        Array.isArray(t.assignees) && t.assignees.length
          ? t.assignees.map((p) => p.name || '').join(' ')
          : t.assigneeName || '';
      const taskAssigneeIds =
        Array.isArray(t.assigneeIds) && t.assigneeIds.length
          ? t.assigneeIds
          : t.assigneeId
            ? [t.assigneeId]
            : [];
      if (
        search &&
        !`${t.title} ${t.description || ''} ${assigneeNames}`.toLowerCase().includes(search.toLowerCase())
      )
        return false;
      if (assigneeFilter === '__unassigned__' && taskAssigneeIds.length > 0) return false;
      if (assigneeFilter && assigneeFilter !== '__unassigned__' && !taskAssigneeIds.includes(assigneeFilter))
        return false;
      if (statusFilter && t.status !== statusFilter) return false;
      if (groupFilter && !(Array.isArray(t.tags) && t.tags.includes(groupFilter))) return false;
      if (priorityFilter && t.priority !== priorityFilter) return false;
      if (mineOnly && !t.isMine) return false;
      if (dueFilter === 'overdue' && !(t.isOverdue && t.status !== 'done')) return false;
      if (dueFilter === 'today') {
        const d = t.deadline ? new Date(t.deadline).getTime() : NaN;
        if (Number.isNaN(d) || d < startOfToday || d >= endOfToday) return false;
      }
      if (dueFilter === 'week') {
        const d = t.deadline ? new Date(t.deadline).getTime() : NaN;
        if (Number.isNaN(d) || d < startOfToday || d >= endOfWeek) return false;
      }
      if (dueFilter === 'none' && t.deadline) return false;
      return true;
    });
  }, [
    tasks,
    projectFilter,
    search,
    assigneeFilter,
    statusFilter,
    groupFilter,
    dueFilter,
    priorityFilter,
    mineOnly,
  ]);

  const hasActiveFilters = Boolean(
    search ||
    projectFilter ||
    groupFilter ||
    assigneeFilter ||
    statusFilter ||
    dueFilter ||
    priorityFilter ||
    mineOnly ||
    showInactive,
  );
  const clearFilters = () => {
    setSearch('');
    setProjectFilter('');
    setGroupFilter('');
    setAssigneeFilter('');
    setStatusFilter('');
    setDueFilter('');
    setPriorityFilter('');
    setMineOnly(false);
    setShowInactive(false);
  };

  const handleAddGroup = (projectId, groupName) => {
    setCustomGroups((prev) => {
      const existing = prev[projectId] || [];
      if (existing.includes(groupName)) return prev;
      const next = { ...prev, [projectId]: [...existing, groupName] };
      saveCustomProjectGroups(user?.company?.id, next);
      return next;
    });
  };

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
  const handleQuickAdd = async ({ title, status, parentTaskId, projectId }) => {
    try {
      await taskService.create({
        title,
        status: status || 'todo',
        parentTaskId: parentTaskId || undefined,
        projectId: projectId || projectFilter || undefined,
        tags: groupFilter ? [groupFilter] : undefined,
      });
      await loadTasks();
      return true;
    } catch (err) {
      toast.error(apiError(err, 'Could not add the task.'));
      return false;
    }
  };

  const handleInlineUpdate = async (id, payload) => {
    try {
      const updated = await taskService.update(id, payload);
      setTasks((prev) => prev.map((task) => (task.id === id ? { ...task, ...updated } : task)));
      toast.success('Task dates updated');
      return true;
    } catch (err) {
      toast.error(apiError(err, 'Could not update task dates.'));
      return false;
    }
  };

  const handleBulkUpdate = async (ids, payload) => {
    try {
      await Promise.all(ids.map((id) => taskService.update(id, payload)));
      toast.success(`Updated ${ids.length} task${ids.length > 1 ? 's' : ''}`);
      await loadTasks();
    } catch (err) {
      toast.error(apiError(err, 'Could not update selected tasks.'));
    }
  };

  const handleBulkDelete = async (ids) => {
    if (!window.confirm(`Delete ${ids.length} selected task(s)?`)) return;
    try {
      await Promise.all(ids.map((id) => taskService.remove(id)));
      toast.success(`Deleted ${ids.length} task${ids.length > 1 ? 's' : ''}`);
      await loadTasks();
    } catch (err) {
      toast.error(apiError(err, 'Could not delete selected tasks.'));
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

  const selectedProject = projects.find((project) => project.id === projectFilter);
  const contextTitle =
    selectedProject?.projectName ||
    selectedProject?.name ||
    tasks.find((task) => task.projectId === projectFilter)?.projectName ||
    'All tasks';
  const filterChips = [
    assigneeFilter && {
      key: 'assignee',
      label:
        assigneeFilter === '__unassigned__'
          ? 'Unassigned'
          : visibleEmployees.find((person) => person.id === assigneeFilter)?.name || 'Selected employee',
      clear: () => setAssigneeFilter(''),
    },
    statusFilter && {
      key: 'status',
      label: statuses.find((status) => status.key === statusFilter)?.label || statusFilter,
      clear: () => setStatusFilter(''),
    },
    dueFilter && {
      key: 'due',
      label: { overdue: 'Overdue', today: 'Due today', week: 'Due this week', none: 'No due date' }[
        dueFilter
      ],
      clear: () => setDueFilter(''),
    },
    priorityFilter && {
      key: 'priority',
      label: `${priorityFilter} priority`,
      clear: () => setPriorityFilter(''),
    },
    mineOnly && { key: 'mine', label: 'My tasks', clear: () => setMineOnly(false) },
    showInactive && { key: 'inactive', label: 'Including inactive', clear: () => setShowInactive(false) },
  ].filter(Boolean);
  const selectClass =
    'h-9 w-full pl-2.5 pr-8 bg-background border border-border rounded-lg text-xs text-foreground focus:border-primary focus:ring-1 focus:ring-ring outline-none transition-colors';

  return (
    <div className="min-h-screen bg-background">
      <Header onToggleSidebar={() => setIsMobileSidebarOpen((v) => !v)} />
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />

      <main
        className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14 pb-6`}
      >
        <div className="p-3 sm:p-4 md:p-5 max-w-[1700px] mx-auto space-y-3">
          <div className="rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold text-foreground">
                  {contextTitle}
                  {groupFilter && <span className="font-normal text-muted-foreground"> / {groupFilter}</span>}
                </h1>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {counts.total} tasks · {counts.done} done
                  {counts.overdue > 0 && <span className="text-error"> · {counts.overdue} overdue</span>}
                </p>
              </div>
              {canCreate && (
                <button
                  type="button"
                  onClick={() => openCreate('todo')}
                  className="inline-flex shrink-0 items-center gap-1.5 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90"
                >
                  <Plus size={14} /> New task
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
              <div className="flex items-center gap-1" role="group" aria-label="Task views">
                {visibleViews.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={view === item.key}
                      onClick={() => setView(item.key)}
                      className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium transition-colors ${view === item.key ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                    >
                      <Icon size={14} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="hidden xl:block h-5 w-px bg-border mx-1" />
              <button
                type="button"
                aria-expanded={projectsOpen}
                aria-controls="task-projects-panel"
                onClick={() => setProjectsOpen((open) => !open)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ${projectsOpen ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted'}`}
              >
                <FolderKanban size={14} /> Projects
              </button>
              {view === 'list' && (
                <select
                  aria-label="Group tasks by"
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value)}
                  className="h-8 max-w-[170px] rounded-lg border-0 bg-transparent pl-2 pr-7 text-xs text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="project">Project / Status</option>
                  <option value="status">Status</option>
                  <option value="assignee">Employee</option>
                  <option value="priority">Priority</option>
                </select>
              )}
              <div className="relative order-last w-full sm:order-none sm:ml-auto sm:w-44 xl:w-56">
                <Search
                  size={13}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                />
                <input
                  aria-label="Search tasks"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search tasks…"
                  className="h-8 w-full rounded-lg border border-border bg-background pl-8 pr-7 text-xs outline-none focus:border-primary focus:ring-1 focus:ring-ring"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch('')}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
              <button
                type="button"
                aria-expanded={filtersOpen}
                aria-controls="task-filters"
                onClick={() => setFiltersOpen((open) => !open)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${filtersOpen || filterChips.length ? 'border-primary/30 bg-primary/5 text-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}
              >
                <Filter size={14} /> Filters
                {filterChips.length > 0 && (
                  <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px]">
                    {filterChips.length}
                  </span>
                )}
              </button>
            </div>

            {filtersOpen && (
              <div id="task-filters" className="border-t border-border bg-muted/20 px-4 py-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Assignee</span>
                    <select
                      value={assigneeFilter}
                      onChange={(e) => setAssigneeFilter(e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Anyone</option>
                      <option value="__unassigned__">Unassigned</option>
                      {visibleEmployees.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Status</span>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Any status</option>
                      {statuses.map((status) => (
                        <option key={status.key} value={status.key}>
                          {status.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Due date</span>
                    <select
                      value={dueFilter}
                      onChange={(e) => setDueFilter(e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Any date</option>
                      <option value="overdue">Overdue</option>
                      <option value="today">Today</option>
                      <option value="week">This week</option>
                      <option value="none">No due date</option>
                    </select>
                  </label>
                  <label className="space-y-1 text-[11px] font-medium text-muted-foreground">
                    <span>Priority</span>
                    <select
                      value={priorityFilter}
                      onChange={(e) => setPriorityFilter(e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Any priority</option>
                      {['urgent', 'high', 'medium', 'low'].map((priority) => (
                        <option key={priority} value={priority}>
                          {priority[0].toUpperCase() + priority.slice(1)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mineOnly}
                      onChange={(e) => setMineOnly(e.target.checked)}
                      className="rounded accent-primary"
                    />{' '}
                    Only my tasks
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showInactive}
                      onChange={(e) => setShowInactive(e.target.checked)}
                      className="rounded accent-primary"
                    />{' '}
                    Include inactive projects & employees
                  </label>
                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => setStatusModalOpen(true)}
                      className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground sm:ml-auto"
                    >
                      <SlidersHorizontal size={13} /> Customize statuses
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFiltersOpen(false)}
                    className="text-xs font-medium text-primary"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}

            {(filterChips.length > 0 || projectFilter || groupFilter) && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-border px-3 py-2">
                {projectFilter && (
                  <button
                    type="button"
                    aria-label={`Clear project filter: ${contextTitle}`}
                    onClick={() => {
                      setProjectFilter('');
                      setGroupFilter('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground"
                  >
                    <FolderKanban size={11} />
                    {contextTitle}
                    <X size={11} />
                  </button>
                )}
                {groupFilter && (
                  <button
                    type="button"
                    aria-label={`Clear group filter: ${groupFilter}`}
                    onClick={() => setGroupFilter('')}
                    className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-[11px] text-muted-foreground"
                  >
                    {groupFilter}
                    <X size={11} />
                  </button>
                )}
                {filterChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    aria-label={`Remove filter: ${chip.label}`}
                    onClick={chip.clear}
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary/5 px-2 py-1 text-[11px] text-primary capitalize"
                  >
                    {chip.label}
                    <X size={11} />
                  </button>
                ))}
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Clear all
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Content with Spaces sidebar */}
          {loading ? (
            <PageSkeleton />
          ) : (
            <div className="flex flex-col lg:flex-row gap-4 items-start">
              {projectsOpen && (
                <div id="task-projects-panel" className="w-full lg:w-52 shrink-0 lg:sticky lg:top-20">
                  <ProjectSpacesPanel
                    workspaceName={user?.company?.name}
                    companyId={user?.company?.id}
                    projects={activeProjects}
                    tasks={tasks}
                    selectedProjectId={projectFilter}
                    selectedGroup={groupFilter}
                    customGroups={customGroups}
                    onAddGroup={handleAddGroup}
                    onSelect={(pid, grp) => {
                      setProjectFilter(pid);
                      setGroupFilter(grp);
                    }}
                  />
                </div>
              )}
              <div className="flex-1 min-w-0 w-full">
                {filtered.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-4">
                      <CheckSquare size={22} className="text-muted-foreground" />
                    </div>
                    <h3 className="text-base font-medium text-foreground mb-1">
                      {tasks.length === 0 ? 'No tasks yet' : 'No tasks match your filters'}
                    </h3>
                    <p className="text-sm text-muted-foreground max-w-sm mb-5">
                      {tasks.length === 0
                        ? canCreate
                          ? 'Create a task and assign it to someone to start tracking work.'
                          : 'Tasks assigned to you, or in projects you are on, will show up here.'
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
                  <TaskKanban
                    tasks={topLevel}
                    statuses={statuses}
                    onTaskClick={(t) => setOpenTaskId(t.id)}
                    onMove={handleMove}
                    onCreateInColumn={canCreate ? openCreate : null}
                    onCustomizeStatuses={canCreate ? () => setStatusModalOpen(true) : null}
                  />
                ) : view === 'list' ? (
                  <TaskListView
                    tasks={filtered}
                    statuses={statuses}
                    onTaskClick={(t) => setOpenTaskId(t.id)}
                    onQuickAdd={canCreate ? handleQuickAdd : null}
                    groupBy={groupBy}
                    onTaskUpdate={handleInlineUpdate}
                    employees={employees}
                    onBulkUpdate={handleBulkUpdate}
                    onBulkDelete={canManage ? handleBulkDelete : null}
                  />
                ) : view === 'workload' ? (
                  <TaskWorkloadView
                    tasks={topLevel}
                    employees={employees}
                    onTaskClick={(t) => setOpenTaskId(t.id)}
                    onQuickAddForEmployee={
                      canCreate
                        ? (empId) => {
                            setEditingTask({ assigneeId: empId });
                            setDefaultStatus('todo');
                            setFormOpen(true);
                          }
                        : null
                    }
                  />
                ) : (
                  <TaskCalendar tasks={topLevel} onTaskClick={(t) => setOpenTaskId(t.id)} />
                )}
              </div>
            </div>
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
        statuses={statuses}
      />

      <StatusManagerModal
        open={statusModalOpen}
        statuses={statuses}
        onClose={() => setStatusModalOpen(false)}
        onSave={(next) => {
          setStatuses(next);
          saveStatuses(user?.company?.id, next);
          toast.success('Statuses updated');
        }}
      />

      {openTaskId && (
        <TaskDetailDrawer
          taskId={openTaskId}
          onClose={() => setOpenTaskId(null)}
          onChanged={loadTasks}
          onEdit={openEdit}
          onOpenTask={(id) => setOpenTaskId(id)}
          canCreate={canCreate}
          statuses={statuses}
        />
      )}
    </div>
  );
};

export default TaskBoardPage;
