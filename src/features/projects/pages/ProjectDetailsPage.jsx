import React, { useEffect, useState } from "react";
import { DetailSkeleton } from "../../../components/ui/Skeleton";
import { useParams, useNavigate } from "react-router-dom";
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
} from "lucide-react";
import apiClient from "../../../api/client";
import { API_ENDPOINTS } from "../../../api/endpoints";
import Sidebar from "../../../components/ui/Sidebar";
import Header from "../../../components/ui/Header";
import {
  decorateProject,
  HEALTH_META,
  PHASE_STYLES,
  formatCurrency,
  formatDate,
  deadlineLabel,
  initials,
} from "../projectUtils";

const ProjectDetails = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const fetchProject = async () => {
      setLoading(true);
      try {
        const res = await apiClient.get(`${API_ENDPOINTS.PROJECTS.BASE}/${id}`);
        const data = res.data?.data || res.data;
        if (!cancelled) setProject(data ? decorateProject(data) : null);
      } catch (err) {
        console.error("Error fetching project:", err);
        if (!cancelled) setProject(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchProject();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const health = project ? HEALTH_META[project.health] : null;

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
                    {project.clientName || "No client"} · Started{" "}
                    {formatDate(project.assigningDate)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => navigate("/projects")}
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-muted-foreground bg-card border border-border rounded-md hover:text-foreground hover:bg-muted transition-colors"
                  >
                    <ArrowLeft size={14} />
                    Back
                  </button>
                  <button
                    onClick={() => navigate(`/edit-project/${id}`)}
                    className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-primary-foreground bg-primary rounded-md hover:bg-primary/90 transition-colors"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                </div>
              </div>

              {/* Key figures */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                <Stat
                  icon={<Wallet size={14} />}
                  label="Contract value"
                  value={formatCurrency(project.totalPayment)}
                />
                <Stat
                  icon={<Wallet size={14} />}
                  label="Outstanding"
                  value={formatCurrency(project.outstandingPayment)}
                  emphasis={project.outstandingPayment > 0 ? "text-error" : undefined}
                />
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
                  value={project.assignedEmployees.length}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
                {/* Main column */}
                <div className="lg:col-span-2 space-y-3">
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

                  <Card title="Team" count={project.assignedEmployees.length}>
                    {project.assignedEmployees.length === 0 ? (
                      <p className="text-sm text-muted-foreground italic">
                        Nobody assigned to this project yet.
                      </p>
                    ) : (
                      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {project.assignedEmployees.map((member) => (
                          <li
                            key={member.id}
                            className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border-[0.5px] border-border"
                          >
                            <div className="w-7 h-7 rounded-full bg-muted overflow-hidden flex items-center justify-center text-[10px] font-medium text-muted-foreground shrink-0">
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
                </div>

                {/* Side column */}
                <div className="space-y-3">
                  <Card title="Payment">
                    <div className="flex items-baseline justify-between mb-1.5">
                      <span className="text-base font-medium text-foreground tracking-tight">
                        {formatCurrency(project.paymentReceived)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        of {formatCurrency(project.totalPayment)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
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
                          ? `${formatCurrency(project.outstandingPayment)} due`
                          : "Fully paid"}
                      </span>
                    </div>
                  </Card>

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
              </div>
            </div>
          )}
        </div>
      </main>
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
