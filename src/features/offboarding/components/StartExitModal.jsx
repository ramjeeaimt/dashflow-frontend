import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import Icon from '../../../components/AppIcon';
import useModalBehavior from '../../../hooks/useModalBehavior';
import { employeeService } from '../../../services/employee.service';
import offboardingService, { apiErrorMessage } from '../../../services/offboarding.service';
import { EXIT_TYPES, addDaysIso, employeeName, todayIso } from '../constants';

const field =
  'w-full h-9 px-3 rounded-md border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50';
const label = 'block text-xs font-medium text-muted-foreground mb-1';

const blankForm = (employeeId = '') => {
  const noticeDate = todayIso();
  return {
    employeeId,
    type: 'resignation',
    reason: '',
    noticeDate,
    noticePeriodDays: 30,
    lastWorkingDay: addDaysIso(noticeDate, 30),
    adminNote: '',
  };
};

const StartExitModal = ({ isOpen, onClose, onCreated, companyId, defaultEmployeeId, excludeEmployeeIds = [] }) => {
  useModalBehavior(isOpen, onClose);

  const [employees, setEmployees] = useState([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(() => blankForm(defaultEmployeeId));

  useEffect(() => {
    if (!isOpen) return;
    setForm(blankForm(defaultEmployeeId || ''));
    setLoadingEmployees(true);
    employeeService
      .getAll(companyId ? { companyId } : {})
      .then(setEmployees)
      .catch(() => toast.error('Could not load employees'))
      .finally(() => setLoadingEmployees(false));
  }, [isOpen, companyId, defaultEmployeeId]);

  const options = useMemo(
    () =>
      employees
        .filter((e) => !excludeEmployeeIds.includes(e.id) || e.id === defaultEmployeeId)
        .sort((a, b) => employeeName(a).localeCompare(employeeName(b))),
    [employees, excludeEmployeeIds, defaultEmployeeId],
  );

  if (!isOpen) return null;

  const set = (key, value) =>
    setForm((f) => {
      const next = { ...f, [key]: value };
      // Keep last working day in step with notice date + notice period
      if (key === 'noticeDate' || key === 'noticePeriodDays') {
        next.lastWorkingDay = addDaysIso(next.noticeDate, next.noticePeriodDays);
      }
      return next;
    });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.employeeId) return toast.error('Choose an employee');
    if (form.lastWorkingDay < form.noticeDate) return toast.error('Last working day must be after the notice date');
    setSaving(true);
    try {
      await offboardingService.initiate({
        ...form,
        noticePeriodDays: Number(form.noticePeriodDays) || 0,
        reason: form.reason || undefined,
        adminNote: form.adminNote || undefined,
      });
      toast.success('Exit started — the employee is now serving notice');
      onCreated?.();
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not start the exit'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="bg-card w-full max-w-lg rounded-xl border border-border shadow-xl animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div>
            <h2 className="text-base font-semibold text-foreground">Start an exit</h2>
            <p className="text-xs text-muted-foreground mt-0.5">The employee goes straight into their notice period.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted">
            <Icon name="X" size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className={label} htmlFor="exit-employee">Employee</label>
            <select
              id="exit-employee"
              className={field}
              value={form.employeeId}
              onChange={(e) => set('employeeId', e.target.value)}
              disabled={loadingEmployees}
              required
            >
              <option value="">{loadingEmployees ? 'Loading…' : 'Select an employee'}</option>
              {options.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {employeeName(emp)}{emp.employeeCode ? ` · ${emp.employeeCode}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className={label}>Exit type</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {EXIT_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => set('type', t.value)}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-md border text-xs font-medium transition-colors ${
                    form.type === t.value
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Icon name={t.icon} size={14} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={label} htmlFor="exit-notice-date">Notice date</label>
              <input id="exit-notice-date" type="date" className={field} value={form.noticeDate} onChange={(e) => set('noticeDate', e.target.value)} required />
            </div>
            <div>
              <label className={label} htmlFor="exit-notice-days">Notice (days)</label>
              <input id="exit-notice-days" type="number" min="0" max="365" className={field} value={form.noticePeriodDays} onChange={(e) => set('noticePeriodDays', e.target.value)} />
            </div>
            <div>
              <label className={label} htmlFor="exit-lwd">Last working day</label>
              <input id="exit-lwd" type="date" min={form.noticeDate} className={field} value={form.lastWorkingDay} onChange={(e) => set('lastWorkingDay', e.target.value)} required />
            </div>
          </div>

          <div>
            <label className={label} htmlFor="exit-reason">Reason</label>
            <textarea id="exit-reason" rows={3} className={`${field} h-auto py-2 resize-none`} value={form.reason} onChange={(e) => set('reason', e.target.value)} placeholder="Why is this person leaving?" />
          </div>

          <div>
            <label className={label} htmlFor="exit-note">Internal note <span className="font-normal">(HR only)</span></label>
            <input id="exit-note" className={field} value={form.adminNote} onChange={(e) => set('adminNote', e.target.value)} placeholder="Optional" />
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-3 border-t border-border bg-muted/30 rounded-b-xl">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-md text-sm font-medium text-muted-foreground hover:bg-muted">Cancel</button>
          <button type="submit" disabled={saving} className="h-9 px-4 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <Icon name="Loader2" size={14} className="animate-spin" />}
            Start exit
          </button>
        </div>
      </form>
    </div>
  );
};

export default StartExitModal;
