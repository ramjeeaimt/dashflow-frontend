import React, { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';
import offboardingService, { apiErrorMessage } from '../../../services/offboarding.service';
import {
  EXIT_STATUS,
  addDaysIso,
  checklistProgress,
  countdownLabel,
  formatDate,
  todayIso,
  typeLabel,
} from '../constants';

const field =
  'w-full h-10 px-3 rounded-md border border-border bg-card text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50';

const STEPS = [
  { key: 'requested', label: 'Submitted' },
  { key: 'notice_period', label: 'Serving notice' },
  { key: 'completed', label: 'Relieved' },
];

const Stepper = ({ status }) => {
  const idx = STEPS.findIndex((s) => s.key === status);
  return (
    <ol className="flex items-center gap-2" aria-label="Resignation progress">
      {STEPS.map((s, i) => {
        const done = i < idx || status === 'completed';
        const current = i === idx && status !== 'completed';
        return (
          <li key={s.key} className="flex items-center gap-2 flex-1 last:flex-none">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${
                done ? 'bg-primary text-primary-foreground' : current ? 'bg-primary/15 text-primary ring-2 ring-primary/30' : 'bg-muted text-muted-foreground'
              }`}
              aria-current={current ? 'step' : undefined}
            >
              {done ? <Icon name="Check" size={14} /> : i + 1}
            </span>
            <span className={`text-xs font-medium whitespace-nowrap ${done || current ? 'text-foreground' : 'text-muted-foreground'}`}>{s.label}</span>
            {i < STEPS.length - 1 && <span className={`h-px flex-1 min-w-4 ${done ? 'bg-primary' : 'bg-border'}`} />}
          </li>
        );
      })}
    </ol>
  );
};

const ResignationPage = () => {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [exit, setExit] = useState(null);
  const [noticeDays, setNoticeDays] = useState(30);
  const [form, setForm] = useState({ reason: '', requestedLastDay: '' });
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await offboardingService.getMine();
      setExit(data?.exit || null);
      const days = data?.defaultNoticePeriodDays ?? 30;
      setNoticeDays(days);
      setForm((f) => ({ ...f, requestedLastDay: f.requestedLastDay || addDaysIso(todayIso(), days) }));
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not load your resignation status'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async () => {
    setSaving(true);
    try {
      const created = await offboardingService.resign({
        reason: form.reason.trim(),
        requestedLastDay: form.requestedLastDay || undefined,
      });
      setExit(created);
      setConfirming(false);
      setShowForm(false);
      toast.success('Resignation submitted to HR');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not submit your resignation'));
    } finally {
      setSaving(false);
    }
  };

  const withdraw = async () => {
    if (!window.confirm('Withdraw your resignation?')) return;
    setSaving(true);
    try {
      const updated = await offboardingService.withdraw(exit.id);
      setExit(updated);
      toast.success('Resignation withdrawn');
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const isOpen = exit && ['requested', 'notice_period'].includes(exit.status);
  const canSubmit = !isOpen && exit?.status !== 'completed';
  const status = exit ? EXIT_STATUS[exit.status] : null;
  const earliestRecommended = addDaysIso(todayIso(), noticeDays);
  const shortNotice = form.requestedLastDay && form.requestedLastDay < earliestRecommended;

  const renderForm = () => (
    <div className="bg-card border border-border rounded-lg p-5 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">Submit your resignation</h2>
        <p className="text-sm text-muted-foreground mt-1">
          HR will review it and confirm your last working day. You can withdraw it until HR accepts it.
        </p>
      </div>
      <div>
        <label className="block text-xs font-medium text-muted-foreground mb-1" htmlFor="r-reason">Reason for leaving</label>
        <textarea
          id="r-reason"
          rows={4}
          maxLength={2000}
          className={`${field} h-auto py-2 resize-none`}
          value={form.reason}
          onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
          placeholder="A short note for HR and your manager"
        />
      </div>
      <div className="max-w-xs">
        <label className="block text-xs font-medium text-muted-foreground mb-1" htmlFor="r-lwd">Preferred last working day</label>
        <input id="r-lwd" type="date" min={todayIso()} className={field} value={form.requestedLastDay} onChange={(e) => setForm((f) => ({ ...f, requestedLastDay: e.target.value }))} />
        <p className={`text-[11px] mt-1 ${shortNotice ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'}`}>
          {shortNotice
            ? `This is shorter than the ${noticeDays}-day notice period. HR may ask you to serve the full notice or recover pay.`
            : `Standard notice period is ${noticeDays} days.`}
        </p>
      </div>

      {confirming ? (
        <div className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <p className="text-sm text-foreground">Are you sure? HR and admins will be notified right away.</p>
          <div className="flex gap-2 shrink-0">
            <button type="button" onClick={() => setConfirming(false)} className="h-9 px-3 rounded-md text-sm font-medium text-muted-foreground hover:bg-muted">Go back</button>
            <button type="button" disabled={saving} onClick={submit} className="h-9 px-4 rounded-md text-sm font-medium bg-rose-600 text-white hover:bg-rose-600/90 disabled:opacity-60 inline-flex items-center gap-2">
              {saving && <Icon name="Loader2" size={14} className="animate-spin" />}
              Yes, submit
            </button>
          </div>
        </div>
      ) : (
        <div className="flex justify-end gap-2">
          {exit && <button type="button" onClick={() => setShowForm(false)} className="h-9 px-3 rounded-md text-sm font-medium text-muted-foreground hover:bg-muted">Cancel</button>}
          <button
            type="button"
            disabled={form.reason.trim().length < 5}
            onClick={() => setConfirming(true)}
            className="h-9 px-4 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            Continue
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header onToggleSidebar={() => setIsMobileSidebarOpen(true)} />
      <Sidebar isMobileOpen={isMobileSidebarOpen} onMobileClose={() => setIsMobileSidebarOpen(false)} />

      <main className="transition-all duration-300 lg:ml-60 pt-14 pb-8">
        <div className="p-3 sm:p-4 md:p-5 max-w-3xl mx-auto space-y-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Resignation</h1>
            <p className="text-sm text-muted-foreground mt-0.5">Submit a resignation and track your exit.</p>
          </div>

          {loading ? (
            <div className="h-48 rounded-lg bg-muted animate-pulse" />
          ) : (
            <>
              {exit && (
                <div className="bg-card border border-border rounded-lg p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-foreground">{typeLabel(exit.type)}</h2>
                      {status && <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${status.tone}`}>{status.label}</span>}
                    </div>
                    <span className="text-xs text-muted-foreground">Submitted {formatDate(exit.noticeDate)}</span>
                  </div>

                  {['requested', 'notice_period', 'completed'].includes(exit.status) && <Stepper status={exit.status} />}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Last working day</p>
                      <p className="text-sm font-medium text-foreground">{formatDate(exit.lastWorkingDay)}</p>
                      {exit.status === 'notice_period' && <p className="text-[11px] text-primary mt-0.5">{countdownLabel(exit.lastWorkingDay)}</p>}
                      {exit.status === 'requested' && <p className="text-[11px] text-muted-foreground mt-0.5">Waiting for HR to confirm</p>}
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">Notice period</p>
                      <p className="text-sm font-medium text-foreground">{exit.noticePeriodDays} days</p>
                    </div>
                    {exit.status === 'notice_period' && (
                      <div>
                        <p className="text-[11px] text-muted-foreground">Exit checklist</p>
                        <p className="text-sm font-medium text-foreground">
                          {checklistProgress(exit.checklist).done}/{checklistProgress(exit.checklist).total} done
                        </p>
                      </div>
                    )}
                  </div>

                  {exit.reason && (
                    <div className="rounded-md bg-muted/50 border border-border px-3 py-2">
                      <p className="text-[11px] text-muted-foreground mb-0.5">Your reason</p>
                      <p className="text-sm text-foreground whitespace-pre-wrap">{exit.reason}</p>
                    </div>
                  )}

                  {exit.status === 'rejected' && exit.adminNote && (
                    <div className="rounded-md bg-rose-500/5 border border-rose-500/20 px-3 py-2">
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 mb-0.5">Note from HR</p>
                      <p className="text-sm text-foreground whitespace-pre-wrap">{exit.adminNote}</p>
                    </div>
                  )}

                  {exit.status === 'notice_period' && (
                    <div className="rounded-md bg-primary/5 border border-primary/15 px-3 py-2.5">
                      <p className="text-sm text-foreground font-medium mb-1">Before your last day</p>
                      <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-0.5">
                        <li>Hand over your work and document anything only you know.</li>
                        <li>Return your laptop, ID card and other company assets.</li>
                        <li>Download any payslips or documents you need.</li>
                      </ul>
                    </div>
                  )}

                  {exit.status === 'requested' && (
                    <div className="flex justify-end">
                      <button type="button" disabled={saving} onClick={withdraw} className="h-9 px-4 rounded-md text-sm font-medium border border-border text-foreground hover:bg-muted disabled:opacity-60">
                        Withdraw resignation
                      </button>
                    </div>
                  )}
                  {exit.status === 'notice_period' && (
                    <p className="text-xs text-muted-foreground">Changed your mind? Talk to HR. They can cancel your exit.</p>
                  )}
                  {canSubmit && !showForm && (
                    <div className="flex justify-end">
                      <button type="button" onClick={() => setShowForm(true)} className="h-9 px-4 rounded-md text-sm font-medium border border-border text-foreground hover:bg-muted">
                        Submit a new resignation
                      </button>
                    </div>
                  )}
                </div>
              )}

              {canSubmit && (!exit || showForm) && renderForm()}
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default ResignationPage;
