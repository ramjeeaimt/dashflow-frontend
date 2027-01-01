import React, { useEffect, useState } from 'react';
import useAuthStore from '../../../store/useAuthStore';
import apiClient from '../../../api/client';
import { API_ENDPOINTS } from '../../../api/endpoints';
import employeeService from '../../../services/employee.service';
import Icon from '../../../components/AppIcon';

const InviteMemberSettings = () => {
  const { user } = useAuthStore();
  const companyId = user?.company?.id || user?.companyId;

  const [roles, setRoles] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    roleId: '',
    departmentId: '',
    designationId: '',
    customMessage: '',
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [inviteResult, setInviteResult] = useState(null);

  useEffect(() => {
    if (!companyId) return;
    let active = true;
    (async () => {
      try {
        const [rolesRes, deptRes, desigRes] = await Promise.all([
          apiClient.get(API_ENDPOINTS.ACCESS_CONTROL.ROLES, { params: { companyId } }).catch(() => ({ data: [] })),
          apiClient.get(API_ENDPOINTS.DEPARTMENTS.BASE, { params: { companyId } }).catch(() => ({ data: [] })),
          apiClient.get(API_ENDPOINTS.DESIGNATIONS.BASE, { params: { companyId } }).catch(() => ({ data: [] })),
        ]);
        if (!active) return;
        const unwrap = (r) => (Array.isArray(r?.data?.data) ? r.data.data : Array.isArray(r?.data) ? r.data : []);
        setRoles(unwrap(rolesRes));
        setDepartments(unwrap(deptRes));
        setDesignations(unwrap(desigRes));
      } catch {
        // ignore lookup errors
      }
    })();
    return () => { active = false; };
  }, [companyId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.email.trim()) {
      setError('First name and email are required.');
      return;
    }
    setSending(true);
    setError('');
    setInviteResult(null);
    try {
      const res = await employeeService.invite({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim() || undefined,
        email: form.email.trim().toLowerCase(),
        roleIds: form.roleId ? [form.roleId] : undefined,
        departmentId: form.departmentId || undefined,
        designationId: form.designationId || undefined,
        customMessage: form.customMessage.trim() || undefined,
      });
      setInviteResult(res);
      setForm({ firstName: '', lastName: '', email: '', roleId: '', departmentId: '', designationId: '', customMessage: '' });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to invite team member.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border border-border p-4 bg-card">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase">First Name *</label>
            <input
              type="text"
              required
              value={form.firstName}
              onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
              placeholder="e.g. Rahul"
              className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase">Last Name</label>
            <input
              type="text"
              value={form.lastName}
              onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              placeholder="e.g. Sharma"
              className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase">Email Address *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="name@company.com"
              className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase">Role</label>
            <select
              value={form.roleId}
              onChange={(e) => setForm((f) => ({ ...f, roleId: e.target.value }))}
              className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background"
            >
              <option value="">Default (Employee)</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase">Department</label>
            <select
              value={form.departmentId}
              onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
              className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background"
            >
              <option value="">Optional…</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold text-muted-foreground uppercase">Designation</label>
            <select
              value={form.designationId}
              onChange={(e) => setForm((f) => ({ ...f, designationId: e.target.value }))}
              className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background"
            >
              <option value="">Optional…</option>
              {designations.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-[10px] font-bold text-muted-foreground uppercase">Welcome Message (Optional)</label>
          <textarea
            rows={2}
            value={form.customMessage}
            onChange={(e) => setForm((f) => ({ ...f, customMessage: e.target.value }))}
            placeholder="Welcome to the team! Here are your DashFlow login details..."
            className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background"
          />
        </div>

        {error && <p className="text-xs text-rose-500">{error}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={sending}
            className="px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-lg flex items-center gap-2 disabled:opacity-60"
          >
            {sending ? <Icon name="Loader" size={14} className="animate-spin" /> : <Icon name="UserPlus" size={14} />}
            Send Invite
          </button>
        </div>
      </form>

      {inviteResult && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-200">
            <Icon name="CheckCircle" size={15} className="text-emerald-600" />
            <span>
              Invited {inviteResult.email} {inviteResult.emailSent ? '(Email sent!)' : '(Account created; email delivery skipped)'}
            </span>
          </div>
          {inviteResult.tempPassword && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-900 dark:text-emerald-300">
            <span>Temporary Password:</span>
            <code className="px-2 py-0.5 rounded bg-background border border-border font-mono">{inviteResult.tempPassword}</code>
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(inviteResult.tempPassword)}
              className="px-2 py-0.5 rounded border border-border bg-background hover:bg-muted text-[10px] font-semibold"
            >
              Copy Password
            </button>
          </div>
          )}
        </div>
      )}
    </div>
  );
};

export default InviteMemberSettings;
