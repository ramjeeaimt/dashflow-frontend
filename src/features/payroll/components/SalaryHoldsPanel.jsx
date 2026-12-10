import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Icon from '../../../components/AppIcon';
import financeService from '../../../services/finance.service';
import useModalBehavior from '../../../hooks/useModalBehavior';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const TYPE_LABEL = {
    exit_final: 'Final salary (exit)',
    joining_security: 'Joining security',
    manual: 'Manual hold',
};

const STATE_STYLE = {
    due: { label: 'Due now', cls: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30' },
    waiting: { label: 'Waiting', cls: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30' },
    until_exit: { label: 'Until exit', cls: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30' },
    no_date: { label: 'No date', cls: 'bg-muted text-muted-foreground border-border' },
    released: { label: 'Released', cls: 'bg-muted text-muted-foreground border-border' },
};

const FILTERS = [
    { key: 'open', label: 'Held' },
    { key: 'due', label: 'Due now' },
    { key: 'released', label: 'Released' },
];

const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString('en-IN')}`;
const shortDate = (iso) =>
    iso ? new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

/**
 * Every salary held back for the company: final month of leavers (payable
 * N days after the last working day), joining security, and manual holds.
 */
const SalaryHoldsPanel = ({ isOpen, onClose, companyId, onChanged }) => {
    useModalBehavior(isOpen, onClose);
    const [filter, setFilter] = useState('open');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [releasing, setReleasing] = useState(null); // row being released
    const [releaseTo, setReleaseTo] = useState('paid');
    const [early, setEarly] = useState(false);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        if (!companyId) return;
        setLoading(true);
        try {
            setData(await financeService.getSalaryHolds(companyId, { state: filter }));
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Could not load held salaries');
        } finally {
            setLoading(false);
        }
    }, [companyId, filter]);

    useEffect(() => {
        if (isOpen) load();
    }, [isOpen, load]);

    if (!isOpen) return null;

    const rows = data?.rows || [];
    const policy = data?.policy;
    const summary = data?.summary;

    const startRelease = (row) => {
        setReleasing(row);
        setReleaseTo('paid');
        setEarly(false);
    };

    const confirmRelease = async () => {
        if (!releasing) return;
        const needsEarly = releasing.state !== 'due';
        if (needsEarly && !early) {
            toast.error('This salary is not due yet. Tick "Release early" to pay it now.');
            return;
        }
        setBusy(true);
        try {
            await financeService.releaseHold(releasing.id, { status: releaseTo, force: needsEarly });
            toast.success(`Released ${inr(releasing.heldAmount)} for ${releasing.employeeName}`);
            setReleasing(null);
            await load();
            onChanged?.();
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Could not release the salary');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
            <div className="bg-card w-full max-w-4xl rounded-2xl shadow-2xl border border-border flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-4">
                    <div>
                        <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                            <Icon name="PauseCircle" size={18} className="text-orange-500" />
                            Held salaries
                        </h3>
                        {policy && (
                            <p className="text-xs text-muted-foreground mt-1">
                                Policy:{' '}
                                {policy.exitHoldMonths > 0
                                    ? `last ${policy.exitHoldMonths === 1 ? 'month' : `${policy.exitHoldMonths} months`} held on exit`
                                    : 'no hold on exit'}
                                {' · '}
                                {policy.joiningHoldDays > 0 ? `${policy.joiningHoldDays} days held at joining` : 'no joining security'}
                                {' · '}
                                payable {policy.holdReleaseDays} days after the last working day
                            </p>
                        )}
                    </div>
                    <button onClick={onClose} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted">
                        <Icon name="X" size={18} />
                    </button>
                </div>

                {/* Summary + filter */}
                <div className="px-6 py-3 border-b border-border flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-4 text-xs">
                        <span className="text-muted-foreground">
                            Held: <strong className="text-foreground">{summary?.heldCount ?? 0}</strong> · {inr(summary?.heldAmount)}
                        </span>
                        <span className="text-muted-foreground">
                            Due now: <strong className="text-emerald-600">{summary?.dueCount ?? 0}</strong> · {inr(summary?.dueAmount)}
                        </span>
                    </div>
                    <div className="flex gap-1 bg-muted rounded-lg p-0.5">
                        {FILTERS.map((f) => (
                            <button
                                key={f.key}
                                onClick={() => setFilter(f.key)}
                                className={`px-3 py-1 rounded-md text-xs font-semibold ${filter === f.key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* List */}
                <div className="overflow-y-auto flex-1">
                    {loading ? (
                        <div className="p-10 text-center text-sm text-muted-foreground">
                            <Icon name="Loader2" size={18} className="animate-spin inline mr-2" />Loading…
                        </div>
                    ) : rows.length === 0 ? (
                        <div className="p-10 text-center text-sm text-muted-foreground">No salaries here.</div>
                    ) : (
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground sticky top-0">
                                <tr>
                                    <th className="text-left px-4 py-2">Employee</th>
                                    <th className="text-left px-4 py-2">Payslip</th>
                                    <th className="text-left px-4 py-2">Type</th>
                                    <th className="text-right px-4 py-2">Held</th>
                                    <th className="text-left px-4 py-2">Payable from</th>
                                    <th className="text-right px-4 py-2" />
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {rows.map((r) => {
                                    const st = STATE_STYLE[r.state] || STATE_STYLE.no_date;
                                    return (
                                        <tr key={r.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-2.5">
                                                <Link to={`/employees/${r.employeeId}?tab=payslips`} className="font-semibold text-foreground hover:text-primary hover:underline">
                                                    {r.employeeName}
                                                </Link>
                                                <div className="text-[11px] text-muted-foreground">
                                                    {r.employeeCode || ''}
                                                    {r.employeeStatus?.toLowerCase() !== 'active' && (
                                                        <span className="ml-1.5 px-1 rounded bg-muted border border-border text-[9px] font-bold uppercase">Exited</span>
                                                    )}
                                                    {r.lastWorkingDay && <span className="ml-1.5">Last day {shortDate(r.lastWorkingDay)}</span>}
                                                </div>
                                            </td>
                                            <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                                                {MONTHS[(r.month || 1) - 1]} {r.year}
                                            </td>
                                            <td className="px-4 py-2.5 text-xs whitespace-nowrap">{TYPE_LABEL[r.holdType] || r.holdType}</td>
                                            <td className="px-4 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">{inr(r.heldAmount)}</td>
                                            <td className="px-4 py-2.5 whitespace-nowrap">
                                                <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                                                <div className="text-[11px] text-muted-foreground mt-0.5">
                                                    {r.state === 'released'
                                                        ? `Paid ${shortDate(r.releasedOn)}`
                                                        : r.state === 'until_exit'
                                                            ? 'Paid after the employee leaves'
                                                            : r.releaseDate
                                                                ? `${shortDate(r.releaseDate)}${r.daysLeft > 0 ? ` · ${r.daysLeft} days left` : ''}`
                                                                : 'Release by hand'}
                                                </div>
                                            </td>
                                            <td className="px-4 py-2.5 text-right">
                                                {r.state !== 'released' && (
                                                    <button
                                                        onClick={() => startRelease(r)}
                                                        className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
                                                            r.state === 'due'
                                                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                                : 'border border-border text-foreground hover:bg-muted'
                                                        }`}
                                                    >
                                                        Release
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Release confirmation */}
                {releasing && (
                    <div className="border-t border-border px-6 py-4 bg-muted/30 space-y-3">
                        <p className="text-sm text-foreground">
                            Release <strong>{inr(releasing.heldAmount)}</strong> held from {releasing.employeeName}'s{' '}
                            {MONTHS[(releasing.month || 1) - 1]} {releasing.year} salary?
                        </p>
                        {releasing.state !== 'due' && (
                            <label className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-400">
                                <input type="checkbox" checked={early} onChange={(e) => setEarly(e.target.checked)} className="mt-0.5" />
                                <span>
                                    Release early.{' '}
                                    {releasing.releaseDate
                                        ? `Policy says this is payable from ${shortDate(releasing.releaseDate)}.`
                                        : 'Policy says this is paid after the employee leaves.'}
                                </span>
                            </label>
                        )}
                        {releasing.holdType !== 'joining_security' && (
                            <div className="flex gap-2 text-xs">
                                {[
                                    { v: 'paid', l: 'Mark as paid' },
                                    { v: 'draft', l: 'Move to draft (review first)' },
                                ].map((o) => (
                                    <button
                                        key={o.v}
                                        onClick={() => setReleaseTo(o.v)}
                                        className={`px-3 py-1.5 rounded-lg border font-semibold ${
                                            releaseTo === o.v ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground'
                                        }`}
                                    >
                                        {o.l}
                                    </button>
                                ))}
                            </div>
                        )}
                        <div className="flex justify-end gap-2">
                            <button onClick={() => setReleasing(null)} disabled={busy} className="px-4 py-2 rounded-xl text-xs font-bold border border-border bg-card hover:bg-muted">
                                Cancel
                            </button>
                            <button
                                onClick={confirmRelease}
                                disabled={busy}
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                            >
                                {busy ? 'Releasing…' : 'Confirm release'}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default SalaryHoldsPanel;
