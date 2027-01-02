import React, { useEffect, useState, useCallback, useMemo } from "react";
import { DetailSkeleton } from "../../../components/ui/Skeleton";
import { useParams, useNavigate } from "react-router-dom";
import { toast } from "react-hot-toast";
import {
  ArrowLeft,
  Pencil,
  Github,
  ExternalLink,
  Mail,
  Phone,
  Calendar,
  CalendarClock,
  Users,
  Wallet,
  LayoutDashboard,
  CheckSquare,
} from "lucide-react";
import apiClient from "../../../api/client";
import { API_ENDPOINTS } from "../../../api/endpoints";
import Sidebar from "../../../components/ui/Sidebar";
import Header from "../../../components/ui/Header";
import useAuthStore from "../../../store/useAuthStore";
import { taskService } from "../../../services/task.service";
import employeeService from "../../../services/employee.service";
import TaskListView from "../../tasks/components/TaskListView";
import TaskDetailDrawer from "../../tasks/components/TaskDetailDrawer";
import { loadStatuses, apiError } from "../../tasks/taskConstants";
import {
  decorateProject,
  HEALTH_META,
  PHASE_STYLES,
  formatCurrency,
  formatDate,
  deadlineLabel,
  initials,
} from "../projectUtils";
import ProjectAttachmentsSection from "../components/ProjectAttachmentsSection";

const TABS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "tasks", label: "Tasks", icon: CheckSquare },
  { key: "finance", label: "Finance", icon: Wallet },
  { key: "team", label: "Team", icon: Users },
];

const ProjectDetails = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { user } = useAuthStore();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [assignEmpId, setAssignEmpId] = useState("");
  const [updatingProject, setUpdatingProject] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [openTaskId, setOpenTaskId] = useState(null);
  const [statuses] = useState(() => loadStatuses(user?.company?.id));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const loadTasks = useCallback(async () => {
    try {
      const data = await taskService.list({ projectId: id });
      setTasks(Array.isArray(data) ? data : []);
    } catch {
      setTasks([]);
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;

    const fetchProject = async () => {
      setLoading(true);
      try {
        const res = await apiClient.get(`${API_ENDPOINTS.PROJECTS.BASE}/${id}`);
        const data = res.data?.data || res.data;
        if (!cancelled) setProject(data ? { ...decorateProject(data), limitedView: data.limitedView === true } : null);
      } catch (err) {
        console.error("Error fetching project:", err);
        if (!cancelled) setProject(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchProject();
    loadTasks();
    if (user?.company?.id) {
      employeeService
        .getAll(user.company.id)
        .then((list) => setEmployees(Array.isArray(list) ? list : []))
        .catch(() => setEmployees([]));
    }
    return () => {
      cancelled = true;
    };
  }, [id, loadTasks, user?.company?.id]);

  const updateProjectField = async (payload, successMsg) => {
    setUpdatingProject(true);
    try {
      const res = await apiClient.put(`${API_ENDPOINTS.PROJECTS.BASE}/${id}`, payload);
      const data = res.data?.data || res.data;
      if (data) setProject(decorateProject(data));
      toast.success(successMsg || "Project updated");
    } catch (err) {
      toast.error(apiError(err, "Could not update project."));
    } finally {
      setUpdatingProject(false);
    }
  };

  const handleAssignEmployee = async () => {
    if (!assignEmpId || updatingProject) return;
    const currentIds = (project?.assignedEmployees || []).map((e) => e.id).filter(Boolean);
    if (currentIds.includes(assignEmpId)) {
      toast.error("Employee is already assigned to this project.");
      return;
    }
    const nextIds = [...currentIds, assignEmpId];
    await updateProjectField({ assignedEmployeeIds: nextIds }, "Employee assigned & notified");
    setAssignEmpId("");
  };

  const handleQuickAdd = async ({ title, status }) => {
    try {
      await taskService.create({ title, status: status || "todo", projectId: id });
      await loadTasks();
      return true;
    } catch (err) {
      toast.error(apiError(err, "Could not add the task."));
      return false;
    }
  };

  const handleInlineUpdate = async (taskId, payload) => {
    try {
      const updated = await taskService.update(taskId, payload);
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...updated } : t)));
      toast.success("Task updated");
      return true;
    } catch (err) {
      toast.error(apiError(err, "Could not update task."));
      return false;
    }
  };

  const health = project ? HEALTH_META[project.health] : null;

  // Merge explicitly assigned project members with anyone assigned to a task
  // in this project (deduplicating by id or email so nobody appears twice).
  const teamMembers = useMemo(() => {
    const map = new Map();
    const seenEmails = new Set();

    const addMember = (m) => {
      if (!m) return;
      const id = m.id || m.userId || null;
      const email = String(m.email || m.user?.email || "").trim().toLowerCase();
      const name = String(
        m.name ||
          (m.user
            ? `${m.user.firstName || ""} ${m.user.lastName || ""}`.trim()
            : "") ||
          email ||
          "",
      ).trim();
      if (!id && !email && !name) return;
      const key = id || email || name.toLowerCase();
      if (map.has(key)) return;
      if (email && seenEmails.has(email)) return;
      if (email) seenEmails.add(email);
      map.set(key, {
        id: key,
        name: name || "Team member",
        email: m.email || m.user?.email || "",
        designation: m.designation || m.role || "",
        avatar: m.avatar || null,
      });
    };

    for (const member of project?.assignedEmployees || []) {
      addMember(member);
    }

    for (const task of tasks || []) {
      const assignees = Array.isArray(task.assignees) && task.assignees.length
        ? task.assignees
        : task.assignee
        ? [task.assignee]
        : task.assigneeId || task.assigneeName
        ? [{ id: task.assigneeId, name: task.assigneeName, avatar: task.assigneeAvatar }]
        : [];
      for (const person of assignees) {
        addMember(person);
      }
    }

    return [...map.values()];
  }, [project, tasks]);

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
        className={`transition-all duration-300 ${
          sidebarCollapsed ? "lg:ml-16" : "lg:ml-60"
        } pt-14 pb-6 px-3 sm:px-5`}
      >
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <DetailSkeleton />
          ) : !project ? (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
              <h2 className="text-base font-medium text-foreground mb-1">
                Project not found
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                It may have been deleted or you don't have access to it.
              </p>
              <button
                onClick={() => navigate("/projects")}
                className="px-4 py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
              >
                Back to projects
              </button>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h1 className="text-lg font-medium text-foreground tracking-tight">
                      {project.projectName || "Untitled project"}
                    </h1>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                        PHASE_STYLES[project.phase] || PHASE_STYLES.default
                      }`}
                    >
                      {project.phase || "Planning"}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-medium ${health.badge}`}
                    >
                      {health.label}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {!project.limitedView && (project.clientName || "No client") + " · "}Started{" "}
                    {formatDate(project.assigningDate)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!project.limitedView && (
                    <>
                      <select
                        value={project.phase || "Planning"}
                        disabled={updatingProject}
                        onChange={(e) => updateProjectField({ phase: e.target.value }, "Phase updated")}
                        aria-label="Project phase"
                        className="h-8 pl-2.5 pr-7 rounded-md border border-border bg-card text-xs text-foreground outline-none focus:border-primary"
                      >
                        {["Planning", "Development", "Testing", "On Hold", "Completed"].map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                      <select
                        value={String(project.status || "active").toLowerCase()}
                        disabled={updatingProject}
                        onChange={(e) => updateProjectField({ status: e.target.value }, "Status updated")}
                        aria-label="Project status"
                        className="h-8 pl-2.5 pr-7 rounded-md border border-border bg-card text-xs text-foreground outline-none focus:border-primary"
                      >
                        <option value="active">Active</option>
                        <option value="on-hold">On Hold</option>
                        <option value="completed">Completed</option>
                        <option value="archived">Archived</option>
                      </select>
                    </>
                  )}
                  <button
                    onClick={() => navigate("/projects")}
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-muted-foreground bg-card border border-border rounded-md hover:text-foreground hover:bg-muted transition-colors"
                  >
                    <ArrowLeft size={14} />
                    Back
                  </button>
{!project.limitedView && <>
                  <button
                    onClick={() => navigate(`/edit-project/${id}`)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-primary-foreground bg-primary rounded-md hover:bg-primary/90 transition-colors"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
</>}

                </div>
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-1 border-b border-border overflow-x-auto">
                {TABS.filter(tab => !project.limitedView || tab.key !== "finance").map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.key;
                  const badge =
                    tab.key === "tasks"
                      ? tasks.length
                      : tab.key === "team"
                      ? teamMembers.length
                      : null;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveTab(tab.key)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap -mb-px ${
                        active
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Icon size={14} />
                      <span>{tab.label}</span>
                      {badge !== null && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] leading-none ${
                            active
                              ? "bg-primary/10 text-primary"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {activeTab === "overview" && (
                <>
                  {/* Key figures */}
                  <div className={project.limitedView ? "grid grid-cols-2 gap-2" : "grid grid-cols-2 lg:grid-cols-4 gap-2"}>
{!project.limitedView && <>
                    <Stat
                      icon={<Wallet size={14} />}
                      label="Contract value"
                      value={formatCurrency(project.totalPayment, project.currency)}
                    />
                    <Stat
                      icon={<Wallet size={14} />}
                      label="Outstanding"
                      value={formatCurrency(project.outstandingPayment, project.currency)}
                      emphasis={project.outstandingPayment > 0 ? "text-error" : undefined}
                    />
</>}

                    <Stat
                      icon={<CalendarClock size={14} />}
                      label="Deadline"
                      value={formatDate(project.deadline)}
                      hint={deadlineLabel(project)}
                      hintClass={health.text}
                    />
                    <Stat
                      icon={<Users size={14} />}
                      label="Team size"
                      value={teamMembers.length}
                    />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
                    {/* Main column */}
                    <div className={project.limitedView ? "lg:col-span-3 space-y-3" : "lg:col-span-2 space-y-3"}>
                      <Card title="Overview">
                        {project.description ? (
                          <p className="text-xs text-foreground leading-relaxed">
                            {project.description}
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            No description added yet.
                          </p>
                        )}

                        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 mt-3 pt-3 border-t-[0.5px] border-border">
                          <Field
                            icon={<Calendar size={14} />}
                            label="Start date"
                            value={formatDate(project.assigningDate)}
                          />
                          <Field
                            icon={<CalendarClock size={14} />}
                            label="Deadline"
                            value={formatDate(project.deadline)}
                          />
                          <Field label="Phase" value={project.phase || "Planning"} />
                          <Field
                            label="Status"
                            value={project.derivedStatus || project.status || "active"}
                          />
                        </dl>
                      </Card>

{!project.limitedView && <>
                      <ProjectAttachmentsSection
                        projectId={project.id}
                        attachments={project.attachments || []}
                        canEdit={!project.limitedView}
                        onUpdated={(updated) => setProject(decorateProject(updated))}
                      />
                      <Card title="Links">
                        <div className="divide-y-[0.5px] divide-border -my-1">
                          <LinkRow
                            icon={<Github size={15} />}
                            label="Repository"
                            url={project.githubLink}
                          />
                          <LinkRow
                            icon={<ExternalLink size={15} />}
                            label="Live deployment"
                            url={project.deploymentLink}
                          />
                        </div>
                      </Card>
</>}

                    </div>

{!project.limitedView && <>
                    {/* Side column */}
                    <div className="space-y-3">
                      <Card title="Client">
                        <p className="text-sm font-medium text-foreground">
                          {project.clientName || "Not specified"}
                        </p>
                        <div className="mt-2 space-y-1.5">
                          <ContactRow
                            icon={<Mail size={14} />}
                            value={project.clientEmail}
                            href={
                              project.clientEmail ? `mailto:${project.clientEmail}` : null
                            }
                          />
                          <ContactRow
                            icon={<Phone size={14} />}
                            value={project.contactInfo}
                            href={
                              project.contactInfo ? `tel:${project.contactInfo}` : null
                            }
                          />
                        </div>
                        {project.clientEmail && (
                          <a
                            href={`mailto:${project.clientEmail}`}
                            className="mt-3 h-8 w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-foreground bg-muted rounded-md hover:bg-border transition-colors"
                          >
                            <Mail size={15} />
                            Email client
                          </a>
                        )}
                      </Card>
                    </div>

</>}
                  </div>
                </>
              )}

              {activeTab === "tasks" && (
                <TaskListView
                  tasks={tasks}
                  statuses={statuses}
                  groupBy="status"
                  onTaskClick={(t) => setOpenTaskId(t.id)}
                  onQuickAdd={handleQuickAdd}
                  onTaskUpdate={handleInlineUpdate}
                />
              )}

              {!project.limitedView && activeTab === "finance" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Stat
                      icon={<Wallet size={14} />}
                      label="Contract value"
                      value={formatCurrency(project.totalPayment, project.currency)}
                    />
                    <Stat
                      icon={<Wallet size={14} />}
                      label="Collected"
                      value={formatCurrency(project.paymentReceived, project.currency)}
                      emphasis="text-success"
                    />
                    <Stat
                      icon={<Wallet size={14} />}
                      label="Outstanding"
                      value={formatCurrency(project.outstandingPayment, project.currency)}
                      emphasis={project.outstandingPayment > 0 ? "text-error" : "text-success"}
                    />
                  </div>
                  <Card title="Payment Progress">
                    <div className="flex items-baseline justify-between mb-1.5">
                      <span className="text-base font-medium text-foreground tracking-tight">
                        {formatCurrency(project.paymentReceived, project.currency)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        of {formatCurrency(project.totalPayment, project.currency)}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-success rounded-full transition-all duration-500"
                        style={{ width: `${project.paymentProgress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-2 text-xs">
                      <span className="text-muted-foreground">
                        {project.paymentProgress}% collected
                      </span>
                      <span
                        className={
                          project.outstandingPayment > 0
                            ? "text-error font-medium"
                            : "text-success font-medium"
                        }
                      >
                        {project.outstandingPayment > 0
                          ? `${formatCurrency(project.outstandingPayment, project.currency)} due`
                          : "Fully paid"}
                      </span>
                    </div>
                  </Card>
                </div>
              )}

              {activeTab === "team" && (
                <Card title="Team" count={teamMembers.length}>
                  {!project.limitedView && employees.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 mb-3 pb-3 border-b-[0.5px] border-border">
                      <select
                        value={assignEmpId}
                        onChange={(e) => setAssignEmpId(e.target.value)}
                        className="h-8 pl-2.5 pr-8 rounded-md border border-border bg-background text-xs text-foreground outline-none focus:border-primary min-w-[200px]"
                      >
                        <option value="">Select active employee to assign…</option>
                        {employees
                          .filter((e) => !teamMembers.some((m) => m.id === e.id))
                          .map((e) => {
                            const name = `${e.user?.firstName || ""} ${e.user?.lastName || ""}`.trim() || e.user?.email || "Unnamed";
                            return (
                              <option key={e.id} value={e.id}>
                                {name}
                              </option>
                            );
                          })}
                      </select>
                      <button
                        type="button"
                        disabled={!assignEmpId || updatingProject}
                        onClick={handleAssignEmployee}
                        className="h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium disabled:opacity-50"
                      >
                        {updatingProject ? "Assigning…" : "+ Assign"}
                      </button>
                    </div>
                  )}
                  {teamMembers.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">
                      Nobody assigned to this project yet.
                    </p>
                  ) : (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {teamMembers.map((member) => (
                        <li
                          key={member.id}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-md border-[0.5px] border-border"
                        >
                          <div className="w-8 h-8 rounded-full bg-muted overflow-hidden flex items-center justify-center text-xs font-medium text-muted-foreground shrink-0">
                            {member.avatar ? (
                              <img
                                src={member.avatar}
                                alt={member.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              initials(member.name)
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-foreground truncate">
                              {member.name}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {member.designation || member.email || "Team member"}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
            </div>
          )}
        </div>
      </main>

      {openTaskId && (
        <TaskDetailDrawer
          taskId={openTaskId}
          onClose={() => setOpenTaskId(null)}
          onChanged={loadTasks}
          onOpenTask={(nextId) => setOpenTaskId(nextId)}
          canCreate
          statuses={statuses}
        />
      )}
    </div>
  );
};

const Card = ({ title, count, children }) => (
  <section className="bg-card rounded-lg border-[0.5px] border-border">
    <div className="px-3 py-2 border-b-[0.5px] border-border flex items-center gap-1.5">
      <h2 className="text-xs font-medium text-foreground">{title}</h2>
      {count !== undefined && (
        <span className="text-xs text-muted-foreground">({count})</span>
      )}
    </div>
    <div className="p-3">{children}</div>
  </section>
);

const Stat = ({ icon, label, value, hint, hintClass, emphasis }) => (
  <div className="bg-card px-3 py-2.5 rounded-lg border-[0.5px] border-border">
    <div className="flex items-center gap-1.5 text-muted-foreground mb-0.5">
      {icon}
      <span className="text-[10px] font-medium uppercase tracking-wide">{label}</span>
    </div>
    <p
      className={`text-base font-medium tracking-tight leading-tight ${
        emphasis || "text-foreground"
      }`}
    >
      {value}
    </p>
    {hint && <p className={`text-[11px] mt-0.5 ${hintClass || "text-muted-foreground"}`}>{hint}</p>}
  </div>
);

const Field = ({ icon, label, value }) => (
  <div>
    <dt className="flex items-center gap-1 text-[11px] text-muted-foreground">
      {icon}
      {label}
    </dt>
    <dd className="text-xs text-foreground capitalize mt-0.5">{value || "Not set"}</dd>
  </div>
);

const LinkRow = ({ icon, label, url }) => (
  <div className="flex items-center justify-between py-2">
    <span className="flex items-center gap-2 text-xs text-foreground">
      <span className="text-muted-foreground">{icon}</span>
      {label}
    </span>
    {url ? (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
      >
        Open
        <ExternalLink size={13} />
      </a>
    ) : (
      <span className="text-xs text-muted-foreground">Not set</span>
    )}
  </div>
);

const ContactRow = ({ icon, value, href }) => (
  <div className="flex items-center gap-2 text-xs min-w-0">
    <span className="text-muted-foreground shrink-0">{icon}</span>
    {value ? (
      <a href={href} className="text-foreground hover:text-primary truncate transition-colors">
        {value}
      </a>
    ) : (
      <span className="text-muted-foreground">Not provided</span>
    )}
  </div>
);

export default ProjectDetails;
