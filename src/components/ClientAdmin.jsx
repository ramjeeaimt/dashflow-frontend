import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Send, Search, Plus, X, Loader2, Trash2, Users, TrendingUp,
  ChevronRight, Mail, Briefcase, PlusCircle, CheckCircle2,
  Globe, Phone, MapPin, Building2, DollarSign, ArrowRight, ArrowLeft,
  ShieldCheck, CreditCard, Layers, LayoutGrid, Calendar, Clock, FileText,
  Edit2, Save, Github, ExternalLink, Trash, Tag, FolderOpen, Link as LinkIcon, CheckSquare,
  UserPlus, Eye, MessageSquare
} from 'lucide-react';
import { useClientStore } from '../store/useClientStore';
import apiClient from '../api/client';
import Sidebar from './ui/Sidebar';
import Header from './ui/Header';
import { FaRupeeSign } from "react-icons/fa";
import useProjectStore from '../store/useProjectStore';
import useAuthStore from '../store/useAuthStore';
import InlineProjectForm from './InlineProjectForm';
import ImageUpload from './ui/ImageUpload';
import uploadService from '../features/upload/uploadService';
import ProjectDetailsModal from '../features/projects/components/ProjectDetailsModal';
import ProjectEditModal from '../features/projects/components/ProjectEditModal';
import ModalBehavior from './ui/ModalBehavior';
import InvoicesPanel from '../features/clients/InvoicesPanel';

const ClientAdmin = () => {
  const { clients, fetchClients, processInvoice, addClient, updateClient } = useClientStore();
  const { user, isAuthenticated } = useAuthStore();
  const { projects, fetchProjects, updateProject, createProject, deleteProject } = useProjectStore();

  // --- UI CONTROLS ---
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [step, setStep] = useState(1);
  const [isEditing, setIsEditing] = useState(false);
  const [isEditingClient, setIsEditingClient] = useState(false);
  const [editData, setEditData] = useState({});
  const [editClientData, setEditClientData] = useState({});
  const [createBoth, setCreateBoth] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [viewProjectId, setViewProjectId] = useState(null);
  const [isProjectFormOpen, setIsProjectFormOpen] = useState(false);
  const [selectedClientForProject, setSelectedClientForProject] = useState(null);
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);



  // New states for unified management
  const [editingInvoiceMessage, setEditingInvoiceMessage] = useState(null);
  const [tempInvoiceMessage, setTempInvoiceMessage] = useState('');

  // --- FORM STATES ---
  const [newClient, setNewClient] = useState({
    name: '', email: '', phone: '', company: '',
    address: '', city: '', state: '', pincode: '', country: 'India',
    status: 'Lead', source: 'LinkedIn', priority: 'Medium',
    budget: '', currency: 'INR', notes: ''
  });

  const [newProject, setNewProject] = useState({
    projectName: '',
    description: '',
    assigningDate: '',
    deadline: '',
    phase: 'Planning',
    status: 'active',
    totalPayment: '',
    paymentReceived: '',
    budget: '',
    githubLink: '',
    deploymentLink: '',
    contactInfo: '',
    clientEmail: '',
    clientName: ''
  });

  const [invoiceItems, setInvoiceItems] = useState([
    { service: '', isCustom: false, phase: 'Phase 1', quantity: 1, price: 0 }
  ]);
  const [gstNumber, setGstNumber] = useState('');
  const [invoiceCurrency, setInvoiceCurrency] = useState({ code: 'INR', symbol: '₹' });
  // GST: CGST + SGST (same state), IGST (other state) or none (export)
  const [invoiceTaxType, setInvoiceTaxType] = useState('cgst_sgst');
  const [invoiceTaxRate, setInvoiceTaxRate] = useState(18);
  const [invoiceDueDate, setInvoiceDueDate] = useState('');
  const [invoiceRefresh, setInvoiceRefresh] = useState(0);

  useEffect(() => {
    if (isAuthenticated && user?.company?.id) {
      fetchClients();
      if (fetchProjects) {
        fetchProjects(user.company.id);
      }
    }
  }, [isAuthenticated, user?.company?.id, fetchClients, fetchProjects]);

  // Group Projects by Client Email
  const getProjectsByClient = useMemo(() => {
    const projectMap = new Map();
    (projects || []).forEach(project => {
      const clientEmail = (project.clientEmail || '').toLowerCase();
      if (!projectMap.has(clientEmail)) {
        projectMap.set(clientEmail, []);
      }
      projectMap.get(clientEmail).push(project);
    });
    return projectMap;
  }, [projects]);

  // UNIFIED DATA LOGIC: Single row per client/entity
  const combinedData = useMemo(() => {
    const dataMap = new Map();
    const safeClients = Array.isArray(clients) ? clients : [];
    const safeProjects = Array.isArray(projects) ? projects : [];

    // 1. Process real clients first
    safeClients.forEach(c => {
      const emailLower = (c.email || '').toLowerCase();
      dataMap.set(emailLower, {
        id: c.id,
        clientId: c.id,
        type: 'Client',
        name: c.name,
        email: c.email,
        company: c.company || c.companyName || 'N/A',
        phone: c.phone || '',
        status: c.status || 'Lead',
        address: c.address || '',
        city: c.city || '',
        state: c.state || '',
        pincode: c.pincode || '',
        country: c.country || 'India',
        source: c.source || 'Website',
        priority: c.priority || 'Medium',
        budget: Number(c.budget) || 0,
        currency: c.currency || 'INR',
        notes: c.notes || '',
        invoiceMessage: c.invoiceMessage || '',
        logo: c.logo || null,
        documents: c.documents || [],
        clientProjects: getProjectsByClient.get((c.email || '').toLowerCase()) || [],
        searchKey: (c.name + c.email + (c.company || '')).toLowerCase()
      });
    });

    // 2. Process projects to pick up orphans or virtual clients
    safeProjects.forEach(p => {
      const emailLower = (p.clientEmail || '').toLowerCase();
      if (!dataMap.has(emailLower)) {
        // Create a 'Virtual Client' for orphan projects
        dataMap.set(emailLower, {
          id: p.id, // Use project ID as surrogate
          clientId: null,
          type: 'Virtual',
          name: p.clientName || 'Unknown',
          email: p.clientEmail,
          company: p.clientDetails?.companyName || 'Contractual',
          phone: p.contactInfo || '',
          status: 'Active',
          address: '',
          city: '',
          state: '',
          pincode: '',
          country: 'India',
          source: 'Project',
          priority: 'Medium',
          budget: 0,
          currency: 'INR',
          notes: '',
          invoiceMessage: '',
          clientProjects: getProjectsByClient.get(emailLower) || [],
          searchKey: (p.projectName + p.clientEmail).toLowerCase()
        });
      }
    });

    const result = Array.from(dataMap.values());
    console.log("Unified combinedData:", result);

    return result.filter(item =>
      item.searchKey.includes(searchTerm.toLowerCase()) ||
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.email.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [clients, projects, searchTerm, getProjectsByClient]);

  const projectNamesList = useMemo(() => {
    const safeProjects = Array.isArray(projects) ? projects : [];
    return safeProjects.map(p => ({
      id: p.id,
      projectName: p.projectName,
      clientEmail: p.clientEmail,
      clientName: p.clientName,
      description: p.description,
      assigningDate: p.assigningDate,
      deadline: p.deadline,
      phase: p.phase,
      status: p.status,
      totalPayment: p.totalPayment,
      paymentReceived: p.paymentReceived,
      budget: p.budget,
      githubLink: p.githubLink,
      deploymentLink: p.deploymentLink,
      contactInfo: p.contactInfo,
      links: p.links,
      tasks: p.tasks,
      notes: p.notes
    }));
  }, [projects]);

  const clientNamesList = useMemo(() => {
    const safeClients = Array.isArray(clients) ? clients : [];
    return safeClients.map(c => ({ id: c.id, name: c.name, email: c.email }));
  }, [clients]);

  // Handle client selection from dropdown
  const handleClientSelect = (clientId) => {
    const selected = clientNamesList.find(c => c.id === clientId);
    if (selected) {
      setNewClient({
        ...newClient,
        name: selected.name,
        email: selected.email,
      });
      setNewProject({
        ...newProject,
        clientName: selected.name,
        clientEmail: selected.email
      });
    }
  };

  const handleProjectSelect = (projectId) => {
    const selected = projectNamesList.find(p => p.id === projectId);
    if (selected) {
      setEditData({
        id: selected.id,
        projectName: selected.projectName,
        description: selected.description || '',
        assigningDate: selected.assigningDate || '',
        deadline: selected.deadline || '',
        phase: selected.phase || 'Planning',
        status: selected.status || 'active',
        totalPayment: selected.totalPayment || 0,
        paymentReceived: selected.paymentReceived || 0,
        budget: selected.budget || 0,
        githubLink: selected.githubLink || '',
        deploymentLink: selected.deploymentLink || '',
        contactInfo: selected.contactInfo || '',
        clientEmail: selected.clientEmail || '',
        clientName: selected.clientName || '',
        links: selected.links || {},
        tasks: selected.tasks || [],
        notes: selected.notes || ''
      });
      setIsEditing(true);
    }
  };

  const handleClientEditSelect = (clientId) => {
    const selected = clientNamesList.find(c => c.id === clientId);
    if (selected) {
      const clientToEdit = clients.find(c => c.id === clientId);
      if (clientToEdit) {
        setEditClientData({
          id: clientToEdit.id,
          name: clientToEdit.name || '',
          email: clientToEdit.email || '',
          phone: clientToEdit.phone || '',
          company: clientToEdit.company || '',
          address: clientToEdit.address || '',
          city: clientToEdit.city || '',
          state: clientToEdit.state || '',
          pincode: clientToEdit.pincode || '',
          country: clientToEdit.country || 'India',
          status: clientToEdit.status || 'Lead',
          source: clientToEdit.source || 'LinkedIn',
          priority: clientToEdit.priority || 'Medium',
          budget: clientToEdit.budget || '',
          currency: clientToEdit.currency || 'INR',
          notes: clientToEdit.notes || ''
        });
        setIsEditingClient(true);
      }
    }
  };

  const handleUpdateProject = async () => {
    if (!updateProject || !user?.company?.id) {
      alert("Update project function is not available");
      return;
    }

    setIsSubmitting(true);
    try {
      const updatePayload = {
        projectName: editData.projectName,
        description: editData.description,
        assigningDate: editData.assigningDate,
        deadline: editData.deadline,
        phase: editData.phase,
        status: editData.status,
        totalPayment: editData.totalPayment,
        paymentReceived: editData.paymentReceived,
        budget: editData.budget,
        githubLink: editData.githubLink,
        deploymentLink: editData.deploymentLink,
        contactInfo: editData.contactInfo,
        links: editData.links,
        tasks: editData.tasks,
        notes: editData.notes
      };

      await updateProject(editData.id, updatePayload, user.company.id);
      alert("Project updated successfully!");
      setIsEditing(false);
      setEditData({});
      if (fetchProjects && user?.company?.id) {
        fetchProjects(user.company.id);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to update project: " + (err.response?.data?.message || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateClient = async () => {
    if (!updateClient) {
      alert("Update client function is not available");
      return;
    }

    setIsSubmitting(true);
    try {
      const updatePayload = {
        name: editClientData.name,
        email: editClientData.email,
        phone: editClientData.phone,
        company: editClientData.company,
        address: editClientData.address,
        city: editClientData.city,
        state: editClientData.state,
        pincode: editClientData.pincode,
        country: editClientData.country,
        status: editClientData.status,
        source: editClientData.source,
        priority: editClientData.priority,
        budget: editClientData.budget,
        currency: editClientData.currency,
        notes: editClientData.notes,
        logo: editClientData.logo,
        documents: editClientData.documents
      };

      await updateClient(editClientData.id, updatePayload);
      alert("Client updated successfully!");
      setIsEditingClient(false);
      setEditClientData({});
      if (fetchClients) {
        fetchClients();
      }
    } catch (err) {
      console.error(err);
      alert("Failed to update client: " + (err.response?.data?.message || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  // NEW: Handle inline project creation for specific client
  const handleInlineProjectCreate = async (projectData) => {
    if (!createProject || !user?.company?.id) {
      alert("Create project function is not available");
      return;
    }

    setIsSubmitting(true);
    try {
      const projectPayload = {
        ...projectData,
        assigningDate: projectData.assigningDate || null,
        deadline: projectData.deadline || null,
        companyId: user.company.id
      };

      console.log("Creating project for client:", projectPayload);
      await createProject(projectPayload, user.company.id);
      alert("Project created successfully!");

      // Close the form
      setIsProjectFormOpen(false);
      setSelectedClientForProject(null);

      // Refresh projects list
      if (fetchProjects && user?.company?.id) {
        await fetchProjects(user.company.id);
      }

    } catch (err) {
      console.error("Create project error:", err);
      const errorMessage = err.response?.data?.message || err.message || "Unknown error";
      alert(`Failed to create project: ${errorMessage}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateProject = async () => {
    if (!createProject || !user?.company?.id) {
      alert("Create project function is not available");
      return;
    }

    setIsSubmitting(true);
    try {
      const projectPayload = {
        projectName: newProject.projectName,
        description: newProject.description,
        assigningDate: newProject.assigningDate || null,
        deadline: newProject.deadline || null,
        phase: newProject.phase,
        status: newProject.status,
        totalPayment: Number(newProject.totalPayment) || 0,
        paymentReceived: Number(newProject.paymentReceived) || 0,
        budget: Number(newProject.budget) || 0,
        githubLink: newProject.githubLink,
        deploymentLink: newProject.deploymentLink,
        contactInfo: newProject.contactInfo,
        clientEmail: newProject.clientEmail || newClient.email,
        clientName: newProject.clientName || newClient.name,
        companyId: user.company.id
      };

      await createProject(projectPayload, user.company.id);
      alert("Project created successfully!");

      setNewProject({
        projectName: '',
        description: '',
        assigningDate: '',
        deadline: '',
        phase: 'Planning',
        status: 'active',
        totalPayment: '',
        paymentReceived: '',
        budget: '',
        githubLink: '',
        deploymentLink: '',
        contactInfo: '',
        clientEmail: '',
        clientName: ''
      });

      if (fetchProjects && user?.company?.id) {
        fetchProjects(user.company.id);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to create project: " + (err.response?.data?.message || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateBoth = async () => {
    if (!addClient || !createProject || !user?.company?.id) {
      alert("Required functions are not available");
      return;
    }

    setIsSubmitting(true);
    try {
      await addClient({ ...newClient, companyId: user.company.id });
      await new Promise(resolve => setTimeout(resolve, 500));

      const projectPayload = {
        projectName: newProject.projectName,
        description: newProject.description,
        assigningDate: newProject.assigningDate || null,
        deadline: newProject.deadline || null,
        phase: newProject.phase,
        status: newProject.status,
        totalPayment: Number(newProject.totalPayment) || 0,
        paymentReceived: Number(newProject.paymentReceived) || 0,
        budget: Number(newProject.budget) || 0,
        githubLink: newProject.githubLink,
        deploymentLink: newProject.deploymentLink,
        contactInfo: newProject.contactInfo,
        clientEmail: newClient.email,
        clientName: newClient.name,
        companyId: user.company.id
      };

      await createProject(projectPayload, user.company.id);

      alert("Client and Project created successfully!");
      setIsClientModalOpen(false);
      setStep(1);
      setCreateBoth(false);
      setNewClient({
        name: '', email: '', phone: '', company: '',
        address: '', city: '', state: '', pincode: '', country: 'India',
        status: 'Lead', source: 'LinkedIn', priority: 'Medium',
        budget: '', currency: 'INR', notes: ''
      });
      setNewProject({
        projectName: '',
        description: '',
        assigningDate: '',
        deadline: '',
        phase: 'Planning',
        status: 'active',
        totalPayment: '',
        paymentReceived: '',
        budget: '',
        githubLink: '',
        deploymentLink: '',
        contactInfo: '',
        clientEmail: '',
        clientName: ''
      });
      if (fetchClients) fetchClients();
      if (fetchProjects && user?.company?.id) fetchProjects(user.company.id);
    } catch (err) {
      console.error(err);
      alert("Error creating client and project: " + (err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditChange = (field, value) => {
    setEditData({ ...editData, [field]: value });
  };

  const handleClientEditChange = (field, value) => {
    setEditClientData({ ...editClientData, [field]: value });
  };

  const handleProjectChange = (field, value) => {
    setNewProject({ ...newProject, [field]: value });
  };

  const handleNextStep = () => setStep(prev => prev + 1);
  const handlePrevStep = () => setStep(prev => prev - 1);

  const handleCreateClient = async (e) => {
    e.preventDefault();
    if (!addClient) {
      alert("Add client function is not available");
      return;
    }

    setIsSubmitting(true);
    try {
      await addClient({ ...newClient, companyId: user?.company?.id });
      setIsClientModalOpen(false);
      setStep(1);
      setCreateBoth(false);
      setNewClient({
        name: '', email: '', phone: '', company: '',
        address: '', city: '', state: '', pincode: '', country: 'India',
        status: 'Lead', source: 'LinkedIn', priority: 'Medium',
        budget: '', currency: 'INR', notes: ''
      });
      if (fetchClients) fetchClients();
    } catch (err) {
      console.error(err);
      alert("Error adding client");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendInvoice = async () => {
    if (!selectedEntity || !processInvoice) {
      alert("Please select a client/project to invoice");
      return;
    }

    setIsSubmitting(true);
    try {
      let clientId, clientEmail, clientName;

      if (selectedEntity.type === 'Client') {
        clientId = selectedEntity.id;
        clientEmail = selectedEntity.email;
        clientName = selectedEntity.name;
      } else {
        clientEmail = selectedEntity.clientEmail || selectedEntity.email;
        clientName = selectedEntity.clientName || selectedEntity.name;
        const matchingClient = clients.find(c => c.email === clientEmail);
        clientId = matchingClient?.id || null;
      }

      const invoicePayload = {
        items: invoiceItems,
        total: subtotal,
        currency: invoiceCurrency.code,
        currencySymbol: invoiceCurrency.symbol,
        taxType: invoiceTaxType,
        taxRate: invoiceTaxType === 'none' ? 0 : Number(invoiceTaxRate) || 0,
        dueDate: invoiceDueDate || undefined,
        gstNumber: gstNumber,
        clientEmail: clientEmail,
        clientName: clientName,
        projectId: selectedEntity.type === 'Project' ? selectedEntity.id : null,
        projectName: selectedEntity.type === 'Project' ? (selectedEntity.projectName || selectedEntity.name) : null
      };

      if (clientId) {
        await processInvoice(clientId, invoicePayload);
      } else {
        // Project whose client has no client record: name and email go in the body
        await apiClient.post('/api/clients/send-invoice', invoicePayload);
      }

      alert(`Invoice sent successfully to ${clientName || clientEmail}!`);
      setIsInvoiceModalOpen(false);
      setInvoiceItems([{ service: '', isCustom: false, phase: 'Phase 1', quantity: 1, price: 0 }]);
      setGstNumber('');
      setInvoiceDueDate('');
      setSelectedEntity(null);
      setInvoiceRefresh((n) => n + 1);
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message;
      // The invoice was saved as a draft but the email failed: it is in the
      // list below and can be sent again from there (no second invoice).
      if (err.response?.data?.invoiceId) {
        setIsInvoiceModalOpen(false);
        setSelectedEntity(null);
        setInvoiceRefresh((n) => n + 1);
      }
      alert("Failed to send invoice: " + (Array.isArray(msg) ? msg.join(', ') : msg || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateInvItem = (idx, field, val) => {
    const updated = [...invoiceItems];
    if (field === 'service' && val === 'CUSTOM_ENTRY') {
      updated[idx].isCustom = true;
      updated[idx].service = '';
    } else {
      updated[idx][field] = val;
    }
    setInvoiceItems(updated);
  };

  const addInvoiceItem = () => {
    setInvoiceItems([...invoiceItems, { service: '', isCustom: false, phase: 'Phase 1', quantity: 1, price: 0 }]);
  };

  const removeInvoiceItem = (idx) => {
    setInvoiceItems(invoiceItems.filter((_, i) => i !== idx));
  };

  const subtotal = invoiceItems.reduce((acc, i) => acc + ((Number(i.quantity) || 0) * (Number(i.price) || 0)), 0);
  const effectiveTaxRate = invoiceTaxType === 'none' ? 0 : Number(invoiceTaxRate) || 0;
  const taxAmount = Math.round(subtotal * effectiveTaxRate) / 100;
  const grandTotal = subtotal + taxAmount;

  const handleDeleteProject = async (id) => {
    if (!window.confirm("Are you sure you want to delete this project?")) return;
    try {
      await deleteProject(id, user.company.id);
      alert("Project deleted successfully!");
    } catch (err) {
      alert("Failed to delete project");
    }
  };

  const handleUpdateInvoiceMessage = async (clientId, message) => {
    setIsSubmitting(true);
    try {
      await updateClient(clientId, { invoiceMessage: message });
      setEditingInvoiceMessage(null);
      fetchClients();
    } catch (err) {
      alert("Failed to update message");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGenerateInvoiceClick = (entity) => {
    setSelectedEntity(entity);
    // A client abroad usually pays no GST (export); change it on the form if needed
    const abroad = entity?.country && !/^india$/i.test(String(entity.country).trim());
    setInvoiceTaxType(abroad ? 'none' : 'cgst_sgst');
    setInvoiceTaxRate(18);
    setIsInvoiceModalOpen(true);
  };

  const totalEntities = combinedData.length;
  const estimatedRevenue = combinedData.reduce((acc, item) => {
    const projSum = item.clientProjects?.reduce((sum, p) => sum + (Number(p.paymentReceived) || 0), 0) || 0;
    return acc + projSum;
  }, 0);
  const activeWorkflows = projects?.filter(p => p.status === 'active').length || 0;

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const toggleMobileSidebar = () => {
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  };

  const handleToggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  return (
    <div className="flex min-h-screen bg-muted/50 font-sans text-foreground overflow-hidden">
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'}`}>
        <Header onToggleSidebar={toggleMobileSidebar} />

        <main className="flex-1 pt-14 overflow-y-auto px-3 sm:px-4 md:px-5 py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <p className="text-xs text-muted-foreground">Clients, projects, and relationships</p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative sm:w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
                <input
                  type="text"
                  placeholder="Search clients, projects..."
                  className="w-full h-8 pl-8 pr-3 bg-card border border-border rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-ring"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <button
                onClick={() => { setStep(1); setIsClientModalOpen(true); }}
                className="inline-flex items-center justify-center gap-1.5 h-8 px-3 bg-primary text-white rounded-md text-xs font-medium hover:bg-primary/90 transition-colors"
              >
                <Plus size={14} /> Add Client
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 mb-3">
            <div className="bg-card border border-border rounded-lg px-3.5 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Network</p>
                <p className="text-lg font-semibold text-foreground leading-tight mt-0.5">{totalEntities}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Clients & projects</p>
              </div>
              <div className="w-8 h-8 bg-primary/10 text-primary rounded-md flex items-center justify-center shrink-0">
                <Users size={16} />
              </div>
            </div>

            <div className="bg-card border border-border rounded-lg px-3.5 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Revenue (MTD)</p>
                <p className="text-lg font-semibold text-foreground leading-tight mt-0.5 truncate">₹{estimatedRevenue.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">From invoices</p>
              </div>
              <div className="w-8 h-8 bg-emerald-50 text-emerald-600 rounded-md flex items-center justify-center shrink-0">
                <FaRupeeSign size={14} />
              </div>
            </div>

            <div className="bg-card border border-border rounded-lg px-3.5 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Workflows</p>
                <p className="text-lg font-semibold text-foreground leading-tight mt-0.5">{activeWorkflows}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Running projects</p>
              </div>
              <div className="w-8 h-8 bg-primary/10 text-primary rounded-md flex items-center justify-center shrink-0">
                <TrendingUp size={16} />
              </div>
            </div>
          </div>

          {/* List Section with Enhanced Cards */}
          {combinedData.length === 0 ? (
            <div className="bg-card border border-border rounded-lg p-8 text-center">
              <div className="w-16 h-16 mx-auto bg-muted rounded-full flex items-center justify-center mb-4">
                <Users size={32} className="text-muted-foreground/70" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">No Entities Found</h3>
              <p className="text-muted-foreground mb-6">Get started by adding your first client or project</p>
              <button
                onClick={() => { setStep(1); setIsClientModalOpen(true); }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors"
              >
                <Plus size={16} /> Add First Entity
              </button>
            </div>
          ) : (
            <div className="bg-card border border-border rounded-lg overflow-hidden divide-y divide-border">
              {combinedData.map((item) => (
                <div
                  key={item.id}
                  className="bg-card transition-colors cursor-pointer hover:bg-muted/50"
                >
                  <div className="px-3 py-2 flex items-center justify-between" onClick={() => navigate(`/client-details/${item.id}`)}>
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-md flex items-center justify-center font-semibold text-xs overflow-hidden bg-muted border border-border shrink-0">
                        {item.logo ? (
                          <img src={item.logo} alt="Logo" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-border text-muted-foreground">
                            {item.name?.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <p className="text-xs font-medium text-foreground truncate">{item.name}</p>
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider bg-muted text-muted-foreground border border-border shrink-0">
                            {item.clientId ? 'Client' : 'Project'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                          <span className="flex items-center gap-1">{item.email}</span>
                          <span className="text-slate-200">•</span>
                          <span>{item.company}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 mr-4 border-r border-border pr-4">
                          <a 
                            href={`tel:${item.phone}`} 
                            onClick={(e) => e.stopPropagation()}
                            className="p-1 text-muted-foreground/70 hover:text-emerald-600 transition-colors"
                            title="Call Client"
                          >
                            <Phone size={14} />
                          </a>
                          <a 
                            href={`https://wa.me/${item.phone?.replace(/[^0-9]/g, '')}`} 
                            target="_blank" 
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1 text-muted-foreground/70 hover:text-green-600 transition-colors"
                            title="WhatsApp Client"
                          >
                            <MessageSquare size={14} />
                          </a>
                          <a 
                            href={`mailto:${item.email}`} 
                            onClick={(e) => e.stopPropagation()}
                            className="p-1 text-muted-foreground/70 hover:text-primary transition-colors"
                            title="Gmail Client"
                          >
                            <Mail size={14} />
                          </a>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedClientForProject(item);
                              setIsProjectFormOpen(true);
                            }}
                            className="p-1 text-muted-foreground/70 hover:text-primary transition-colors"
                            title="Add Project"
                          >
                            <PlusCircle size={14} />
                          </button>
                        </div>
                      <div className="hidden md:block text-right min-w-[60px]">
                        <p className="text-[9px] font-bold text-muted-foreground/70 uppercase tracking-wide leading-none mb-1">Projects</p>
                        <p className="text-xs font-semibold text-foreground leading-none tabular-nums">{item.clientProjects?.length || 0}</p>
                      </div>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground/70 group-hover:text-primary`}>
                        <ChevronRight size={16} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <InvoicesPanel refreshKey={invoiceRefresh} />
        </main>
      </div>

      {/* INLINE PROJECT FORM MODAL */}
      {isProjectFormOpen && selectedClientForProject && (
        <InlineProjectForm
          client={selectedClientForProject}
          onClose={() => {
            setIsProjectFormOpen(false);
            setSelectedClientForProject(null);
          }}
          onSubmit={handleInlineProjectCreate}
          isSubmitting={isSubmitting}
        />
      )}

      {/* EDIT PROJECT MODAL */}
      {isEditing && editData.id  && <ModalBehavior onClose={() => { setIsEditing(false); setEditData({}); }} />}
      {isEditing && editData.id && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-card w-full max-w-3xl rounded-lg shadow-sm overflow-hidden">
            <div className="px-5 py-4 bg-muted/50 border-b border-border flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-foreground">Edit Project</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Update complete project details</p>
              </div>
              <button onClick={() => { setIsEditing(false); setEditData({}); }} className="p-1.5 text-muted-foreground/70 hover:text-muted-foreground rounded-lg">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 max-h-[70vh] overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Select Project</label>
                <select
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  onChange={(e) => handleProjectSelect(e.target.value)}
                  value={editData.id || ""}
                >
                  <option value="">-- Select Project --</option>
                  {projectNamesList.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.projectName} - {project.clientName || project.clientEmail}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-border my-2"></div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Project Name</label>
                <input
                  type="text"
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  value={editData.projectName || ''}
                  onChange={(e) => handleEditChange('projectName', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Description</label>
                <textarea
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  rows="3"
                  value={editData.description || ''}
                  onChange={(e) => handleEditChange('description', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Start Date</label>
                  <input
                    type="date"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editData.assigningDate ? editData.assigningDate.split('T')[0] : ''}
                    onChange={(e) => handleEditChange('assigningDate', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Deadline</label>
                  <input
                    type="date"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editData.deadline ? editData.deadline.split('T')[0] : ''}
                    onChange={(e) => handleEditChange('deadline', e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Phase</label>
                  <select
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editData.phase || 'Planning'}
                    onChange={(e) => handleEditChange('phase', e.target.value)}
                  >
                    <option value="Planning">Planning</option>
                    <option value="Development">Development</option>
                    <option value="Testing">Testing</option>
                    <option value="Deployment">Deployment</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Status</label>
                  <select
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editData.status || 'active'}
                    onChange={(e) => handleEditChange('status', e.target.value)}
                  >
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                    <option value="on-hold">On Hold</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Budget (₹)</label>
                  <input
                    type="number"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editData.budget || 0}
                    onChange={(e) => handleEditChange('budget', parseInt(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Total Payment (₹)</label>
                  <input
                    type="number"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editData.totalPayment || 0}
                    onChange={(e) => handleEditChange('totalPayment', parseInt(e.target.value) || 0)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Payment Received (₹)</label>
                  <input
                    type="number"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editData.paymentReceived || 0}
                    onChange={(e) => handleEditChange('paymentReceived', parseInt(e.target.value) || 0)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Contact Info</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editData.contactInfo || ''}
                    onChange={(e) => handleEditChange('contactInfo', e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">GitHub Link</label>
                <input
                  type="url"
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  value={editData.githubLink || ''}
                  onChange={(e) => handleEditChange('githubLink', e.target.value)}
                  placeholder="https://github.com/..."
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Deployment Link</label>
                <input
                  type="url"
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  value={editData.deploymentLink || ''}
                  onChange={(e) => handleEditChange('deploymentLink', e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Additional Notes</label>
                <textarea
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  rows="2"
                  value={editData.notes || ''}
                  onChange={(e) => handleEditChange('notes', e.target.value)}
                  placeholder="Additional project notes..."
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-muted/50 border-t border-border flex justify-end gap-3">
              <button
                onClick={() => { setIsEditing(false); setEditData({}); }}
                className="px-3 py-1.5 text-sm border border-border rounded-lg text-foreground/80 hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateProject}
                disabled={isSubmitting}
                className="px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT CLIENT MODAL */}
      {isEditingClient && editClientData.id  && <ModalBehavior onClose={() => { setIsEditingClient(false); setEditClientData({}); }} />}
      {isEditingClient && editClientData.id && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-card w-full max-w-2xl rounded-lg shadow-sm overflow-hidden">
            <div className="px-5 py-4 bg-muted/50 border-b border-border flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-foreground">Edit Client</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Update client details</p>
              </div>
              <button onClick={() => { setIsEditingClient(false); setEditClientData({}); }} className="p-1.5 text-muted-foreground/70 hover:text-muted-foreground rounded-lg">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 max-h-[60vh] overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Select Client</label>
                <select
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  onChange={(e) => handleClientEditSelect(e.target.value)}
                  value={editClientData.id || ""}
                >
                  <option value="">-- Select Client --</option>
                  {clientNamesList.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name} - {client.email}
                    </option>
                  ))}
                </select>
              </div>

              <div className="border-t border-border my-2"></div>

              <div className="flex flex-col items-center gap-3 p-4 bg-muted/50 rounded-xl border border-dashed border-border">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wide">Company Logo</p>
                <ImageUpload
                  initialImage={editClientData.logo}
                  initials={editClientData.name?.charAt(0)}
                  onUploadSuccess={(url) => setEditClientData(prev => ({ ...prev, logo: url }))}
                />
                <p className="text-[10px] text-muted-foreground/70 italic text-center">Change your client's branding logo here</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Full Name *</label>
                <input
                  type="text"
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  value={editClientData.name || ''}
                  onChange={(e) => handleClientEditChange('name', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Email *</label>
                <input
                  type="email"
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  value={editClientData.email || ''}
                  onChange={(e) => handleClientEditChange('email', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Phone</label>
                <input
                  type="tel"
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  value={editClientData.phone || ''}
                  onChange={(e) => handleClientEditChange('phone', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Company</label>
                <input
                  type="text"
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  value={editClientData.company || ''}
                  onChange={(e) => handleClientEditChange('company', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Address</label>
                <textarea
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  rows="2"
                  value={editClientData.address || ''}
                  onChange={(e) => handleClientEditChange('address', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">City</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editClientData.city || ''}
                    onChange={(e) => handleClientEditChange('city', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">State</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editClientData.state || ''}
                    onChange={(e) => handleClientEditChange('state', e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Pincode</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editClientData.pincode || ''}
                    onChange={(e) => handleClientEditChange('pincode', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Country</label>
                  <input
                    type="text"
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editClientData.country || 'India'}
                    onChange={(e) => handleClientEditChange('country', e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Status</label>
                  <select
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editClientData.status || 'Lead'}
                    onChange={(e) => handleClientEditChange('status', e.target.value)}
                  >
                    <option value="Lead">Lead</option>
                    <option value="Negotiation">Negotiation</option>
                    <option value="Active">Active</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-foreground/80 mb-1">Priority</label>
                  <select
                    className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                    value={editClientData.priority || 'Medium'}
                    onChange={(e) => handleClientEditChange('priority', e.target.value)}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Budget</label>
                <input
                  type="text"
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  value={editClientData.budget || ''}
                  onChange={(e) => handleClientEditChange('budget', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Currency</label>
                <select
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  value={editClientData.currency || 'INR'}
                  onChange={(e) => handleClientEditChange('currency', e.target.value)}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground/80 mb-1">Notes</label>
                <textarea
                  className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                  rows="2"
                  value={editClientData.notes || ''}
                  onChange={(e) => handleClientEditChange('notes', e.target.value)}
                  placeholder="Additional notes about the client..."
                />
              </div>
            </div>

            <div className="px-5 py-3 bg-muted/50 border-t border-border flex justify-end gap-3">
              <button
                onClick={() => { setIsEditingClient(false); setEditClientData({}); }}
                className="px-3 py-1.5 text-sm border border-border rounded-lg text-foreground/80 hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateClient}
                disabled={isSubmitting}
                className="px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center gap-2"
              >
                {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REGISTER CLIENT MODAL */}
      {isClientModalOpen  && <ModalBehavior onClose={() => setIsClientModalOpen(false)} />}
      {isClientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-card w-full max-w-2xl rounded-lg shadow-sm overflow-hidden">
            <div className="px-5 py-4 bg-muted/50 border-b border-border">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-bold text-foreground">Register Client & Project</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">4-step registration process</p>
                </div>
                <button onClick={() => setIsClientModalOpen(false)} className="p-1.5 text-muted-foreground/70 hover:text-muted-foreground rounded-lg">
                  <X size={18} />
                </button>
              </div>

              <div className="flex items-center justify-between mt-5">
                {[1, 2, 3, 4].map((s) => (
                  <React.Fragment key={s}>
                    <div className="flex flex-col items-center">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold ${step >= s ? 'bg-primary text-white' : 'bg-muted text-muted-foreground'
 }`}>
                        {step > s ? <CheckCircle2 size={14} /> : s}
                      </div>
                      <span className="text-xs text-muted-foreground mt-1">
                        {s === 1 ? 'Identity' : s === 2 ? 'Business' : s === 3 ? 'Address' : 'Project'}
                      </span>
                    </div>
                    {s < 4 && (
                      <div className={`flex-1 h-0.5 mx-2 ${step > s ? 'bg-primary' : 'bg-muted'}`} />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            <form onSubmit={handleCreateClient}>
              <div className="p-5 max-h-[60vh] overflow-y-auto">
                {/* STEP 1: IDENTITY */}
                {step === 1 && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Select Existing Client</label>
                      <select
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        onChange={(e) => handleClientSelect(e.target.value)}
                        value=""
                      >
                        <option value="">-- Select Client (Optional) --</option>
                        {clientNamesList.map((client) => (
                          <option key={client.id} value={client.id}>
                            {client.name} - {client.email}
                          </option>
                        ))}
                      </select>
                      <p className="text-xs text-muted-foreground/70 mt-1">Or fill details below for new client</p>
                    </div>

                    <div className="border-t border-border my-2"></div>

                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Full Name *</label>
                      <input
                        type="text"
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        required
                        value={newClient.name}
                        onChange={e => setNewClient({ ...newClient, name: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Email *</label>
                      <input
                        type="email"
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        required
                        value={newClient.email}
                        onChange={e => setNewClient({ ...newClient, email: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Phone</label>
                      <input
                        type="tel"
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newClient.phone}
                        onChange={e => setNewClient({ ...newClient, phone: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Lead Source</label>
                      <select
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newClient.source}
                        onChange={e => setNewClient({ ...newClient, source: e.target.value })}
                      >
                        <option value="LinkedIn">LinkedIn</option>
                        <option value="Website">Website</option>
                        <option value="Referral">Referral</option>
                        <option value="Cold Call">Cold Call</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* STEP 2: BUSINESS */}
                {step === 2 && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Company</label>
                      <input
                        type="text"
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newClient.company}
                        onChange={e => setNewClient({ ...newClient, company: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Budget</label>
                      <input
                        type="text"
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newClient.budget}
                        onChange={e => setNewClient({ ...newClient, budget: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Currency</label>
                      <select
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newClient.currency}
                        onChange={e => setNewClient({ ...newClient, currency: e.target.value })}
                      >
                        <option value="INR">INR (₹)</option>
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Priority</label>
                      <select
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newClient.priority}
                        onChange={e => setNewClient({ ...newClient, priority: e.target.value })}
                      >
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Status</label>
                      <select
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newClient.status}
                        onChange={e => setNewClient({ ...newClient, status: e.target.value })}
                      >
                        <option value="Lead">Lead</option>
                        <option value="Negotiation">Negotiation</option>
                        <option value="Active">Active</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Notes</label>
                      <textarea
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        rows="2"
                        value={newClient.notes}
                        onChange={e => setNewClient({ ...newClient, notes: e.target.value })}
                        placeholder="Additional notes..."
                      />
                    </div>
                  </div>
                )}

                {/* STEP 3: ADDRESS */}
                {step === 3 && (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Address</label>
                      <textarea
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        rows="2"
                        value={newClient.address}
                        onChange={e => setNewClient({ ...newClient, address: e.target.value })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">City</label>
                        <input
                          type="text"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newClient.city}
                          onChange={e => setNewClient({ ...newClient, city: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">State</label>
                        <input
                          type="text"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newClient.state}
                          onChange={e => setNewClient({ ...newClient, state: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Pincode</label>
                        <input
                          type="text"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newClient.pincode}
                          onChange={e => setNewClient({ ...newClient, pincode: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Country</label>
                        <input
                          type="text"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newClient.country}
                          onChange={e => setNewClient({ ...newClient, country: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 4: PROJECT DETAILS */}
                {step === 4 && (
                  <div className="space-y-3">
                    <div className="bg-primary/10 p-3 rounded-lg mb-2">
                      <p className="text-xs text-primary font-medium">Project Information (Optional)</p>
                      <p className="text-xs text-primary mt-1">Add project details for this client</p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Project Name</label>
                      <input
                        type="text"
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newProject.projectName}
                        onChange={e => handleProjectChange('projectName', e.target.value)}
                        placeholder="Enter project name"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Description</label>
                      <textarea
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        rows="2"
                        value={newProject.description}
                        onChange={e => handleProjectChange('description', e.target.value)}
                        placeholder="Project description"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Start Date</label>
                        <input
                          type="date"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newProject.assigningDate}
                          onChange={e => handleProjectChange('assigningDate', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Deadline</label>
                        <input
                          type="date"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newProject.deadline}
                          onChange={e => handleProjectChange('deadline', e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Budget (₹)</label>
                        <input
                          type="number"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newProject.budget}
                          onChange={e => handleProjectChange('budget', parseInt(e.target.value) || 0)}
                          placeholder="0"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Total Payment (₹)</label>
                        <input
                          type="number"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newProject.totalPayment}
                          onChange={e => handleProjectChange('totalPayment', parseInt(e.target.value) || 0)}
                          placeholder="0"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Payment Received (₹)</label>
                        <input
                          type="number"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newProject.paymentReceived}
                          onChange={e => handleProjectChange('paymentReceived', parseInt(e.target.value) || 0)}
                          placeholder="0"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Phase</label>
                        <select
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newProject.phase}
                          onChange={e => handleProjectChange('phase', e.target.value)}
                        >
                          <option value="Planning">Planning</option>
                          <option value="Development">Development</option>
                          <option value="Testing">Testing</option>
                          <option value="Deployment">Deployment</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Status</label>
                        <select
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newProject.status}
                          onChange={e => handleProjectChange('status', e.target.value)}
                        >
                          <option value="active">Active</option>
                          <option value="pending">Pending</option>
                          <option value="completed">Completed</option>
                          <option value="on-hold">On Hold</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-foreground/80 mb-1">Contact Info</label>
                        <input
                          type="text"
                          className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                          value={newProject.contactInfo}
                          onChange={e => handleProjectChange('contactInfo', e.target.value)}
                          placeholder="Contact number"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">GitHub Link</label>
                      <input
                        type="url"
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newProject.githubLink}
                        onChange={e => handleProjectChange('githubLink', e.target.value)}
                        placeholder="https://github.com/..."
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-foreground/80 mb-1">Deployment Link</label>
                      <input
                        type="url"
                        className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                        value={newProject.deploymentLink}
                        onChange={e => handleProjectChange('deploymentLink', e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="px-5 py-3 bg-muted/50 border-t border-border flex justify-between">
                {step > 1 && (
                  <button type="button" onClick={handlePrevStep} className="px-3 py-1.5 text-sm border border-border rounded-lg text-foreground/80 hover:bg-muted">
                    <ArrowLeft size={14} className="inline mr-1" /> Back
                  </button>
                )}
                {step < 4 ? (
                  <button type="button" onClick={handleNextStep} className="ml-auto px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary/90">
                    Next <ArrowRight size={14} className="inline ml-1" />
                  </button>
                ) : (
                  <div className="ml-auto flex gap-3">
                    <button
                      type="button"
                      onClick={handleCreateBoth}
                      disabled={isSubmitting}
                      className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
                    >
                      {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <PlusCircle size={14} />}
                      {isSubmitting ? 'Creating...' : 'Create Both (Client & Project)'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateProject}
                      disabled={isSubmitting}
                      className="px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2"
                    >
                      {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Briefcase size={14} />}
                      {isSubmitting ? 'Creating...' : 'Create Project Only'}
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2"
                    >
                      {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                      {isSubmitting ? 'Saving...' : 'Save Client Only'}
                    </button>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INVOICE MODAL */}
      {isInvoiceModalOpen && selectedEntity  && <ModalBehavior onClose={() => { setIsInvoiceModalOpen(false); setSelectedEntity(null); }} />}
      {isInvoiceModalOpen && selectedEntity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 overflow-y-auto">
          <div className="bg-card w-full max-w-4xl rounded-lg shadow-sm flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-border flex justify-between items-center bg-muted/50">
              <div>
                <h2 className="text-lg font-bold text-foreground">Create Invoice</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  To: <span className="text-primary font-medium">
                    {selectedEntity.type === 'Project' ? selectedEntity.clientName || selectedEntity.name : selectedEntity.name}
                  </span>
                  {selectedEntity.type === 'Project' && (
                    <span className="text-muted-foreground/70 ml-2">(Project: {selectedEntity.name})</span>
                  )}
                </p>
              </div>
              <button onClick={() => { setIsInvoiceModalOpen(false); setSelectedEntity(null); }} className="p-1.5 text-muted-foreground/70 hover:text-muted-foreground rounded-lg">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-5">
                  <div>
                    <label className="block text-xs font-medium text-foreground/80 mb-1">Client GST number (shown on the invoice)</label>
                    <input
                      className="w-full px-3 py-1.5 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring"
                      placeholder="27XXXXXXXXXXXXZ1"
                      value={gstNumber}
                      onChange={e => setGstNumber(e.target.value)}
                    />
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <h4 className="text-sm font-medium text-foreground/80">Invoice Items</h4>
                      <button onClick={addInvoiceItem} className="text-xs text-primary hover:text-primary flex items-center gap-1">
                        <PlusCircle size={14} /> Add Item
                      </button>
                    </div>

                    <div className="space-y-2">
                      {invoiceItems.map((item, idx) => (
                        <div key={idx} className="bg-muted/50 border border-border rounded-lg p-3">
                          <div className="grid grid-cols-12 gap-2">
                            <div className="col-span-5">
                              {item.isCustom ? (
                                <input
                                  className="w-full px-2 py-1.5 text-xs border border-border rounded-lg"
                                  placeholder="Describe service..."
                                  value={item.service}
                                  onChange={(e) => updateInvItem(idx, 'service', e.target.value)}
                                />
                              ) : (
                                <select
                                  className="w-full px-2 py-1.5 text-xs border border-border rounded-lg"
                                  value={item.service}
                                  onChange={(e) => updateInvItem(idx, 'service', e.target.value)}
                                >
                                  <option value="">Select Service</option>
                                  {projects?.map(p => <option key={p.id} value={p.projectName}>{p.projectName}</option>)}
                                  <option value="Consultancy">Consultancy</option>
                                  <option value="Development">Development</option>
                                  <option value="Maintenance">Maintenance</option>
                                  <option value="CUSTOM_ENTRY" className="text-primary">+ Custom Service</option>
                                </select>
                              )}
                              <input
                                className="w-full mt-1 px-2 py-1 text-xs border border-border rounded-lg"
                                placeholder="Phase/Milestone"
                                value={item.phase}
                                onChange={(e) => updateInvItem(idx, 'phase', e.target.value)}
                              />
                            </div>
                            <div className="col-span-2">
                              <label className="text-xs text-muted-foreground">Qty</label>
                              <input
                                type="number"
                                className="w-full px-2 py-1.5 text-xs border border-border rounded-lg mt-1"
                                value={item.quantity}
                                onChange={(e) => updateInvItem(idx, 'quantity', parseInt(e.target.value) || 0)}
                              />
                            </div>
                            <div className="col-span-3">
                              <label className="text-xs text-muted-foreground">Price ({invoiceCurrency.symbol})</label>
                              <input
                                type="number"
                                className="w-full px-2 py-1.5 text-xs border border-border rounded-lg mt-1"
                                value={item.price}
                                onChange={(e) => updateInvItem(idx, 'price', parseFloat(e.target.value) || 0)}
                              />
                            </div>
                            <div className="col-span-1 flex items-end justify-end pb-1">
                              <button onClick={() => removeInvoiceItem(idx)} className="p-1 text-muted-foreground/70 hover:text-red-500">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-gray-900 rounded-lg p-5 h-fit sticky top-5">
                  <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-4">Summary</h4>

                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Subtotal</span>
                      <span className="font-medium text-white">{invoiceCurrency.symbol}{subtotal.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">
                        {invoiceTaxType === 'none' ? 'No GST' : `${invoiceTaxType === 'igst' ? 'IGST' : 'CGST + SGST'} (${effectiveTaxRate}%)`}
                      </span>
                      <span className="font-medium text-white">{invoiceCurrency.symbol}{taxAmount.toLocaleString()}</span>
                    </div>
                    <div className="pt-3 mt-3 border-t border-gray-700 flex justify-between items-end">
                      <span className="text-sm font-semibold text-gray-300">Grand Total</span>
                      <span className="text-xl font-bold text-white">{invoiceCurrency.symbol}{grandTotal.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="block text-xs font-medium text-gray-400 mb-1">Currency</label>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setInvoiceCurrency({ code: 'INR', symbol: '₹' })}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${invoiceCurrency.code === 'INR' ? 'bg-primary text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                      >
                        INR
                      </button>
                      <button
                        onClick={() => setInvoiceCurrency({ code: 'USD', symbol: '$' })}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${invoiceCurrency.code === 'USD' ? 'bg-primary text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                      >
                        USD
                      </button>
                      <button
                        onClick={() => setInvoiceCurrency({ code: 'EUR', symbol: '€' })}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${invoiceCurrency.code === 'EUR' ? 'bg-primary text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                      >
                        EUR
                      </button>
                      <button
                        onClick={() => setInvoiceCurrency({ code: 'GBP', symbol: '£' })}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${invoiceCurrency.code === 'GBP' ? 'bg-primary text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                      >
                        GBP
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-gray-400 mb-1">GST</label>
                      <select
                        value={invoiceTaxType}
                        onChange={(e) => setInvoiceTaxType(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs rounded-lg bg-gray-800 text-white border border-gray-700"
                      >
                        <option value="cgst_sgst">CGST + SGST (same state)</option>
                        <option value="igst">IGST (other state)</option>
                        <option value="none">No GST (export / exempt)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-400 mb-1">Rate %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        disabled={invoiceTaxType === 'none'}
                        value={invoiceTaxType === 'none' ? 0 : invoiceTaxRate}
                        onChange={(e) => setInvoiceTaxRate(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs rounded-lg bg-gray-800 text-white border border-gray-700 disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className="block text-xs font-medium text-gray-400 mb-1">Due date (empty = 7 days)</label>
                    <input
                      type="date"
                      value={invoiceDueDate}
                      onChange={(e) => setInvoiceDueDate(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs rounded-lg bg-gray-800 text-white border border-gray-700"
                    />
                  </div>

                  <button
                    onClick={handleSendInvoice}
                    disabled={isSubmitting}
                    className="w-full mt-4 bg-primary hover:bg-primary/90 text-white py-2 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    {isSubmitting ? 'Sending...' : 'Send Invoice'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REUSABLE PROJECT MODALS */}
      {isViewModalOpen && (
        <ProjectDetailsModal
          projectId={viewProjectId}
          onClose={() => {
            setIsViewModalOpen(false);
            setViewProjectId(null);
          }}
        />
      )}

      {/* Note: Keeping the existing isEditing modal for now but it could be replaced later */}
    </div>
  );
};

export default ClientAdmin;