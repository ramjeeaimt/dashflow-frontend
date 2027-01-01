import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import Icon from '../../../components/AppIcon';
import useModalBehavior from '../../../hooks/useModalBehavior';
import offboardingService, { apiErrorMessage } from '../../../services/offboarding.service';
import financeService from '../../../services/finance.service';
import hr from '../../../services/hr.service';
import apiClient from '../../../api/client';
import { API_ENDPOINTS } from '../../../api/endpoints';
import {
  EXIT_REASONS,
  EXIT_STATUS,
  checklistProgress,
  countdownLabel,
  daysUntil,
  employeeName,
  formatDate,
  formatMoney,
  initials,
  typeLabel,
} from '../constants';

const field =
  'w-full h-9 px-3 rounded-md border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 disabled:opacity-60';
const label = 'block text-xs font-medium text-muted-foreground mb-1';

const Section = ({ title, icon, right, children }) => (
  <section className="border border-border rounded-lg bg-card">
    <header className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-border">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon name={icon} size={15} className="text-muted-foreground" />
        {title}
      </h3>
      {right}
    </header>
    <div className="p-4">{children}</div>
  </section>
);

const Fact = ({ label: l, value, hint, tone = '' }) => (
  <div className="min-w-0">
    <p className="text-[11px] text-muted-foreground">{l}</p>
    <p className={`text-sm font-medium text-foreground truncate ${tone}`}>{value || '—'}</p>
    {hint && <p className="text-[11px] text-muted-foreground mt-0.5">{hint}</p>}
  </div>
);

const SETTLEMENT_EARNINGS = [
  ['pendingSalary', 'Pending salary'],
  ['leaveEncashment', 'Leave encashment'],
  ['bonus', 'Bonus / incentives'],
  ['otherEarnings', 'Other earnings'],
];
const SETTLEMENT_DEDUCTIONS = [
  ['noticeRecovery', 'Notice-period recovery'],
  ['otherDeductions', 'Other deductions'],
];

const ExitDetailsDrawer = ({ exitId, onClose, onChanged }) => {
  const isOpen = Boolean(exitId);
  useModalBehavior(isOpen, onClose);
  const navigate = useNavigate();

  const [exit, setExit] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(''); // name of the action in flight
  const [decision, setDecision] = useState({ lastWorkingDay: '', noticePeriodDays: 30, adminNote: '' });
  const [interview, setInterview] = useState({});
  const [settlement, setSettlement] = useState({});
  const [completeOpts, setCompleteOpts] = useState({ force: false, keepLoginActive: false });
  const [holds, setHolds] = useState(null); // salary held back by payroll for this employee

  const hydrate = (data) => {
    setExit((prev) => ({ ...prev, ...data, employee: data?.employee || prev?.employee }));
    setDecision({
      lastWorkingDay: data?.lastWorkingDay || '',
      noticePeriodDays: data?.noticePeriodDays ?? 30,
      adminNote: '',
    });
    setInterview(data?.exitInterview || {});
    setSettlement(data?.settlement || {});
  };

  useEffect(() => {
    if (!exitId) return;
    setExit(null);
    setHolds(null);
    setCompleteOpts({ force: false, keepLoginActive: false });
    setLoading(true);
    offboardingService
      .getById(exitId)
      .then(hydrate)
      .catch((err) => toast.error(apiErrorMessage(err, 'Could not load this exit')))
      .finally(() => setLoading(false));
  }, [exitId]);

  // Salary held by payroll (final month / security hold). Optional: hidden if
  // the finance endpoint is unavailable or the user can't read it.
  const holdEmployeeId = exit?.employeeId;
  const holdCompanyId = exit?.companyId;

  // Company assets still issued to this person (from the HR asset register)
  const [assets, setAssets] = useState([]);
  useEffect(() => {
    if (!holdEmployeeId) return undefined;
    let alive = true;
    hr.people.assets(holdEmployeeId).then((rows) => alive && setAssets(rows)).catch(() => alive && setAssets([]));
    return () => {
      alive = false;
    };
  }, [holdEmployeeId]);
  useEffect(() => {
    if (!holdEmployeeId) return undefined;
    let alive = true;
    financeService
      .getSalaryHolds(holdCompanyId, { employeeId: holdEmployeeId, state: 'all' })
      .then((data) => alive && setHolds(data && Array.isArray(data.rows) ? data : null))
      .catch(() => alive && setHolds(null));
    return () => {
      alive = false;
    };
  }, [holdEmployeeId, holdCompanyId]);

  const unreleasedHolds = (holds?.rows || []).filter((r) => r.state !== 'released');
  const heldTotal = unreleasedHolds.reduce((sum, r) => sum + (Number(r.heldAmount) || 0), 0);

  const net = useMemo(() => {
    const n = (k) => Number(settlement[k]) || 0;
    return (
      n('pendingSalary') + n('leaveEncashment') + n('bonus') + n('otherEarnings') - n('noticeRecovery') - n('otherDeductions')
    );
  }, [settlement]);

  if (!isOpen) return null;

  const run = async (name, fn, successMsg) => {
    setBusy(name);
    try {
      const data = await fn();
      if (data) hydrate(data);
      if (successMsg) toast.success(successMsg);
      onChanged?.();
      return true;
    } catch (err) {
      toast.error(apiErrorMessage(err));
      return false;
    } finally {
      setBusy('');
    }
  };

  const status = exit ? EXIT_STATUS[exit.status] || EXIT_STATUS.withdrawn : null;
  const progress = checklistProgress(exit?.checklist);
  const isRequested = exit?.status === 'requested';
  const isNotice = exit?.status === 'notice_period';
  const editable = isNotice || exit?.status === 'completed';
  const left = daysUntil(exit?.lastWorkingDay);

  const approve = () =>
    run(
      'approve',
      () =>
        offboardingService.approve(exit.id, {
          lastWorkingDay: decision.lastWorkingDay || undefined,
          noticePeriodDays: Number(decision.noticePeriodDays) || 0,
          adminNote: decision.adminNote || undefined,
        }),
      'Resignation accepted',
    );

  const reject = () => {
    if (!decision.adminNote.trim()) return toast.error('Add a note explaining why it was declined');
    return run('reject', () => offboardingService.reject(exit.id, { adminNote: decision.adminNote }), 'Resignation declined');
  };

  const cancel = () => {
    if (!window.confirm('Cancel this exit? The employee stays active.')) return;
    run('cancel', () => offboardingService.cancel(exit.id, {}), 'Exit cancelled').then((ok) => ok && onClose());
  };

  const toggleItem = (item) =>
    run(`item:${item.key}`, () => offboardingService.setChecklistItem(exit.id, item.key, !item.done));

  const saveInterview = () =>
    run(
      'interview',
      () =>
        offboardingService.update(exit.id, {
          exitInterview: {
            rating: interview.rating ? Number(interview.rating) : undefined,
            primaryReason: interview.primaryReason || undefined,
            feedback: interview.feedback || undefined,
            wouldRejoin: typeof interview.wouldRejoin === 'boolean' ? interview.wouldRejoin : undefined,
            wouldRecommend: typeof interview.wouldRecommend === 'boolean' ? interview.wouldRecommend : undefined,
            conductedOn: interview.conductedOn || undefined,
          },
        }),
      'Exit interview saved',
    );

  const saveSettlement = (markPaid) => {
    const payload = {};
    [...SETTLEMENT_EARNINGS, ...SETTLEMENT_DEDUCTIONS].forEach(([k]) => {
      payload[k] = Number(settlement[k]) || 0;
    });
    payload.notes = settlement.notes || undefined;
    payload.status = markPaid ? 'paid' : settlement.status === 'paid' ? 'paid' : 'pending';
    if (markPaid === false) payload.status = 'pending';
    return run('settlement', () => offboardingService.update(exit.id, { settlement: payload }),
      markPaid ? 'Settlement marked as paid' : 'Settlement saved');
  };

  const complete = () => {
    const pending = progress.total - progress.done;
    if (pending && !completeOpts.force) {
      return toast.error(`${pending} checklist item${pending > 1 ? 's are' : ' is'} still open`);
    }
    const loginMsg = completeOpts.keepLoginActive ? '' : ' Their login will be disabled.';
    if (!window.confirm(`Complete the exit for ${employeeName(exit.employee)}?${loginMsg}`)) return;
    run('complete', () => offboardingService.complete(exit.id, completeOpts), 'Exit completed');
  };

  const emp = exit?.employee;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Exit details"
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-2xl bg-background border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="flex items-start gap-3 px-5 py-4 border-b border-border bg-card">
          <div className="w-11 h-11 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0">
            {emp ? initials(emp) : <Icon name="User" size={18} />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-semibold text-foreground truncate">{emp ? employeeName(emp) : 'Loading…'}</h2>
              {status && <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${status.tone}`}>{status.label}</span>}
            </div>
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {[emp?.employeeCode, emp?.designation?.name, emp?.department?.name].filter(Boolean).join(' · ') || '—'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted">
            <Icon name="X" size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading || !exit ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-lg bg-muted animate-pulse" />)}
            </div>
          ) : (
            <>
              {/* Overview */}
              <Section title="Overview" icon="Info" right={<span className="text-xs text-muted-foreground">{typeLabel(exit.type)}</span>}>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  <Fact label="Notice given" value={formatDate(exit.noticeDate)} />
                  <Fact label="Notice period" value={`${exit.noticePeriodDays} days`} />
                  <Fact
                    label="Last working day"
                    value={formatDate(exit.lastWorkingDay)}
                    hint={isNotice ? countdownLabel(exit.lastWorkingDay) : undefined}
                    tone={isNotice && left != null && left < 0 ? 'text-rose-600 dark:text-rose-400' : ''}
                  />
                  {exit.requestedLastDay && exit.requestedLastDay !== exit.lastWorkingDay && (
                    <Fact label="Employee asked for" value={formatDate(exit.requestedLastDay)} />
                  )}
                  <Fact label="Started by" value={exit.initiatedByName} hint={formatDate(exit.createdAt)} />
                  {exit.decidedByName && <Fact label="Decided by" value={exit.decidedByName} hint={formatDate(exit.decidedAt)} />}
                  {exit.completedAt && <Fact label="Completed" value={formatDate(exit.completedAt)} hint={exit.completedByName} />}
                </div>
                {exit.reason && (
                  <div className="mt-4 rounded-md bg-muted/50 border border-border px-3 py-2">
                    <p className="text-[11px] text-muted-foreground mb-0.5">Reason</p>
                    <p className="text-sm text-foreground whitespace-pre-wrap">{exit.reason}</p>
                  </div>
                )}
                {exit.adminNote && (
                  <div className="mt-2 rounded-md bg-amber-500/5 border border-amber-500/20 px-3 py-2">
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 mb-0.5">HR note</p>
                    <p className="text-sm text-foreground whitespace-pre-wrap">{exit.adminNote}</p>
                  </div>
                )}
              </Section>

              {/* Decision for pending resignations */}
              {isRequested && (
                <Section title="Review resignation" icon="Gavel">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={label} htmlFor="d-lwd">Agreed last working day</label>
                      <input id="d-lwd" type="date" min={exit.noticeDate} className={field} value={decision.lastWorkingDay} onChange={(e) => setDecision((d) => ({ ...d, lastWorkingDay: e.target.value }))} />
                    </div>
                    <div>
                      <label className={label} htmlFor="d-days">Notice period (days)</label>
                      <input id="d-days" type="number" min="0" max="365" className={field} value={decision.noticePeriodDays} onChange={(e) => setDecision((d) => ({ ...d, noticePeriodDays: e.target.value }))} />
                    </div>
                  </div>
                  <div className="mt-3">
                    <label className={label} htmlFor="d-note">Note to employee</label>
                    <textarea id="d-note" rows={2} className={`${field} h-auto py-2 resize-none`} placeholder="Required when declining" value={decision.adminNote} onChange={(e) => setDecision((d) => ({ ...d, adminNote: e.target.value }))} />
                  </div>
                  <div className="flex justify-end gap-2 mt-3">
                    <button type="button" disabled={!!busy} onClick={reject} className="h-9 px-4 rounded-md text-sm font-medium border border-border text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-60">
                      Decline
                    </button>
                    <button type="button" disabled={!!busy} onClick={approve} className="h-9 px-4 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-60 inline-flex items-center gap-2">
                      {busy === 'approve' && <Icon name="Loader2" size={14} className="animate-spin" />}
                      Accept & start notice
                    </button>
                  </div>
                </Section>
              )}

              {/* Checklist */}
              {editable && (
                <Section
                  title="Exit checklist"
                  icon="ListChecks"
                  right={<span className="text-xs text-muted-foreground">{progress.done}/{progress.total} done</span>}
                >
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden mb-3">
                    <div className="h-full bg-primary transition-all" style={{ width: `${progress.pct}%` }} />
                  </div>
                  <ul className="divide-y divide-border">
                    {(exit.checklist || []).map((item) => (
                      <li key={item.key}>
                        <label className={`flex items-start gap-3 py-2.5 ${isNotice ? 'cursor-pointer' : 'cursor-default'}`}>
                          <input
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary/30"
                            checked={!!item.done}
                            disabled={!isNotice || busy === `item:${item.key}`}
                            onChange={() => toggleItem(item)}
                          />
                          <span className="min-w-0">
                            <span className={`block text-sm ${item.done ? 'text-muted-foreground line-through' : 'text-foreground'}`}>{item.label}</span>
                            {item.done && item.doneByName && (
                              <span className="block text-[11px] text-muted-foreground">
                                {item.doneByName} · {formatDate(item.doneAt)}
                              </span>
                            )}
                            {item.key === 'assets_returned' && assets.length > 0 && (
                              <span className="mt-1 block text-xs text-amber-700 dark:text-amber-300">
                                Still with them: {assets.map((a) => [a.name, a.assetTag].filter(Boolean).join(' ')).join(', ')}.{' '}
                                <button type="button" onClick={(e) => { e.preventDefault(); navigate('/hr/assets?status=assigned'); }} className="text-primary hover:underline">Take back in Assets</button>
                              </span>
                            )}
                            {item.key === 'documents_issued' && !item.done && exit.employeeId && (
                              <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                                {[
                                  ['experience', 'Create experience letter'],
                                  ['relieving', 'Create relieving letter'],
                                ].map(([tpl, text]) => (
                                  <button
                                    key={tpl}
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      navigate(`/documents?new=${tpl}&for=${exit.employeeId}`);
                                    }}
                                    className="inline-flex items-center gap-1 text-primary hover:underline"
                                  >
                                    <Icon name="FilePlus2" size={12} /> {text}
                                  </button>
                                ))}
                              </span>
                            )}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {/* Exit interview */}
              {editable && (
                <Section title="Exit interview" icon="MessagesSquare">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={label} htmlFor="i-reason">Main reason for leaving</label>
                      <select id="i-reason" className={field} disabled={!isNotice} value={interview.primaryReason || ''} onChange={(e) => setInterview((v) => ({ ...v, primaryReason: e.target.value }))}>
                        <option value="">Select…</option>
                        {EXIT_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={label} htmlFor="i-date">Conducted on</label>
                      <input id="i-date" type="date" className={field} disabled={!isNotice} value={interview.conductedOn || ''} onChange={(e) => setInterview((v) => ({ ...v, conductedOn: e.target.value }))} />
                    </div>
                  </div>
                  <div className="mt-3">
                    <span className={label}>Overall experience</span>
                    <div className="flex gap-1" role="radiogroup" aria-label="Overall experience rating">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={Number(interview.rating) === n}
                          aria-label={`${n} star${n > 1 ? 's' : ''}`}
                          disabled={!isNotice}
                          onClick={() => setInterview((v) => ({ ...v, rating: n }))}
                          className="p-1 rounded disabled:cursor-default"
                        >
                          <Icon name="Star" size={20} className={n <= (Number(interview.rating) || 0) ? 'text-amber-400 fill-amber-400' : 'text-muted-foreground/40'} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    {[['wouldRejoin', 'Would rejoin?'], ['wouldRecommend', 'Would recommend us?']].map(([k, l]) => (
                      <div key={k}>
                        <span className={label}>{l}</span>
                        <div className="inline-flex rounded-md border border-border overflow-hidden">
                          {[[true, 'Yes'], [false, 'No']].map(([val, txt]) => (
                            <button
                              key={txt}
                              type="button"
                              disabled={!isNotice}
                              onClick={() => setInterview((v) => ({ ...v, [k]: val }))}
                              className={`px-3 h-8 text-xs font-medium ${interview[k] === val ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
                            >
                              {txt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3">
                    <label className={label} htmlFor="i-feedback">Feedback</label>
                    <textarea id="i-feedback" rows={3} disabled={!isNotice} className={`${field} h-auto py-2 resize-none`} value={interview.feedback || ''} onChange={(e) => setInterview((v) => ({ ...v, feedback: e.target.value }))} placeholder="What could we have done better?" />
                  </div>
                  {isNotice && (
                    <div className="flex justify-end mt-3">
                      <button type="button" disabled={!!busy} onClick={saveInterview} className="h-9 px-4 rounded-md text-sm font-medium border border-border text-foreground hover:bg-muted disabled:opacity-60 inline-flex items-center gap-2">
                        {busy === 'interview' && <Icon name="Loader2" size={14} className="animate-spin" />}
                        Save interview
                      </button>
                    </div>
                  )}
                </Section>
              )}

              {/* Full & final settlement */}
              {editable && (
                <Section
                  title="Full & final settlement"
                  icon="Wallet"
                  right={
                    exit.settlement?.status === 'paid' ? (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                        Paid {formatDate(exit.settlement.paidOn)}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Pending</span>
                    )
                  }
                >
                  {holds?.rows?.length > 0 && (
                    <div className="mb-4 rounded-md border border-amber-500/25 bg-amber-500/5 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-foreground flex items-center gap-1.5">
                            <Icon name="Lock" size={14} className="text-amber-600 dark:text-amber-400" />
                            Held salary {heldTotal > 0 && <span className="font-semibold">· {formatMoney(heldTotal)}</span>}
                          </p>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Payroll holds salary and releases it {holds.policy?.holdReleaseDays ?? 45} days after the last working day.
                          </p>
                        </div>
                        {isNotice && heldTotal > 0 && (
                          <button
                            type="button"
                            onClick={() => setSettlement((st) => ({ ...st, pendingSalary: heldTotal }))}
                            className="h-8 px-2.5 rounded-md text-xs font-medium border border-border bg-card text-foreground hover:bg-muted shrink-0"
                          >
                            Add to pending salary
                          </button>
                        )}
                      </div>
                      <ul className="mt-2 divide-y divide-amber-500/15">
                        {holds.rows.map((r) => (
                          <li key={r.id} className="flex items-center justify-between gap-3 py-1.5 text-xs">
                            <span className="text-foreground">
                              {r.month && r.year ? new Date(r.year, Number(r.month) - 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'Payroll'}
                              <span className="text-muted-foreground"> · {formatMoney(r.heldAmount)}</span>
                            </span>
                            <span className="text-muted-foreground whitespace-nowrap">
                              {r.state === 'released'
                                ? `Released ${formatDate(r.releasedOn)}`
                                : r.releaseDate
                                  ? `${r.state === 'due' ? 'Due' : 'Releases'} ${formatDate(r.releaseDate)}`
                                  : 'Held until exit'}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">Earnings</p>
                      {SETTLEMENT_EARNINGS.map(([k, l]) => (
                        <div key={k}>
                          <div className="flex items-center justify-between gap-2">
                            <label className={label} htmlFor={`s-${k}`}>{l}</label>
                            {k === 'leaveEncashment' && isNotice && (
                              <button
                                type="button"
                                className="text-[11px] text-primary hover:underline"
                                onClick={async () => {
                                  try {
                                    const res = await apiClient.get(API_ENDPOINTS.OFFBOARDING.ACTION(exit.id, 'encashment'));
                                    const data = res?.data?.data !== undefined ? res.data.data : res?.data;
                                    setSettlement((s) => ({ ...s, leaveEncashment: data?.amount ?? 0 }));
                                    toast.success(`${data?.days ?? 0} encashable day(s) at ${data?.dailyPay ?? 0} a day`);
                                  } catch (err) {
                                    toast.error(apiErrorMessage(err, 'Could not read the leave balance'));
                                  }
                                }}
                              >
                                From leave balance
                              </button>
                            )}
                          </div>
                          <input id={`s-${k}`} type="number" min="0" step="0.01" disabled={!isNotice} className={field} value={settlement[k] ?? ''} onChange={(e) => setSettlement((s) => ({ ...s, [k]: e.target.value }))} placeholder="0" />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-400">Deductions</p>
                      {SETTLEMENT_DEDUCTIONS.map(([k, l]) => (
                        <div key={k}>
                          <label className={label} htmlFor={`s-${k}`}>{l}</label>
                          <input id={`s-${k}`} type="number" min="0" step="0.01" disabled={!isNotice} className={field} value={settlement[k] ?? ''} onChange={(e) => setSettlement((s) => ({ ...s, [k]: e.target.value }))} placeholder="0" />
                        </div>
                      ))}
                      <div>
                        <label className={label} htmlFor="s-notes">Notes</label>
                        <input id="s-notes" disabled={!isNotice} className={field} value={settlement.notes || ''} onChange={(e) => setSettlement((s) => ({ ...s, notes: e.target.value }))} placeholder="e.g. laptop damage" />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-border">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Net payable</p>
                      <p className={`text-lg font-semibold ${net < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-foreground'}`}>{formatMoney(net)}</p>
                    </div>
                    {isNotice && (
                      <div className="flex gap-2">
                        <button type="button" disabled={!!busy} onClick={() => saveSettlement(undefined)} className="h-9 px-3 rounded-md text-sm font-medium border border-border text-foreground hover:bg-muted disabled:opacity-60">
                          Save
                        </button>
                        {exit.settlement?.status === 'paid' ? (
                          <button type="button" disabled={!!busy} onClick={() => saveSettlement(false)} className="h-9 px-3 rounded-md text-sm font-medium border border-border text-muted-foreground hover:bg-muted disabled:opacity-60">
                            Mark unpaid
                          </button>
                        ) : (
                          <button type="button" disabled={!!busy} onClick={() => saveSettlement(true)} className="h-9 px-3 rounded-md text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-600/90 disabled:opacity-60 inline-flex items-center gap-2">
                            {busy === 'settlement' && <Icon name="Loader2" size={14} className="animate-spin" />}
                            Save & mark paid
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </Section>
              )}

              {exit.status === 'completed' && (
                <div className="flex items-start gap-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-4 py-3">
                  <Icon name="CheckCircle2" size={18} className="text-emerald-600 dark:text-emerald-400 mt-0.5" />
                  <p className="text-sm text-foreground">
                    Exit completed on {formatDate(exit.completedAt)}. The employee no longer appears in active lists, payroll runs or attendance.
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer actions for the notice period */}
        {exit && isNotice && !loading && (
          <div className="border-t border-border bg-card px-5 py-3 space-y-2">
            <div className="flex flex-wrap gap-x-5 gap-y-1">
              {progress.done < progress.total && (
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                  <input type="checkbox" className="h-3.5 w-3.5 rounded border-border" checked={completeOpts.force} onChange={(e) => setCompleteOpts((o) => ({ ...o, force: e.target.checked }))} />
                  Complete with open checklist items
                </label>
              )}
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input type="checkbox" className="h-3.5 w-3.5 rounded border-border" checked={completeOpts.keepLoginActive} onChange={(e) => setCompleteOpts((o) => ({ ...o, keepLoginActive: e.target.checked }))} />
                Keep their login active (e.g. to download payslips)
              </label>
            </div>
            <div className="flex items-center justify-between gap-2">
              <button type="button" disabled={!!busy} onClick={cancel} className="h-9 px-3 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-60">
                Cancel exit
              </button>
              <button
                type="button"
                disabled={!!busy || (progress.done < progress.total && !completeOpts.force)}
                onClick={complete}
                title={progress.done < progress.total && !completeOpts.force ? 'Finish the checklist first' : undefined}
                className="h-9 px-4 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 inline-flex items-center gap-2"
              >
                {busy === 'complete' ? <Icon name="Loader2" size={14} className="animate-spin" /> : <Icon name="UserCheck" size={14} />}
                Complete exit
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};

export default ExitDetailsDrawer;
