import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Briefcase,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Wallet,
  ChevronRight,
  Pencil,
  Trash2,
  Building2,
} from "lucide-react";
import Header from "../../../components/ui/Header";
import Sidebar from "../../../components/ui/Sidebar";
import { ProjectFilter, useProjectStore } from "features/projects";
import useAuthStore from "../../../store/useAuthStore";
import ProjectAnalyticsGraph from "./ProjectAnalyticsGraph";
import ProjectEditModal from "../components/ProjectEditModal";
import { PageSkeleton } from "../../../components/ui/Skeleton";
import Pagination from "../../../components/ui/Pagination";
import {
  decorateProject,
  HEALTH_META,
  PHASE_STYLES,
  formatCurrency,
  formatDate,
  deadlineLabel,
  initials,
} from "../projectUtils";
import ModalBehavior from '../../../components/ui/ModalBehavior';

const VIEWS = [
  { key: "active", label: "Active" },
  { key: "attention", label: "Needs attention" },
  { key: "completed", label: "Completed" },
  { key: "all", label: "All" },
];

const Projects = () => {
  const [view, setView] = useState("active");
  const [search, setSearch] = useState("");
  const [phase, setPhase] = useState("");
  const [budget, setBudget] = useState("");
  const [deadlineStatus, setDeadlineStatus] = useState("");
  const [projectType, setProjectType] = useState("");
  const [sort, setSort] = useState("Priority");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);

  const { user, isAuthenticated } = useAuthStore();
  const { projects, loading, fetchProjects, deleteProject } = useProjectStore();
  const navigate = useNavigate();

  const [deleteConfirmModal, setDeleteConfirmModal] = useState({ isOpen: false, projectId: null });

  const handleDelete = (projectId) => {
    setDeleteConfirmModal({ isOpen: true, projectId });
  };

  const confirmDelete = async () => {
    const { projectId } = deleteConfirmModal;
    setDeleteConfirmModal({ isOpen: false, projectId: null });
    if (!projectId) return;
    try {
      await deleteProject(projectId, user?.company?.id || user?.companyId);
    } catch (err) {
      alert("Failed to delete project");
    }
  };

  useEffect(() => {
    setPage(1);
  }, [view, search, phase, deadlineStatus, budget, projectType, sort, pageSize]);

  useEffect(() => {
    if (!isAuthenticated || !user?.company?.id) return;
    const includeInactive = view === "completed" || view === "all";
    const extraParams = {
      view,
      search: search.trim() || undefined,
      phase: phase || undefined,
      deadlineStatus: deadlineStatus || undefined,
      budget: budget || undefined,
      projectType: projectType || undefined,
      sort: sort || undefined,
    };
    const timer = setTimeout(() => {
      fetchProjects(user.company.id, true, includeInactive, extraParams);
    }, search ? 250 : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.company?.id, view, search, phase, deadlineStatus, budget, projectType, sort]);

  // The API already returns these derived fields, but older cached payloads and
  // the create/update round-trips may not, so we normalise defensively.
  const allProjects = useMemo(
    () => projects.map(decorateProject),
    [projects]
  );

  const limitedView = allProjects.some(project => project.limitedView);
  const summary = useMemo(() => {
    const active = allProjects.filter((p) => p.health !== "completed");
    return {
      active: active.length,
      attention: allProjects.filter(
        (p) => p.health === "overdue" || p.health === "at-risk"
      ).length,
      completed: allProjects.filter((p) => p.health === "completed").length,
      outstanding: active.reduce((sum, p) => sum + p.outstandingPayment, 0),
    };
  }, [allProjects]);

  const visibleProjects = useMemo(() => {
    const byView = allProjects.filter((p) => {
      if (view === "active") return p.health !== "completed";
      if (view === "completed") return p.health === "completed";
      if (view === "attention")
        return p.health === "overdue" || p.health === "at-risk";
      return true;
    });

    const filtered = byView.filter((p) => {
      const haystack = `${p.projectName || ""} ${p.clientName || ""}`.toLowerCase();
      if (search && !haystack.includes(search.toLowerCase())) return false;
      if (phase && p.phase !== phase) return false;

      if (projectType === "company" && !p.isCompanyProject) return false;
      if (projectType === "client" && p.isCompanyProject) return false;

      if (deadlineStatus === "Overdue" && !p.isOverdue) return false;
      if (
        deadlineStatus === "Due this week" &&
        !(p.daysRemaining !== null && p.daysRemaining >= 0 && p.daysRemaining <= 7)
      )
        return false;
      if (
        deadlineStatus === "Upcoming" &&
        !(p.daysRemaining !== null && p.daysRemaining > 7)
      )
        return false;

      if (budget === "Low Budget" && !(p.totalPayment < 50000)) return false;
      if (
        budget === "Medium Budget" &&
        !(p.totalPayment >= 50000 && p.totalPayment <= 150000)
      )
        return false;
      if (budget === "High Budget" && !(p.totalPayment > 150000)) return false;

      return true;
    });

    if (sort === "Recently Added")
      return [...filtered].sort(
        (a, b) =>
          new Date(b.assigningDate || b.createdAt || 0) -
          new Date(a.assigningDate || a.createdAt || 0)
      );
    if (sort === "Closest Deadline")
      return [...filtered].sort(
        (a, b) => (a.daysRemaining ?? Infinity) - (b.daysRemaining ?? Infinity)
      );
    if (sort === "Highest Value")
      return [...filtered].sort((a, b) => b.totalPayment - a.totalPayment);

    return filtered; // "Priority" — server order: overdue, at-risk, on-track, completed
  }, [allProjects, view, search, phase, deadlineStatus, budget, sort, projectType]);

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
        } pt-14 pb-6`}
      >
        <div className="p-3 sm:p-4 md:p-5 max-w-[1600px] mx-auto space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
                {summary.active} in flight
                {summary.attention > 0 && (
                  <>
                    {" · "}
                    <span className="text-error font-medium">
                      {summary.attention} need attention
                    </span>
                  </>
                )}
              </p>
            <button
              onClick={() => navigate("/add-project")}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3 bg-primary text-primary-foreground font-medium rounded-md text-xs hover:bg-primary/90 transition-colors"
            >
              <Plus size={14} />
              New project
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3">
            <SummaryCard
              icon={<Briefcase size={16} />}
              label="Active"
              value={summary.active}
            />
            <SummaryCard
              icon={<AlertTriangle size={16} />}
              label="Needs attention"
              value={summary.attention}
              tone={summary.attention > 0 ? "error" : "muted"}
            />
            <SummaryCard
              icon={<CheckCircle2 size={16} />}
              label="Completed"
              value={summary.completed}
              tone="success"
            />
            {!limitedView && (<SummaryCard
              icon={<Wallet size={16} />}
              label="Outstanding"
              value={formatCurrency(summary.outstanding)}
            />)}
          </div>

          <div className="bg-card rounded-lg border border-border overflow-hidden">
            <div className="px-3 pt-1 flex flex-wrap items-center gap-0.5 border-b border-border">
              {VIEWS.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setView(tab.key)}
                  className={`px-2.5 py-1.5 text-xs font-medium border-b-2 -mb-px transition-colors ${
                    view === tab.key
                      ? "border-primary text-primary"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <ProjectFilter
              search={search}
              setSearch={setSearch}
              phase={phase}
              setPhase={setPhase}
              limitedView={limitedView}
              budget={budget}
              setBudget={setBudget}
              sort={sort}
              setSort={setSort}
              deadlineStatus={deadlineStatus}
              setDeadlineStatus={setDeadlineStatus}
              projectType={projectType}
              setProjectType={setProjectType}
            />

            {loading ? (
              <PageSkeleton />
            ) : visibleProjects.length === 0 ? (
              <EmptyState
                view={view}
                filtered={Boolean(search || phase || budget || deadlineStatus)}
                onCreate={() => navigate("/add-project")}
              />
            ) : (
              <>
                <ProjectTable
                  projects={visibleProjects.slice((page - 1) * pageSize, page * pageSize)}
                  onOpen={(id) => navigate(`/project-details/${id}`)}
                  onEdit={(id) => {
                    setSelectedProjectId(id);
                    setIsEditModalOpen(true);
                  }}
                  onDelete={handleDelete}
                />
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={visibleProjects.length}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              </>
            )}
          </div>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">
              Performance analytics
            </h2>
            <div className="bg-card p-3 rounded-lg border border-border">
              <ProjectAnalyticsGraph />
            </div>
          </section>
        </div>

        {isEditModalOpen && (
          <ProjectEditModal
            projectId={selectedProjectId}
            onClose={() => {
              setIsEditModalOpen(false);
              setSelectedProjectId(null);
            }}
            onSaveSuccess={() => {
              if (user?.company?.id) fetchProjects(user.company.id, true);
            }}
          />
        )}

        {/* Custom Delete Confirmation Modal */}
        {deleteConfirmModal.isOpen  && <ModalBehavior onClose={() => setDeleteConfirmModal({ isOpen: false, projectId: null })} />}
        {deleteConfirmModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="bg-card border border-border rounded-xl shadow-lg w-full max-w-md overflow-hidden max-h-[90vh] flex flex-col">
              <div className="p-6">
                <h3 className="text-lg font-bold text-foreground mb-2">Delete Project</h3>
                <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
                  Are you sure you want to delete this project? This will permanently delete the project record and all of its associated tasks, comments, activity logs, and time logs. This action cannot be undone.
                </p>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmModal({ isOpen: false, projectId: null })}
                    className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground bg-secondary hover:bg-secondary/80 rounded-lg transition-colors border border-border"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmDelete}
                    className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                  >
                    Confirm Delete
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

const TONES = {
  muted: "bg-muted text-muted-foreground",
  error: "bg-error/10 text-error",
  success: "bg-success/10 text-success",
  primary: "bg-primary/10 text-primary",
};

const SummaryCard = ({ icon, label, value, tone = "primary" }) => (
  <div className="bg-card px-3.5 py-3 rounded-lg border border-border flex items-center justify-between gap-2">
    <div className="min-w-0">
      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className="text-lg font-semibold text-foreground tracking-tight tabular-nums leading-tight mt-0.5 truncate">
        {value}
      </p>
    </div>
    <span className={`w-8 h-8 shrink-0 rounded-md flex items-center justify-center ${TONES[tone]}`}>
      {icon}
    </span>
  </div>
);

const COLUMNS = [
  { key: "project", label: "Project", className: "min-w-[220px]" },
  { key: "client", label: "Client", className: "min-w-[160px]" },
  { key: "status", label: "Status", className: "min-w-[124px]" },
  { key: "deadline", label: "Deadline", className: "min-w-[156px]" },
  { key: "payment", label: "Payment", className: "min-w-[140px]" },
  { key: "team", label: "Team", className: "min-w-[120px]" },
  { key: "actions", label: "", className: "min-w-[108px]" },
];

const ProjectTable = ({ projects, onOpen, onEdit, onDelete }) => (
  <div className="overflow-x-auto">
    <table className="w-full min-w-[1020px] border-collapse">
      <thead>
        <tr className="border-b border-border">
          {COLUMNS.filter(column => !projects[0]?.limitedView || !["payment", "client"].includes(column.key)).map((column) => (
            <th
              key={column.key}
              className={`px-3 py-2 text-left text-[11px] font-medium text-muted-foreground whitespace-nowrap ${column.className}`}
            >
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {projects.map((project) => {
          const health = HEALTH_META[project.health] || HEALTH_META["on-track"];
          const hasDeadline = Boolean(project.deadline);
          return (
            <tr
              key={project.id}
              onClick={() => onOpen(project.id)}
              className="group hover:bg-muted/50 transition-colors cursor-pointer"
            >
              <td className="px-3 py-3 align-middle">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-1 h-9 shrink-0 rounded-full ${health.bar}`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-foreground truncate">
                      {project.projectName || "Untitled project"}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                      <span className={`text-xs shrink-0 ${health.text}`}>
                        {health.label}
                      </span>
                      {project.isCompanyProject && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                          <Building2 size={10} />
                          Internal
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </td>

              {!project.limitedView && (<td className="px-3 py-3 align-middle">
                <div className="text-sm text-foreground truncate max-w-[200px]">
                  {project.clientName || "—"}
                </div>
                {project.clientEmail && (
                  <div className="text-xs text-muted-foreground truncate max-w-[200px]">
                    {project.clientEmail}
                  </div>
                )}
              </td>)}

              <td className="px-3 py-3 align-middle whitespace-nowrap">
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                    PHASE_STYLES[project.phase] || PHASE_STYLES.default
                  }`}
                >
                  {project.phase || "Planning"}
                </span>
              </td>

              <td className="px-3 py-3 align-middle whitespace-nowrap">
                <div className={`text-sm tabular-nums ${hasDeadline ? "text-foreground" : "text-muted-foreground"}`}>
                  {hasDeadline ? formatDate(project.deadline) : "No deadline"}
                </div>
                {hasDeadline && (
                  <div className={`text-xs mt-0.5 ${health.text}`}>
                    {deadlineLabel(project)}
                  </div>
                )}
              </td>

              {!project.limitedView && (<td className="px-3 py-3 align-middle whitespace-nowrap">
                <div className="text-sm font-medium text-foreground tabular-nums">
                  {formatCurrency(project.totalPayment, project.currency)}
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 w-16 shrink-0 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-success"
                      style={{ width: `${project.paymentProgress}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-xs text-muted-foreground tabular-nums">
                    {project.paymentProgress}%
                  </span>
                </div>
              </td>)}

              <td className="px-3 py-3 align-middle whitespace-nowrap">
                <TeamAvatars members={project.assignedEmployees} />
              </td>

              <td className="px-3 py-3 align-middle whitespace-nowrap">
                <div className="flex items-center justify-end gap-0.5">
                  {!project.limitedView && <> <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit(project.id);
                    }}
                    aria-label={`Edit ${project.projectName}`}
                    className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-colors"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(project.id);
                    }}
                    aria-label={`Delete ${project.projectName}`}
                    className="p-1.5 text-muted-foreground hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                  >
                    <Trash2 size={15} />
                  </button> </>}
                  <ChevronRight
                    size={16}
                    className="text-muted-foreground/50 group-hover:text-foreground transition-colors"
                  />
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

const AVATAR_TONES = [
  "bg-[color-mix(in_srgb,#6d5efc_18%,white)] text-primary",
  "bg-[color-mix(in_srgb,#0f9f6e_18%,white)] text-success",
  "bg-[color-mix(in_srgb,#d97706_22%,white)] text-warning",
  "bg-[color-mix(in_srgb,#4c3fd4_16%,white)] text-[#4c3fd4]",
  "bg-indigo-100 text-indigo-700",
];

const avatarTone = (name = "") => {
  const label = String(name || "");
  let hash = 0;
  for (const char of label) hash = (hash + char.charCodeAt(0)) % AVATAR_TONES.length;
  return AVATAR_TONES[hash];
};

const TeamAvatars = ({ members = [] }) => {
  if (members.length === 0) {
    return <span className="text-xs text-muted-foreground">Unassigned</span>;
  }
  const shown = members.slice(0, 3);
  return (
    <div className="flex items-center -space-x-1.5">
      {shown.map((member, index) => (
        <div
          key={member.id}
          title={member.name}
          style={{ zIndex: shown.length - index }}
          className={`relative w-7 h-7 shrink-0 rounded-full ring-2 ring-card overflow-hidden flex items-center justify-center text-[10px] font-semibold ${avatarTone(member.name)}`}
        >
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
      ))}
      {members.length > 3 && (
        <div className="relative w-7 h-7 shrink-0 rounded-full ring-2 ring-card bg-muted flex items-center justify-center text-[10px] font-medium text-muted-foreground">
          +{members.length - 3}
        </div>
      )}
    </div>
  );
};

const EmptyState = ({ view, filtered, onCreate }) => (
  <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-4">
      <Briefcase size={22} className="text-muted-foreground" />
    </div>
    <h3 className="text-base font-medium text-foreground mb-1">
      {filtered
        ? "No matching projects"
        : view === "attention"
        ? "Nothing needs attention"
        : view === "completed"
        ? "No completed projects yet"
        : "No active projects"}
    </h3>
    <p className="text-sm text-muted-foreground max-w-sm mb-6">
      {filtered
        ? "Try clearing a filter or widening your search."
        : view === "attention"
        ? "Every project is on track against its deadline."
        : "Create a project to start tracking deadlines, budgets and team allocation."}
    </p>
    {!filtered && view !== "attention" && (
      <button
        onClick={onCreate}
        className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
      >
        <Plus size={16} />
        New project
      </button>
    )}
  </div>
);

export default Projects;
