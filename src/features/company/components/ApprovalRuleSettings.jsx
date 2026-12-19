import React, { useEffect, useState } from 'react';
import apiClient from '../../../api/client';
import Icon from '../../../components/AppIcon';
import { FormSkeleton } from '../../../components/ui/Skeleton';

const ToggleRow = ({ title, description, checked, onChange }) => (
  <div className="flex items-start justify-between gap-4 py-3 border-b border-border last:border-0">
    <div>
      <p className="text-xs font-semibold text-foreground">{title}</p>
      {description && <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{description}</p>}
    </div>
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${checked ? 'bg-primary' : 'bg-border'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-card rounded-full shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
    </button>
  </div>
);

const ApprovalRuleSettings = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState({
    promotionRequiresApproval: true,
    managerApprovalForLeaves: true,
    overtimeRequiresApproval: false,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiClient.get('/hr/settings');
        const data = res.data?.data ?? res.data ?? {};
        if (active) {
          setSettings((prev) => ({
            ...prev,
            ...data,
            promotionRequiresApproval: data.promotionRequiresApproval ?? true,
          }));
        }
      } catch (e) {
        if (active) setError('Failed to load approval settings');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const handleSave = async () => {
    try {
      setSaving(true);
      setSaved(false);
      setError('');
      await apiClient.put('/hr/settings', { settings });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setError(e?.response?.data?.message || 'Failed to save approval settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <FormSkeleton />;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-muted/20 p-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
          <Icon name="ShieldCheck" size={15} className="text-emerald-600" />
          <span>Executive Approvers: CEO &amp; Founder</span>
        </div>
        <p className="text-[11px] text-muted-foreground mt-1">
          Users with the <strong>CEO</strong> or <strong>Founder</strong> role (e.g., Dinesh Kumar — <span className="font-mono">dineshkumartlbupi@gmail.com</span>) can approve pending promotions and salary revisions, preview the notification email, and send it manually.
        </p>
      </div>

      <div className="rounded-lg border border-border px-4 py-1 bg-card">
        <ToggleRow
          title="Require CEO / Founder Approval for Promotions & Salary Revisions"
          description="When enabled, salary revisions and promotions wait for CEO / Founder approval before updating the employee record and opening the email preview."
          checked={Boolean(settings.promotionRequiresApproval)}
          onChange={(val) => setSettings((s) => ({ ...s, promotionRequiresApproval: val }))}
        />
        <ToggleRow
          title="Require Manager Approval for Leave Requests"
          description="Leave applications route to the reporting manager first before HR review."
          checked={Boolean(settings.managerApprovalForLeaves)}
          onChange={(val) => setSettings((s) => ({ ...s, managerApprovalForLeaves: val }))}
        />
        <ToggleRow
          title="Require Approval for Overtime Requests"
          description="Payroll only includes overtime hours that have been explicitly approved."
          checked={Boolean(settings.overtimeRequiresApproval)}
          onChange={(val) => setSettings((s) => ({ ...s, overtimeRequiresApproval: val }))}
        />
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      <div className="flex items-center justify-end gap-3">
        {saved && (
          <span className="text-xs font-medium text-emerald-600 flex items-center gap-1">
            <Icon name="Check" size={14} /> Saved
          </span>
        )}
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-lg flex items-center gap-2 disabled:opacity-60"
        >
          {saving && <Icon name="Loader" size={14} className="animate-spin" />}
          Save Approval Rules
        </button>
      </div>
    </div>
  );
};

export default ApprovalRuleSettings;
