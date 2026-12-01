import React, { useState, useEffect } from 'react';
import useAuthStore from '../../../store/useAuthStore';
import api from '../../../api/client';
import Icon from '../../../components/AppIcon';
import { FormSkeleton } from '../../../components/ui/Skeleton';

const FieldGroup = ({ label, hint, children }) => (
  <div className="py-2 border-b border-border last:border-0">
    <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
      <div className="sm:w-48 flex-shrink-0">
        <p className="text-xs font-semibold text-foreground">{label}</p>
        {hint && <p className="text-[11px] text-muted-foreground/70 mt-0.5 leading-snug">{hint}</p>}
      </div>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  </div>
);

const NumberInput = ({ value, onChange, min = 0, unit, disabled }) => (
  <div className="flex items-center gap-1.5 w-full">
    <input
      type="number"
      min={min}
      value={value ?? ''}
      onChange={(e) => onChange(Number(e.target.value))}
      disabled={disabled}
      className="w-16 px-2 py-1 text-xs border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-muted/60 disabled:text-muted-foreground/70"
    />
    {unit && <span className="text-[11px] text-muted-foreground">{unit}</span>}
  </div>
);

const Toggle = ({ checked, onChange, label }) => (
  <label className="flex items-center gap-2 cursor-pointer">
    <div
      onClick={() => onChange(!checked)}
      className={`relative w-8 h-4 rounded-full transition-colors shrink-0 ${checked ? 'bg-primary' : 'bg-border'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-3 h-3 bg-card rounded-full shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
    </div>
    {label ? <span className="text-[11px] font-medium text-foreground">{label}</span> : null}
  </label>
);

const RewardSystemSettings = () => {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState({
    enableRewardSystem: false,
    rewardPointsPerDay: 10,
    rewardPointsLateDeduction: 5,
    rewardRedemptionThreshold: 100,
    rewardDescription: '',
  });

  useEffect(() => {
    const fetch = async () => {
      const activeCompanyId = user?.company?.id || user?.companyId;
      if (!activeCompanyId) return;
      try {
        setLoading(true);
        const res = await api.get(`/system-company/id/${activeCompanyId}`);
        const c = res.data?.data || res.data;
        if (c) {
          setForm({
            enableRewardSystem: c.enableRewardSystem ?? false,
            rewardPointsPerDay: c.rewardPointsPerDay ?? 10,
            rewardPointsLateDeduction: c.rewardPointsLateDeduction ?? 5,
            rewardRedemptionThreshold: c.rewardRedemptionThreshold ?? 100,
            rewardDescription: c.rewardDescription ?? '',
          });
        }
      } catch (e) {
        console.error('Failed to load reward settings', e);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [user]);

  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    const activeCompanyId = user?.company?.id || user?.companyId;
    if (!activeCompanyId) return;
    if (form.rewardPointsLateDeduction > form.rewardPointsPerDay) {
      alert('Late deduction points cannot exceed points earned per day.');
      return;
    }
    try {
      setSaving(true);
      setSaved(false);
      await api.patch(`/system-company/${activeCompanyId}`, form);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      console.error('Failed to save reward settings', e);
      alert('Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <FormSkeleton />;

  return (
    <div>

      {/* Master Toggle */}
      <div className="bg-card border border-border rounded-lg overflow-hidden mb-2.5">
        <div className="px-3 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-yellow-50 flex items-center justify-center">
              <Icon name="Star" size={13} className="text-yellow-500" />
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground">Enable Reward System</p>
              <p className="text-xs text-muted-foreground/70 mt-0.5">Turn the employee reward system on or off for this company</p>
            </div>
          </div>
          <Toggle
            checked={form.enableRewardSystem}
            onChange={(v) => set('enableRewardSystem', v)}
            label=""
          />
        </div>
      </div>

      {/* Points Configuration */}
      <div className={`bg-card border border-border rounded-lg overflow-hidden mb-2.5 transition-opacity ${!form.enableRewardSystem ? 'opacity-40 pointer-events-none' : ''}`}>
        <div className="px-3 py-2 border-b border-border flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-emerald-50 flex items-center justify-center">
            <Icon name="TrendingUp" size={16} className="text-emerald-600" />
          </div>
          <div>
            <p className="text-xs font-semibold text-foreground">Points Configuration</p>
            <p className="text-[11px] text-muted-foreground/70">Set how points are earned and deducted</p>
          </div>
        </div>
        <div className="px-3">
          <FieldGroup
            label="Points Per On-Time Day"
            hint="Points awarded to an employee for each day they check in on time or early."
          >
            <NumberInput
              value={form.rewardPointsPerDay}
              onChange={(v) => set('rewardPointsPerDay', v)}
              min={1}
              unit="points / day"
              disabled={!form.enableRewardSystem}
            />
          </FieldGroup>
          <FieldGroup
            label="Points Deducted (Late)"
            hint="Points deducted from an employee's balance for each late check-in. Must be ≤ points earned per day."
          >
            <div>
              <NumberInput
                value={form.rewardPointsLateDeduction}
                onChange={(v) => set('rewardPointsLateDeduction', v)}
                min={0}
                unit="points deducted"
                disabled={!form.enableRewardSystem}
              />
              {form.rewardPointsLateDeduction > form.rewardPointsPerDay && (
                <p className="text-xs text-red-500 mt-1.5">⚠️ Deduction cannot exceed points earned per day ({form.rewardPointsPerDay}).</p>
              )}
            </div>
          </FieldGroup>
          <FieldGroup
            label="Redemption Threshold"
            hint="Total points an employee must accumulate to claim a reward."
          >
            <NumberInput
              value={form.rewardRedemptionThreshold}
              onChange={(v) => set('rewardRedemptionThreshold', v)}
              min={1}
              unit="points to redeem"
              disabled={!form.enableRewardSystem}
            />
          </FieldGroup>
        </div>
      </div>

      {/* Reward Description */}
      <div className={`bg-card border border-border rounded-lg overflow-hidden mb-2.5 transition-opacity ${!form.enableRewardSystem ? 'opacity-40 pointer-events-none' : ''}`}>
        <div className="px-3 py-2 border-b border-border flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-primary/10 flex items-center justify-center">
            <Icon name="Gift" size={16} className="text-primary" />
          </div>
          <div>
            <p className="text-xs font-semibold text-foreground">Reward Description</p>
            <p className="text-[11px] text-muted-foreground/70">Tell employees what they can earn</p>
          </div>
        </div>
        <div className="px-3 py-2">
          <textarea
            value={form.rewardDescription}
            onChange={(e) => set('rewardDescription', e.target.value)}
            disabled={!form.enableRewardSystem}
            rows={2}
            placeholder="e.g. Gift voucher worth ₹500, Extra leave day, Recognition certificate…"
            className="w-full px-2.5 py-1.5 text-xs border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring disabled:bg-muted/60 disabled:text-muted-foreground/70 resize-none"
          />
          <p className="text-xs text-muted-foreground/70 mt-2">This message is shown to employees when they view their reward points balance.</p>
        </div>
      </div>

      {/* Preview */}
      {form.enableRewardSystem && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-2.5 mb-3">
          <p className="font-semibold text-foreground text-xs mb-1.5 flex items-center gap-1.5">
            <Icon name="Star" size={16} className="text-yellow-500" />
            Reward System Preview
          </p>
          <div className="space-y-1.5 text-xs text-muted-foreground">
            <p>• On-time attendance: <strong>+{form.rewardPointsPerDay} points</strong> per day</p>
            <p>• Late check-in: <strong>−{form.rewardPointsLateDeduction} points</strong> per occurrence</p>
            <p>• Reward unlocks at: <strong>{form.rewardRedemptionThreshold} points</strong></p>
            {form.rewardDescription && (
              <p>• Reward: <strong>{form.rewardDescription}</strong></p>
            )}
            <p className="mt-2 text-muted-foreground/70">
              At this rate, an employee with perfect attendance earns {form.rewardRedemptionThreshold} points
              in ~<strong>{Math.ceil(form.rewardRedemptionThreshold / form.rewardPointsPerDay)} working days</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Save */}
      <div className="flex items-center justify-end gap-3">
        {saved && (
          <span className="flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
            <Icon name="CheckCircle" size={16} />
            Saved successfully
          </span>
        )}
        <button
          onClick={handleSave}
          disabled={saving || (form.enableRewardSystem && form.rewardPointsLateDeduction > form.rewardPointsPerDay)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/90 text-white text-xs font-semibold rounded-md transition-all disabled:opacity-60"
        >
          <Icon name="Save" size={16} />
          {saving ? 'Saving…' : 'Save Settings'}
        </button>
      </div>
    </div>
  );
};

export default RewardSystemSettings;
