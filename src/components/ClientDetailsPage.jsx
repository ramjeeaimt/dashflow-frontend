import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Phone, Building2, MapPin, Plus, Edit2, FileText, ExternalLink,
  MessageSquare, Eye, Trash2, PlusCircle, ArrowLeft, Mail
} from 'lucide-react';
import SendEmailModal from './ui/SendEmailModal';
import { DetailSkeleton } from './ui/Skeleton';
import { useClientStore } from '../store/useClientStore';
import useProjectStore from '../store/useProjectStore';
import Sidebar from './ui/Sidebar';
import Header from './ui/Header';
import InlineProjectForm from './InlineProjectForm';
import uploadService from '../features/upload/uploadService';
import ProjectDetailsModal from '../features/projects/components/ProjectDetailsModal';
import ProjectEditModal from '../features/projects/components/ProjectEditModal';

import useAuthStore from '../store/useAuthStore';

const ClientDetailsPage = () => {

  const { id } = useParams();
  const navigate = useNavigate();
  const { clients, fetchClients, updateClient } = useClientStore();
  const { projects, fetchProjects, deleteProject, createProject } = useProjectStore();
  const { user, isAuthenticated } = useAuthStore();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isProjectFormOpen, setIsProjectFormOpen] = useState(false);
  const [editingInvoiceMessage, setEditingInvoiceMessage] = useState(false);
  const [tempInvoiceMessage, setTempInvoiceMessage] = useState('');
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [viewProjectId, setViewProjectId] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSendEmailOpen, setIsSendEmailOpen] = useState(false);
  const [editProjectId, setEditProjectId] = useState(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);


  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const promises = [];
        if (clients.length === 0) promises.push(fetchClients());
        if (projects.length === 0 && user?.company?.id) promises.push(fetchProjects(user.company.id));

        if (promises.length > 0) {
          await Promise.all(promises);
        }
      } catch (err) {
        console.error("Error loading client details data:", err);
      } finally {
        setIsInitialLoading(false);
      }
    };

    if (user?.company?.id || !isAuthenticated) {
      loadInitialData();
    }
  }, [user?.company?.id, fetchClients, fetchProjects, clients.length, projects.length, isAuthenticated]);

  const client = useMemo(() => {
    // 1. Try to find a real client
    const realClient = clients.find(c => c.id === id || c.clientId === id);
    if (realClient) {
      return {
        ...realClient,
        clientProjects: projects.filter(p => (p.clientEmail || '').toLowerCase() === (realClient.email || '').toLowerCase())
      };
    }

    // 2. Try to find a project acting as a virtual client
    const projectAsClient = projects.find(p => p.id === id);
    if (projectAsClient) {
      return {
        id: projectAsClient.id,
        clientId: null,
        type: 'Virtual',
        name: projectAsClient.clientName || 'Unknown',
        email: projectAsClient.clientEmail,
        company: projectAsClient.clientDetails?.companyName || 'Contractual',
        phone: projectAsClient.contactInfo || '',
        status: 'Active',
        clientProjects: projects.filter(p => (p.clientEmail || '').toLowerCase() === (projectAsClient.clientEmail || '').toLowerCase())
      };
    }

    return null;
  }, [clients, projects, id]);

  if (isInitialLoading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <DetailSkeleton />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-muted/50 p-4">
        <div className="bg-card p-8 rounded-lg border border-border shadow-sm text-center max-w-md w-full">
          <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
            <Building2 className="text-muted-foreground/70" size={32} />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">Entity Not Found</h2>
          <p className="text-muted-foreground mb-6 text-sm">We couldn't find the client or project details you're looking for. It may have been moved or deleted.</p>
          <button
            onClick={() => navigate('/client-management')}
            className="w-full bg-primary text-white py-2.5 rounded-xl font-semibold hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft size={18} />
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const handleUpdateInvoiceMessage = async () => {
    setIsSubmitting(true);
    try {
      await updateClient(client.id, { invoiceMessage: tempInvoiceMessage });
      setEditingInvoiceMessage(false);
      fetchClients();
    } catch (err) {
      alert("Failed to update message");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInlineProjectCreate = async (projectData) => {
    setIsSubmitting(true);
    try {
      await createProject({ ...projectData, clientId: client.id, clientEmail: client.email, clientName: client.name });
      setIsProjectFormOpen(false);
      fetchProjects();
    } catch (err) {
      alert("Failed to create project");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProject = async (projId) => {
    if (!window.confirm("Are you sure you want to delete this project?")) return;
    try {
      await deleteProject(projId);
      fetchProjects();
    } catch (err) {
      alert("Failed to delete project");
    }
  };

  const metaBits = [client.email, client.company].filter((v) => v && String(v).trim() && v !== 'Contractual');
  const addressParts = [
    client.address,
    [client.city, client.state].filter((v) => v && String(v).trim()).join(', '),
    client.pincode,
  ].filter((v) => v && String(v).trim());
  const addressLine = addressParts.join(', ');

  const phaseClass = (phase) => {
    const value = (phase || '').toLowerCase();
    if (value.includes('complete')) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (value.includes('plan')) return 'bg-amber-50 text-amber-700 border-amber-200';
    if (value.includes('progress') || value.includes('active')) return 'bg-primary/10 text-primary border-primary/20';
    return 'bg-muted text-muted-foreground border-border';
  };

  const projectCount = client.clientProjects?.length || 0;

  return (
    <div className="flex min-h-screen bg-background font-sans text-foreground">
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'}`}>
        <Header onToggleSidebar={() => setIsMobileSidebarOpen(true)} />

        <main className="flex-1 pt-14 overflow-y-auto px-3 sm:px-4 md:px-5 py-4">
          <div className="space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="bg-card border border-border rounded-lg px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center font-semibold text-sm overflow-hidden bg-primary/10 text-primary border border-primary/15 shrink-0">
                  {client.logo ? (
                    <img src={client.logo} alt="" className="w-full h-full object-cover" />
                  ) : (
                    client.name?.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <h1 className="text-base font-semibold text-foreground leading-tight truncate">{client.name}</h1>
                  {metaBits.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      {metaBits.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline text-[11px] text-muted-foreground">
                  {projectCount} {projectCount === 1 ? 'project' : 'projects'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsSendEmailOpen(true)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-border bg-card text-foreground text-xs font-medium hover:bg-muted transition-colors"
                >
                  <Mail size={14} className="text-primary" />
                  Send Email
                </button>
                <button
                  type="button"
                  onClick={() => setIsProjectFormOpen(true)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-primary text-white text-xs font-medium hover:bg-primary/90 transition-colors"
                >
                  <Plus size={14} />
                  New project
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row gap-3 items-start">
            <div className="w-full lg:w-[280px] shrink-0 space-y-3">
              <div className="bg-card px-3 py-2.5 rounded-lg border border-border">
                <h4 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Contact</h4>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs">
                    <Phone size={13} className="text-muted-foreground shrink-0" />
                    <span className={client.phone ? 'text-foreground' : 'text-muted-foreground'}>
                      {client.phone || 'No phone'}
                    </span>
                  </div>
                  {client.company && client.company !== 'Contractual' && (
                    <div className="flex items-center gap-2 text-xs">
                      <Building2 size={13} className="text-muted-foreground shrink-0" />
                      <span className="text-foreground truncate">{client.company}</span>
                    </div>
                  )}
                  <div className="flex items-start gap-2 text-xs">
                    <MapPin size={13} className="text-muted-foreground shrink-0 mt-0.5" />
                    <span className={addressLine ? 'text-foreground leading-snug' : 'text-muted-foreground'}>
                      {addressLine || 'No address'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-card px-3 py-2.5 rounded-lg border border-border">
                <div className="flex justify-between items-center mb-2">
                  <h4 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Documents</h4>
                  <label className="cursor-pointer h-6 w-6 inline-flex items-center justify-center rounded-md bg-primary/10 text-primary hover:bg-primary hover:text-white transition-colors">
                    <Plus size={13} />
                    <input
                      type="file"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files[0];
                        if (!file) return;
                        try {
                          setIsSubmitting(true);
                          const res = await uploadService.uploadDocument(file);
                          const updatedDocs = [...(client.documents || []), res.url];
                          await updateClient(client.id, { documents: updatedDocs });
                          fetchClients();
                        } catch (err) { alert("Upload failed"); }
                        finally { setIsSubmitting(false); }
                      }}
                    />
                  </label>
                </div>
                <div className="space-y-1.5">
                  {client.documents && client.documents.length > 0 ? client.documents.map((doc, idx) => (
                    <a key={idx} href={doc} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-2 py-1.5 bg-muted/50 border border-border rounded-md hover:bg-primary/5 transition-colors text-xs text-foreground group">
                      <FileText size={13} className="text-primary shrink-0" />
                      <span className="truncate flex-1">Document {idx + 1}</span>
                      <ExternalLink size={12} className="text-muted-foreground group-hover:text-primary" />
                    </a>
                  )) : (
                    <p className="text-[11px] text-muted-foreground text-center py-2">No documents yet</p>
                  )}
                </div>
              </div>

              <div className="bg-card border border-border px-3 py-2.5 rounded-lg">
                <div className="flex justify-between items-center mb-1.5">
                  <h5 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                    <MessageSquare size={12} className="text-primary" /> Invoice note
                  </h5>
                  {!editingInvoiceMessage ? (
                    <button onClick={() => { setEditingInvoiceMessage(true); setTempInvoiceMessage(client.invoiceMessage || ''); }} className="text-[10px] font-semibold text-primary hover:underline">Edit</button>
                  ) : (
                    <div className="flex gap-2">
                      <button onClick={handleUpdateInvoiceMessage} disabled={isSubmitting} className="text-[10px] font-semibold text-emerald-600">Save</button>
                      <button onClick={() => setEditingInvoiceMessage(false)} className="text-[10px] font-semibold text-muted-foreground">Cancel</button>
                    </div>
                  )}
                </div>
                {editingInvoiceMessage ? (
                  <textarea
                    value={tempInvoiceMessage}
                    onChange={(e) => setTempInvoiceMessage(e.target.value)}
                    placeholder="Shown on invoices for this client"
                    className="w-full text-xs p-2 bg-background border border-border rounded-md h-20 outline-none focus:ring-2 focus:ring-ring resize-none animate-in fade-in duration-200"
                  />
                ) : (
                  <p className={`text-xs leading-relaxed ${client.invoiceMessage ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {client.invoiceMessage || 'No note yet'}
                  </p>
                )}
              </div>
            </div>

            <div className="w-full min-w-0 flex-1">
              <div className="bg-card rounded-lg border border-border overflow-hidden">
                <div className="px-3.5 py-2 border-b border-border flex items-center justify-between gap-2">
                  <h5 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Projects</h5>
                  <button type="button" className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary/80">
                    <FileText size={12} />
                    Batch invoice
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <tbody className="divide-y divide-border/70">
                      {projectCount > 0 ? client.clientProjects.map(proj => (
                        <tr key={proj.id} className="group hover:bg-muted/40 transition-colors">
                          <td className="py-2 px-3.5 min-w-[160px]">
                            <p className="text-[13px] font-medium text-foreground leading-tight">{proj.projectName}</p>
                            {proj.description ? (
                              <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">{proj.description}</p>
                            ) : null}
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <span className={`inline-flex px-1.5 py-0.5 rounded border text-[10px] font-semibold uppercase tracking-wide ${phaseClass(proj.phase)}`}>
                              {proj.phase || '—'}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right whitespace-nowrap">
                            <p className="text-[13px] font-medium text-foreground tabular-nums">
                              ₹{Number(proj.budget || 0).toLocaleString('en-IN')}
                            </p>
                          </td>
                          <td className="py-2 pl-2 pr-2.5 text-right whitespace-nowrap w-[92px]">
                            <div className="flex justify-end gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => { setViewProjectId(proj.id); setIsViewModalOpen(true); }}
                                className="p-1.5 text-muted-foreground hover:text-primary rounded-md hover:bg-background transition-colors"
                                title="View"
                              >
                                <Eye size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => { setEditProjectId(proj.id); setIsEditModalOpen(true); }}
                                className="p-1.5 text-muted-foreground hover:text-primary rounded-md hover:bg-background transition-colors"
                                title="Edit"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProject(proj.id)}
                                className="p-1.5 text-muted-foreground hover:text-rose-600 rounded-md hover:bg-background transition-colors"
                                title="Delete"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )) : (
                        <tr>
                          <td className="py-10 text-center text-xs text-muted-foreground">No projects yet</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <button
                  type="button"
                  onClick={() => setIsProjectFormOpen(true)}
                  className="w-full px-3.5 py-2 border-t border-border text-xs font-medium text-muted-foreground hover:text-primary hover:bg-muted/40 transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <PlusCircle size={14} />
                  Add a project for {client.name}
                </button>
              </div>
            </div>
          </div>
          </div>
        </main>
      </div>

      {isProjectFormOpen && (
        <InlineProjectForm
          client={client}
          onClose={() => setIsProjectFormOpen(false)}
          onSubmit={handleInlineProjectCreate}
          isSubmitting={isSubmitting}
        />
      )}

      {isViewModalOpen && (
        <ProjectDetailsModal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          projectId={viewProjectId}
        />
      )}

      {isEditModalOpen && (
        <ProjectEditModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          projectId={editProjectId}
          onUpdate={() => { fetchProjects(); setIsEditModalOpen(false); }}
        />
      )}
      <SendEmailModal
        isOpen={isSendEmailOpen}
        onClose={() => setIsSendEmailOpen(false)}
        recipientEmail={client.email || ''}
        recipientName={client.name || ''}
        recipientType="Client"
        context={{
          name: client.name || '',
          email: client.email || '',
          company: client.company || user?.company?.name || '',
        }}
        title={`Send Email to ${client.name || 'Client'}`}
        subtitle="Select a template, preview the message, and send to this client."
      />
    </div>
  );
};

export default ClientDetailsPage;
