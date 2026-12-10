import React, { useState, useEffect } from 'react';
import {
  Building2,
  Users,
  Ban,
  CheckCircle,
  Trash2,
  Activity,
  Search,
  ExternalLink,
  X,
} from 'lucide-react';
import { PACKAGE_LABELS, PACKAGES, formatEnds } from '../../subscription/subscription';
import apiClient from '../../../api/client';
import useAuthStore from '../../../store/useAuthStore';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import ModalBehavior from '../../../components/ui/ModalBehavior';

const CompanyManagementPage = () => {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const { impersonate } = useAuthStore();
  const [planCompany, setPlanCompany] = useState(null);
  const [extraDays, setExtraDays] = useState(15);
  const [packageId, setPackageId] = useState('business');
  const [months, setMonths] = useState(12);
  const [note, setNote] = useState('');
  const [savingPlan, setSavingPlan] = useState(false);

  const toggleMobileSidebar = () => setIsMobileSidebarOpen(!isMobileSidebarOpen);
  const handleToggleSidebar = () => setSidebarCollapsed(!sidebarCollapsed);

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/system-company');
      setCompanies(response.data?.data || response.data || []);
      setLoading(false);
    } catch (err) {
      console.error('Failed to fetch companies:', err);
      setError('Failed to load companies. Please ensure you have super admin access.');
      setLoading(false);
    }
  };

  const handleBlock = async (id) => {
    if (!window.confirm('Are you sure you want to block this company? All users will lose access.')) return;
    try {
      await apiClient.patch(`/system-company/${id}/block`);
      fetchCompanies();
    } catch (err) {
      alert('Failed to block company');
    }
  };

  const handleUnblock = async (id) => {
    try {
      await apiClient.patch(`/system-company/${id}/unblock`);
      fetchCompanies();
    } catch (err) {
      alert('Failed to unblock company');
    }
  };

  const openPlan = (company) => {
    setPlanCompany(company);
    setExtraDays(15);
    setPackageId(company.plan && company.plan !== 'trial' ? company.plan : 'business');
    setMonths(12);
    setNote(company.planNote || '');
  };

  const savePlan = async (body) => {
    if (!planCompany) return;
    setSavingPlan(true);
    try {
      await apiClient.patch(`/system-company/${planCompany.id}/subscription`, { ...body, note });
      setPlanCompany(null);
      fetchCompanies();
    } catch (err) {
      alert(err?.response?.data?.message || 'Could not update the subscription');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this company? This is a temporary deletion (soft delete).')) return;
    try {
      await apiClient.delete(`/system-company/${id}`);
      fetchCompanies();
    } catch (err) {
      alert('Failed to delete company');
    }
  };

  const handleLoginAsAdmin = async (company) => {
    // Find the primary admin of the company
    const adminUser = company.users?.find(u =>
      u.roles?.some(r => r.name === 'Admin' || r.name === 'Super Admin') ||
      u.email === company.email
    );

    if (!adminUser) {
      alert('No admin user found for this company.');
      return;
    }

    if (window.confirm(`Login as ${adminUser.email} (${company.name})?`)) {
      try {
        await impersonate(adminUser.id);
      } catch (err) {
        alert('Impersonation failed');
      }
    }
  };

  const filteredCompanies = companies.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header onToggleSidebar={toggleMobileSidebar} />
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />

      <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'
 } pt-16 pb-8`}>
        <div className="p-4 sm:p-8 max-w-[1600px] mx-auto space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <p className="text-muted-foreground">Manage all registered companies and their access.</p>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
                <input
                  type="text"
                  placeholder="Search companies..."
                  className="rounded-lg border border-border bg-card py-2 pl-10 pr-4 text-sm focus:border-primary focus:outline-none"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredCompanies.map((company) => (
          <div key={company.id} className={`group relative rounded-xl border bg-card p-5 transition-all hover:shadow-md ${company.isDeleted ? 'opacity-60 grayscale' : ''}`}>
            <div className="flex items-start justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground/70">
                {company.logo ? (
                  <img src={company.logo} alt={company.name} className="h-full w-full rounded-lg object-contain" />
                ) : (
                  <Building2 size={24} />
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${company.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
 }`}>
                  {company.status}
                </span>
                {company.isDeleted && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-muted-foreground">
                    Deleted
                  </span>
                )}
              </div>
            </div>

            <div className="mt-4">
              <h3 className="font-bold text-foreground group-hover:text-primary transition-colors">{company.name}</h3>
              <p className="text-sm text-muted-foreground">{company.email}</p>
            </div>

            <div className="mt-3">
              <PlanChip company={company} />
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-[12px] text-muted-foreground">
              <div className="flex items-center gap-1">
                <Users size={14} />
                <span>{company.users?.length || 0} Users</span>
              </div>
              <div className="flex items-center gap-1">
                <Activity size={14} />
                <span>{company.industry || 'General'}</span>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2">
              <button
                onClick={() => openPlan(company)}
                className="rounded-lg border border-border px-2.5 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                Plan
              </button>
              <button
                onClick={() => handleLoginAsAdmin(company)}
                className="flex-1 rounded-lg bg-sidebar py-2 text-xs font-semibold text-white hover:bg-sidebar transition-colors flex items-center justify-center gap-2"
                title="Login as Company Admin"
              >
                <ExternalLink size={14} />
                Impersonate
              </button>

              <div className="flex items-center gap-1">
                {company.status === 'active' ? (
                  <button
                    onClick={() => handleBlock(company.id)}
                    className="rounded-lg p-2 text-muted-foreground/70 hover:bg-red-50 hover:text-red-600 transition-all"
                    title="Block Company"
                  >
                    <Ban size={16} />
                  </button>
                ) : (
                  <button
                    onClick={() => handleUnblock(company.id)}
                    className="rounded-lg p-2 text-muted-foreground/70 hover:bg-green-50 hover:text-green-600 transition-all"
                    title="Unblock Company"
                  >
                    <CheckCircle size={16} />
                  </button>
                )}

                {!company.isDeleted && (
                  <button
                    onClick={() => handleDelete(company.id)}
                    className="rounded-lg p-2 text-muted-foreground/70 hover:bg-red-50 hover:text-red-600 transition-all"
                    title="Delete Company"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredCompanies.length === 0 && !loading && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border py-20 text-center">
          <Building2 size={48} className="mb-4 text-slate-200" />
          <h3 className="text-lg font-semibold text-foreground">No companies found</h3>
          <p className="text-muted-foreground">Try adjusting your search term.</p>
        </div>
      )}
        </div>
      </main>

      {planCompany  && <ModalBehavior onClose={() => setPlanCompany(null)} />}
      {planCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-card border border-border rounded-xl w-full max-w-md p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">{planCompany.name}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  <PlanChip company={planCompany} plain />
                </p>
              </div>
              <button onClick={() => setPlanCompany(null)} className="p-1 text-muted-foreground hover:text-foreground" aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <label className="block mt-4 text-xs font-medium text-foreground">
              Add days to the free trial
              <div className="mt-1.5 flex gap-2">
                <input
                  type="number"
                  min="1"
                  value={extraDays}
                  onChange={(e) => setExtraDays(e.target.value)}
                  className="h-8 w-24 px-2 text-xs border border-border rounded-md bg-card"
                />
                <button
                  disabled={savingPlan}
                  onClick={() => savePlan({ plan: 'trial', extraDays: Number(extraDays) })}
                  className="h-8 px-3 text-xs font-medium rounded-md bg-primary text-primary-foreground disabled:opacity-50"
                >
                  Extend trial
                </button>
              </div>
            </label>

            <div className="mt-4 pt-4 border-t border-border space-y-2">
              <p className="text-xs font-medium text-foreground">Activate a package after payment</p>
              <div className="flex gap-2">
                <select
                  value={packageId}
                  onChange={(e) => setPackageId(e.target.value)}
                  className="h-8 flex-1 px-2 text-xs border border-border rounded-md bg-card"
                >
                  {PACKAGES.map((pack) => (
                    <option key={pack.id} value={pack.id}>{pack.name} · {pack.price}</option>
                  ))}
                </select>
                <select
                  value={months}
                  onChange={(e) => setMonths(Number(e.target.value))}
                  className="h-8 px-2 text-xs border border-border rounded-md bg-card"
                >
                  <option value={1}>1 month</option>
                  <option value={3}>3 months</option>
                  <option value={12}>12 months</option>
                </select>
              </div>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Note, e.g. paid by transfer"
                className="h-8 w-full px-2 text-xs border border-border rounded-md bg-card"
              />
              <button
                disabled={savingPlan}
                onClick={() => savePlan({ plan: packageId, months })}
                className="h-8 px-3 text-xs font-medium rounded-md border border-border hover:bg-muted disabled:opacity-50"
              >
                Activate package
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const planSummary = (company) => {
  const plan = company.plan || 'trial';
  const endsAt = plan === 'trial' ? company.trialEndsAt : company.subscriptionEndsAt;
  if (!endsAt) return { label: PACKAGE_LABELS[plan] || plan, detail: 'End date not set', ended: false, ending: false };
  const daysLeft = Math.max(0, Math.ceil((new Date(endsAt).getTime() - Date.now()) / 86400000));
  return {
    label: PACKAGE_LABELS[plan] || plan,
    detail: daysLeft <= 0 ? `Ended ${formatEnds(endsAt)}` : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left · ${formatEnds(endsAt)}`,
    ended: daysLeft <= 0,
    ending: daysLeft > 0 && daysLeft <= 5,
  };
};

const PlanChip = ({ company, plain = false }) => {
  const summary = planSummary(company);
  if (plain) return <span>{summary.label} · {summary.detail}</span>;
  const tone = summary.ended
    ? 'bg-rose-50 text-rose-700'
    : summary.ending
      ? 'bg-amber-50 text-amber-800'
      : 'bg-muted text-muted-foreground';
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-1 text-[11px] font-medium ${tone}`}>
      {summary.label} · {summary.detail}
    </span>
  );
};

export default CompanyManagementPage;
