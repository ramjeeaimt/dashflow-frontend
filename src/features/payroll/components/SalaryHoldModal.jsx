import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import { toast } from 'react-hot-toast';
import financeService from '../../../services/finance.service';
import useAuthStore from '../../../store/useAuthStore';
import useModalBehavior from '../../../hooks/useModalBehavior';

const HOLD_REASONS = [
    { value: 'notice_period', label: 'Notice Period / Exit Clearance (Asset & Handover Pending)' },
    { value: 'banking_kyc', label: 'Banking / KYC Issue (Invalid Bank Account or IFSC)' },
    { value: 'disciplinary', label: 'Disciplinary Inquiry / Pending Investigation' },
    { value: 'performance_review', label: 'Pending Milestone / Performance Sign-Off' },
    { value: 'missing_docs', label: 'Missing Documentation / Contracts / Timesheet' },
    { value: 'other', label: 'Other (Specify Below)' },
];

const SalaryHoldModal = ({ isOpen, onClose, payroll, onUpdated }) => {
  useModalBehavior(isOpen, onClose);
    const { user } = useAuthStore();

    const [reasonCategory, setReasonCategory] = useState('notice_period');
    const [notes, setNotes] = useState('');
    const [releaseTargetStatus, setReleaseTargetStatus] = useState('draft'); // 'draft' or 'paid'
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [releaseEarly, setReleaseEarly] = useState(false);

    if (!isOpen || !payroll) return null;

    const isCurrentlyHold = payroll.status === 'hold';
    const todayIso = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    const releaseDate = payroll.holdReleaseDate ? String(payroll.holdReleaseDate).slice(0, 10) : null;
    const notDueYet = Boolean(releaseDate && releaseDate > todayIso);
    const holdTypeLabel = {
        exit_final: 'Final salary of a leaving employee',
        joining_security: 'Joining security',
        manual: 'Manual hold',
    }[payroll.holdType] || 'Manual hold';

    const adminName = user?.firstName
        ? `${user.firstName} ${user.lastName || ''}`.trim()
        : user?.email || 'Admin';

    const employeeName = payroll.employee?.user?.firstName
        ? `${payroll.employee.user.firstName} ${payroll.employee.user.lastName || ''}`.trim()
        : payroll.employeeName || 'Employee';

    const handleHoldSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const now = new Intl.DateTimeFormat('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
                timeZone: 'Asia/Kolkata',
            }).format(new Date());

            const reasonObj = HOLD_REASONS.find(r => r.value === reasonCategory);
            const reasonLabel = reasonObj ? reasonObj.label : reasonCategory;
            const holdEntry = `[Salary Put On Hold by ${adminName} on ${now}]: Reason: ${reasonLabel}${notes ? ` | Notes: ${notes.trim()}` : ''}`;
            const updatedNotes = payroll.notes ? `${payroll.notes} | ${holdEntry}` : holdEntry;

            await financeService.updatePayroll(payroll.id, {
                status: 'hold',
                notes: updatedNotes,
            });

            toast.success(`Salary for ${employeeName} placed ON HOLD.`);
            if (onUpdated) onUpdated({ id: payroll.id, status: 'hold', notes: updatedNotes });
            onClose();
        } catch (err) {
            console.error('Failed to put salary on hold:', err);
            toast.error(err?.response?.data?.message || 'Failed to update salary hold status.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleReleaseSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const now = new Intl.DateTimeFormat('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
                timeZone: 'Asia/Kolkata',
            }).format(new Date());

            if (notDueYet && !releaseEarly) {
                toast.error('This salary is not payable yet. Tick "Release early" to pay it now.');
                return;
            }
            // The server writes the release note and enforces the release date
            const updated = await financeService.releaseHold(payroll.id, {
                status: releaseTargetStatus,
                notes: notes ? `${notes.trim()} (${now})` : undefined,
                force: releaseEarly,
            });

            toast.success(`Salary hold released for ${employeeName} (marked as ${releaseTargetStatus.toUpperCase()}).`);
            if (onUpdated) onUpdated({ id: payroll.id, status: updated?.status || releaseTargetStatus, notes: updated?.notes });
            onClose();
        } catch (err) {
            console.error('Failed to release salary hold:', err);
            toast.error(err?.response?.data?.message || 'Failed to release salary hold.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-150">
            <div className="bg-card w-full max-w-lg rounded-2xl shadow-2xl border border-border flex flex-col overflow-hidden max-h-[90vh]">
                
                {/* Header */}
                <div className={`px-6 py-4 border-b flex items-center justify-between ${
                    isCurrentlyHold ? 'bg-emerald-50/50 border-emerald-200' : 'bg-amber-50/50 border-amber-200'
                }`}>
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            isCurrentlyHold ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                            <Icon name={isCurrentlyHold ? "CheckCircle2" : "PauseCircle"} size={22} />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-foreground">
                                {isCurrentlyHold ? 'Release Salary from Hold' : 'Put Salary on Hold'}
                            </h3>
                            <p className="text-xs font-semibold text-muted-foreground">
                                {employeeName} · {payroll.month}/{payroll.year} Cycle (Net: ₹{Number(payroll.netSalary || payroll.netPayable || 0).toLocaleString('en-IN')})
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
                    >
                        <Icon name="X" size={18} />
                    </button>
                </div>

                {isCurrentlyHold ? (
                    /* RELEASE HOLD FORM */
                    <form onSubmit={handleReleaseSubmit} className="p-6 space-y-4">
                        <div className="p-3.5 rounded-xl bg-muted/40 border border-border text-xs space-y-1">
                            <span className="font-bold text-foreground block">
                                {holdTypeLabel}
                                {releaseDate && (
                                    <span className={`ml-2 font-semibold ${notDueYet ? 'text-amber-600' : 'text-emerald-600'}`}>
                                        · payable from {new Date(`${releaseDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                    </span>
                                )}
                            </span>
                            <p className="text-muted-foreground text-[11px] leading-relaxed">
                                {payroll.notes || 'Salary is currently locked on hold.'}
                            </p>
                        </div>

                        {notDueYet && (
                            <label className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
                                <input type="checkbox" checked={releaseEarly} onChange={(e) => setReleaseEarly(e.target.checked)} className="mt-0.5" />
                                <span><strong>Release early.</strong> Company policy holds this salary until the date above.</span>
                            </label>
                        )}

                        <div>
                            <label className="text-xs font-bold text-foreground block mb-1.5">
                                Set Status After Releasing Hold
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setReleaseTargetStatus('draft')}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all text-left flex items-center justify-between ${
                                        releaseTargetStatus === 'draft'
                                            ? 'bg-amber-50 text-amber-800 border-amber-300 ring-2 ring-primary ring-offset-1'
                                            : 'bg-card text-muted-foreground border-border hover:bg-muted/50'
                                    }`}
                                >
                                    <span>Move to Draft (Review)</span>
                                    {releaseTargetStatus === 'draft' && <Icon name="Check" size={14} className="text-primary" />}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setReleaseTargetStatus('paid')}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all text-left flex items-center justify-between ${
                                        releaseTargetStatus === 'paid'
                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300 ring-2 ring-primary ring-offset-1'
                                            : 'bg-card text-muted-foreground border-border hover:bg-muted/50'
                                    }`}
                                >
                                    <span>Mark as Paid (Disbursed)</span>
                                    {releaseTargetStatus === 'paid' && <Icon name="Check" size={14} className="text-primary" />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-bold text-foreground block mb-1.5">
                                Release Notes / Clearance Remarks
                            </label>
                            <textarea
                                rows="3"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="e.g. Assets handed over, IT clearance received, proceed with bank credit..."
                                className="w-full px-3 py-2 rounded-xl border border-border bg-card text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                            />
                        </div>

                        <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isSubmitting}
                                className="px-4 py-2 rounded-xl text-xs font-bold border border-border bg-card hover:bg-muted text-foreground transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
                            >
                                {isSubmitting ? 'Releasing...' : 'Confirm Release Hold'}
                            </button>
                        </div>
                    </form>
                ) : (
                    /* PUT ON HOLD FORM */
                    <form onSubmit={handleHoldSubmit} className="p-6 space-y-4">
                        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
                            <Icon name="AlertTriangle" size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
                            <div>
                                <strong className="font-bold block">What happens when you put salary on hold?</strong>
                                <span className="text-[11px] leading-relaxed block mt-0.5">
                                    The computed payroll calculation is preserved, but <strong>disbursement is blocked</strong>. Automated payslip emails will be disabled until the hold is officially released.
                                </span>
                            </div>
                        </div>

                        <div>
                            <label className="text-xs font-bold text-foreground block mb-1.5">
                                Reason for Holding Salary *
                            </label>
                            <select
                                value={reasonCategory}
                                onChange={(e) => setReasonCategory(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-border bg-card text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                            >
                                {HOLD_REASONS.map((r) => (
                                    <option key={r.value} value={r.value}>{r.label}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="text-xs font-bold text-foreground block mb-1.5">
                                Detailed Admin Notes & Instructions
                            </label>
                            <textarea
                                rows="3"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="Explain specifically what clearance or verification is required before release..."
                                className="w-full px-3 py-2 rounded-xl border border-border bg-card text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                            />
                        </div>

                        <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isSubmitting}
                                className="px-4 py-2 rounded-xl text-xs font-bold border border-border bg-card hover:bg-muted text-foreground transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
                            >
                                {isSubmitting ? 'Saving...' : 'Put Salary On Hold'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default SalaryHoldModal;
