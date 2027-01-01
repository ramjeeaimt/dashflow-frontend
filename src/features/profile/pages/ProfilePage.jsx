import React, { useEffect, useState } from "react";
import axios from "axios";
import apiClient from "api/client";
import useAuthStore from "store/useAuthStore";
import { API_ENDPOINTS } from "api/endpoints";
import Header from "components/ui/Header";
import Sidebar from "components/ui/Sidebar";
import Icon from "components/AppIcon";
import { DetailSkeleton } from "components/ui/Skeleton";

const Profile = () => {
  const [user, setUser] = useState(null);
  const [formData, setFormData] = useState({});
  const [isEditingUser, setIsEditingUser] = useState(false);
  const [isEditingCompany, setIsEditingCompany] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [activeSection, setActiveSection] = useState('profile');
  const [passwordData, setPasswordData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [emailPassword, setEmailPassword] = useState('');
  // Email change waiting for the code sent to the current (old) address.
  const [emailChange, setEmailChange] = useState(null); // { newEmail, sentTo }
  const [emailCode, setEmailCode] = useState('');
  const [emailStatus, setEmailStatus] = useState({ loading: false, error: null, info: null });
  const [passwordStatus, setPasswordStatus] = useState({ loading: false, error: null, success: false });
  const [loadError, setLoadError] = useState(null);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordStatus({ loading: false, error: "Passwords do not match", success: false });
      return;
    }
    if (passwordData.newPassword.length < 6) {
      setPasswordStatus({ loading: false, error: "Password must be at least 6 characters", success: false });
      return;
    }
    
    if (!passwordData.currentPassword) {
      setPasswordStatus({ loading: false, error: "Enter your current password", success: false });
      return;
    }

    setPasswordStatus({ loading: true, error: null, success: false });
    try {
      const res = await apiClient.patch('/auth/change-password', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      useAuthStore.getState().replaceToken((res.data?.data ?? res.data)?.access_token);
      setPasswordStatus({ loading: false, error: null, success: true });
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => setPasswordStatus(prev => ({ ...prev, success: false })), 3000);
    } catch (err) {
      setPasswordStatus({ loading: false, error: err.response?.data?.message || "Failed to update password", success: false });
    }
  };

  // Fetch profile on mount
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;

        const res = await apiClient.get(API_ENDPOINTS.AUTH.PROFILE);

        // The axios interceptor already unwraps the { statusCode, message, data }
        // envelope, so res.data IS the profile. Fall back to res.data.data in case
        // an unwrapped response ever comes through.
        const profile = res.data?.data ?? res.data;
        setUser(profile);
        setFormData(profile);
        if (profile?.pendingEmail) {
          setEmailChange({ newEmail: profile.pendingEmail, sentTo: 'your current email' });
        }
      } catch (err) {
        console.error('Failed to load profile:', err);
        setLoadError(err.response?.data?.message || 'Could not load your profile.');
      }
    };

    // console.log("hfghjk",formData);
    fetchProfile();
  }, []);

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name.startsWith("company.")) {
      const key = name.split(".")[1];
      setFormData((prev) => ({
        ...prev,
        company: {
          ...prev.company,
          [key]: value,
        },
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  // Update user info
  const updateUser = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      // A new email needs the current password, then a code sent to the
      // current address (the server checks both).
      const emailChanged =
        (formData.email || "").trim().toLowerCase() !== (user?.email || "").trim().toLowerCase();
      if (emailChanged && !emailPassword) {
        alert("Enter your current password to change your email.");
        return;
      }

      const res = await apiClient.patch(
        API_ENDPOINTS.AUTH.PROFILE,
        {
          firstName: formData.firstName,
          lastName: formData.lastName,
          phone: formData.phone,
          ...(emailChanged ? { email: formData.email, currentPassword: emailPassword } : {}),
        }
      );
      const saved = res.data?.data ?? res.data ?? {};

      // Name and phone are saved; the email stays as it is until the code is entered.
      setUser((prev) => ({ ...prev, firstName: formData.firstName, lastName: formData.lastName, phone: formData.phone }));
      setFormData((prev) => ({ ...prev, email: user?.email }));
      setEmailPassword("");
      setIsEditingUser(false);
      if (saved.emailChange?.pending) {
        setEmailChange({ newEmail: saved.emailChange.newEmail, sentTo: saved.emailChange.sentTo });
        setEmailCode("");
        setEmailStatus({ loading: false, error: null, info: saved.message || `We sent a code to ${saved.emailChange.sentTo}.` });
      } else {
        alert("User info updated successfully!");
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "User info update failed");
    }
  };

  const confirmEmailChange = async () => {
    if (!/^\d{6}$/.test(emailCode.trim())) {
      setEmailStatus({ loading: false, error: "Enter the 6-digit code from the email.", info: null });
      return;
    }
    setEmailStatus({ loading: true, error: null, info: null });
    try {
      const res = await apiClient.post('/auth/profile/email/confirm', { code: emailCode.trim() });
      const done = res.data?.data ?? res.data ?? {};
      const email = done.email || emailChange?.newEmail;
      setUser((prev) => ({ ...prev, email }));
      setFormData((prev) => ({ ...prev, email }));
      const stored = useAuthStore.getState().user;
      if (stored) {
        const next = { ...stored, email };
        localStorage.setItem('user', JSON.stringify(next));
        useAuthStore.setState({ user: next });
      }
      setEmailChange(null);
      setEmailCode("");
      setEmailStatus({ loading: false, error: null, info: "Your email has been changed." });
    } catch (err) {
      setEmailStatus({ loading: false, error: err.response?.data?.message || "Could not confirm the code.", info: null });
    }
  };

  const resendEmailCode = async () => {
    setEmailStatus({ loading: true, error: null, info: null });
    try {
      const res = await apiClient.post('/auth/profile/email/resend');
      const state = res.data?.data ?? res.data ?? {};
      if (state.sentTo) setEmailChange((prev) => ({ ...prev, sentTo: state.sentTo }));
      setEmailStatus({ loading: false, error: null, info: `A new code was sent to ${state.sentTo || 'your current email'}.` });
    } catch (err) {
      setEmailStatus({ loading: false, error: err.response?.data?.message || "Could not send a new code.", info: null });
    }
  };

  const cancelEmailChange = async () => {
    setEmailStatus({ loading: true, error: null, info: null });
    try {
      await apiClient.post('/auth/profile/email/cancel');
      setEmailChange(null);
      setEmailCode("");
      setEmailStatus({ loading: false, error: null, info: null });
    } catch (err) {
      setEmailStatus({ loading: false, error: err.response?.data?.message || "Could not cancel the change.", info: null });
    }
  };

  // Update company info (the company settings route; admins only on the server)
  const updateCompany = async () => {
    try {
      const companyId = useAuthStore.getState().user?.company?.id || formData.company?.id;
      if (!companyId) return;

      const { name, website, industry, size } = formData.company || {};
      await apiClient.patch(`/system-company/${companyId}`, { name, website, industry, size });

      setUser((prev) => ({ ...prev, company: { ...formData.company } }));
      setIsEditingCompany(false);
      alert("Company info updated successfully!");
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.message || "Company info update failed");
    }
  };

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const toggleMobileSidebar = () => {
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  };

  const handleToggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        {loadError ? (
          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-3">{loadError}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
            >
              Retry
            </button>
          </div>
        ) : (
          <DetailSkeleton />
        )}
      </div>
    );
  }

  const initials = `${formData.firstName?.[0] || ""}${formData.lastName?.[0] || ""}`;
  const company = formData.company || {};

  const sections = [
    { id: 'profile', label: 'Public Profile', icon: 'User', description: 'Manage your personal information' },
    { id: 'account', label: 'Account Settings', icon: 'Settings', description: 'Email and security preferences' },
    { id: 'organization', label: 'Organization Info', icon: 'Building', description: 'Details about your workplace' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Header onToggleSidebar={toggleMobileSidebar} />
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />

      <main className={`transition-all duration-300 ${sidebarCollapsed ? "lg:ml-16" : "lg:ml-60"} pt-16 pb-8`}>
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <p className="text-muted-foreground mb-8">Manage your identity and workplace configuration.</p>

          <div className="flex flex-col lg:flex-row gap-8">
            {/* Page Internal Sidebar */}
            <aside className="lg:w-64 flex-shrink-0">
              <nav className="space-y-1">
                {sections.map((section) => (
                  <button
                    key={section.id}
                    onClick={() => setActiveSection(section.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg transition-all duration-200 ${activeSection === section.id
 ? 'bg-card text-primary shadow-sm border border-border'
 : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
 }`}
                  >
                    <Icon name={section.icon} size={18} className={activeSection === section.id ? 'text-primary' : 'text-muted-foreground/70'} />
                    <span>{section.label}</span>
                  </button>
                ))}
              </nav>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 bg-card rounded-xl border border-border shadow-sm overflow-hidden">
              <div className="border-b border-border px-8 py-6 flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    {sections.find(s => s.id === activeSection)?.label}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1">
                    {sections.find(s => s.id === activeSection)?.description}
                  </p>
                </div>
                {activeSection === 'profile' && !isEditingUser && (
                  <button onClick={() => setIsEditingUser(true)} className="text-sm font-semibold text-primary hover:text-primary">
                    Edit Profile
                  </button>
                )}
                {activeSection === 'organization' && !isEditingCompany && user?.roles?.some(r => r.isAdmin || ['Admin', 'ADMIN', 'Super Admin'].includes(r.name)) && (
                  <button onClick={() => setIsEditingCompany(true)} className="text-sm font-semibold text-primary hover:text-primary">
                    Edit Company
                  </button>
                )}
              </div>

              <div className="p-8">
                {activeSection === 'profile' && (
                  <div className="space-y-8">
                    {/* Hero Section */}
                    <div className="flex items-center gap-6 pb-8 border-b border-border">
                      {/* No photo is stored for a login yet, so only initials show here. */}
                      <div className="w-24 h-24 shadow-md rounded-full bg-primary/10 text-primary flex items-center justify-center text-2xl font-medium">
                        {initials}
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-foreground">{formData.firstName} {formData.lastName}</h3>
                        <p className="text-muted-foreground">{formData.email}</p>
                        <div className={`mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
 user?.roles?.some(r => r.isAdmin || ['Admin', 'ADMIN', 'Super Admin'].includes(r.name))
 ? 'bg-primary/10 text-primary border-border'
 : 'bg-emerald-50 text-emerald-700 border-emerald-100'
 }`}>
                          {user?.roles?.find(r => r.isAdmin || ['Admin', 'ADMIN', 'Super Admin'].includes(r.name)) ? 'Company Administrator' : 'Employee'}
                        </div>
                      </div>
                    </div>

                    {(emailChange || emailStatus.info || emailStatus.error) && (
                      <div className="bg-muted/50 p-6 rounded-xl border border-border space-y-3">
                        {emailChange && (
                          <>
                            <h4 className="text-base font-medium text-foreground">Confirm your new email</h4>
                            <p className="text-sm font-normal text-foreground">
                              To change your email to <span className="font-medium">{emailChange.newEmail}</span>, enter the 6-digit code we sent to {emailChange.sentTo}. Your email stays the same until then.
                            </p>
                          </>
                        )}
                        {emailStatus.error && (
                          <div className="p-3 text-sm text-red-700 bg-red-50 rounded-lg border border-red-100">{emailStatus.error}</div>
                        )}
                        {emailStatus.info && (
                          <div className="p-3 text-sm text-emerald-700 bg-emerald-50 rounded-lg border border-emerald-100">{emailStatus.info}</div>
                        )}
                        {emailChange && (
                          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                            <div className="sm:w-48">
                              <Input
                                label="Code"
                                name="emailCode"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                maxLength={6}
                                placeholder="123456"
                                value={emailCode}
                                onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                              />
                            </div>
                            <button onClick={confirmEmailChange} disabled={emailStatus.loading} className="px-6 py-2.5 bg-primary text-white text-sm font-medium rounded-lg shadow-sm hover:bg-primary/90 disabled:opacity-70">Confirm</button>
                            <button onClick={resendEmailCode} disabled={emailStatus.loading} className="px-4 py-2.5 text-sm font-normal text-foreground hover:text-primary disabled:opacity-70">Send a new code</button>
                            <button onClick={cancelEmailChange} disabled={emailStatus.loading} className="px-4 py-2.5 text-sm font-normal text-muted-foreground hover:text-foreground disabled:opacity-70">Cancel change</button>
                          </div>
                        )}
                      </div>
                    )}

                    {isEditingUser ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-muted/50 p-6 rounded-xl border border-border">
                        <Input label="First Name" name="firstName" value={formData.firstName || ""} onChange={handleChange} />
                        <Input label="Last Name" name="lastName" value={formData.lastName || ""} onChange={handleChange} />
                        <Input label="Email Address" name="email" value={formData.email || ""} onChange={handleChange} />
                        <Input label="Phone Number" name="phone" value={formData.phone || ""} onChange={handleChange} />
                        {(formData.email || "").trim().toLowerCase() !== (user?.email || "").trim().toLowerCase() && (
                          <Input
                            label="Current Password (needed to change email; we then email a code to your current address)"
                            name="emailPassword"
                            type="password"
                            autoComplete="current-password"
                            value={emailPassword}
                            onChange={(e) => setEmailPassword(e.target.value)}
                          />
                        )}
                        <div className="md:col-span-2 flex justify-end gap-3 mt-4">
                          <button onClick={() => setIsEditingUser(false)} className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground">Cancel</button>
                          <button onClick={updateUser} className="px-6 py-2 bg-primary text-white text-sm font-semibold rounded-lg shadow-sm hover:bg-primary/90">Save Profile</button>
                        </div>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        <DetailRow label="Full Name" value={`${formData.firstName} ${formData.lastName}`} icon="User" />
                        <DetailRow label="Email Address" value={formData.email} icon="Mail" />
                        <DetailRow label="Mobile Phone" value={formData.phone || 'Not linked'} icon="Phone" />
                      </div>
                    )}
                  </div>
                )}

                {activeSection === 'organization' && (
                  <div className="space-y-6">
                    {isEditingCompany ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-muted/50 p-6 rounded-xl border border-border">
                        <Input label="Company Name" name="company.name" value={company.name || ""} onChange={handleChange} />
                        <Input label="Website" name="company.website" value={company.website || ""} onChange={handleChange} />
                        <Input label="Industry" name="company.industry" value={company.industry || ""} onChange={handleChange} />
                        <Input label="Team Size" name="company.size" value={company.size || ""} onChange={handleChange} />
                        <div className="md:col-span-2 flex justify-end gap-3 mt-4">
                          <button onClick={() => setIsEditingCompany(false)} className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground">Cancel</button>
                          <button onClick={updateCompany} className="px-6 py-2 bg-primary text-white text-sm font-semibold rounded-lg shadow-sm hover:bg-primary/90">Update Organization</button>
                        </div>
                      </div>
                    ) : (
                      <div className="divide-y divide-border">
                        <DetailRow label="Organization Name" value={company.name} icon="Building" />
                        <DetailRow label="Primary Website" value={company.website} icon="Globe" />
                        <DetailRow label="Industry Domain" value={company.industry} icon="Briefcase" />
                        <DetailRow label="Headquarters" value={company.address || 'Global HQ'} icon="MapPin" />
                      </div>
                    )}
                  </div>
                )}

                {activeSection === 'account' && (
                  <div className="max-w-xl">
                    <div className="mb-8">
                      <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <Icon name="Shield" size={20} className="text-primary" /> Security & Credentials
                      </h3>
                      <p className="text-muted-foreground text-sm mt-1">Update your password to keep your account secure.</p>
                    </div>

                    <form onSubmit={handlePasswordChange} className="space-y-4 bg-muted/50 p-6 rounded-xl border border-border">
                      {passwordStatus.error && (
                        <div className="p-3 text-sm text-red-700 bg-red-50 rounded-lg border border-red-100">
                          {passwordStatus.error}
                        </div>
                      )}
                      {passwordStatus.success && (
                        <div className="p-3 text-sm text-emerald-700 bg-emerald-50 rounded-lg border border-emerald-100">
                          Password updated successfully!
                        </div>
                      )}

                      <Input
                        label="Current Password"
                        name="currentPassword"
                        type="password"
                        autoComplete="current-password"
                        placeholder="Enter current password"
                        value={passwordData.currentPassword}
                        onChange={(e) => setPasswordData(prev => ({...prev, currentPassword: e.target.value}))}
                        required
                      />
                      <Input 
                        label="New Password" 
                        name="newPassword" 
                        type="password"
                        placeholder="Enter new password"
                        value={passwordData.newPassword} 
                        onChange={(e) => setPasswordData(prev => ({...prev, newPassword: e.target.value}))} 
                        required
                      />
                      <Input 
                        label="Confirm New Password" 
                        name="confirmPassword" 
                        type="password"
                        placeholder="Confirm new password"
                        value={passwordData.confirmPassword} 
                        onChange={(e) => setPasswordData(prev => ({...prev, confirmPassword: e.target.value}))} 
                        required
                      />
                      
                      <div className="pt-2 flex justify-end">
                        <button 
                          type="submit" 
                          disabled={passwordStatus.loading}
                          className="px-6 py-2 bg-primary text-white text-sm font-semibold rounded-lg shadow-sm hover:bg-primary/90 disabled:opacity-70 flex items-center gap-2"
                        >
                          {passwordStatus.loading && <Icon name="Loader2" size={16} className="animate-spin" />}
                          Update Password
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

const DetailRow = ({ label, value, icon }) => (
  <div className="py-4 flex flex-col sm:flex-row sm:items-center">
    <div className="w-full sm:w-1/3 flex items-center gap-3 mb-1 sm:mb-0">
      <div className="w-8 h-8 rounded-lg bg-muted/60 flex items-center justify-center text-muted-foreground/70">
        <Icon name={icon} size={16} />
      </div>
      <span className="text-sm font-medium text-muted-foreground">{label}</span>
    </div>
    <div className="w-full sm:w-2/3 pl-11 sm:pl-0">
      <p className="text-sm font-semibold text-foreground">{value || 'Not set'}</p>
    </div>
  </div>
);

const Input = ({ label, ...props }) => (
  <div>
    <label className="block text-sm font-medium text-foreground mb-1.5">{label}</label>
    <input
      {...props}
      className="w-full border border-border rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-ring focus:border-primary transition-all outline-none"
    />
  </div>
);

export default Profile;
