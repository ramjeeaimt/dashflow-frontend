import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import hr from '../../../services/hr.service';
import { ReceiptUpload } from '../components/ReceiptUpload';
import {
  Btn, Card, ConfirmModal, Empty, Field, Input, Loading, Modal, Page, Select, StatusBadge, Table, Tabs, Textarea,
  MONTHS, fmtDate, label, money, nextMonth, todayIso, useAction, useLoad,
} from '../ui';

const CLAIM_CATS = ['travel', 'food', 'internet', 'equipment', 'client', 'training', 'medical', 'other'];

const Decided = ({ r }) => (
  <span>
    <StatusBadge status={r.status} />
    {(r.reviewedByName || r.reviewNote) && <span className="block text-[11px] text-muted-foreground mt-0.5 max-w-[220px] truncate" title={r.reviewNote || ''}>{r.reviewNote || `by ${r.reviewedByName}`}</span>}
  </span>
);

/** One tab: list + "new request" modal. */
const RequestTab = ({ title, hint, newLabel, load, columns, renderForm, submit, canSubmit, initial, empty }) => {
  const list = useLoad(load, [], []);
  const [form, setForm] = useState(null);
  const [busy, run] = useAction();
  return (
    <Card bodyClassName="p-0" title={title} subtitle={hint} actions={<Btn variant="primary" icon="Plus" onClick={() => setForm(initial())}>{newLabel}</Btn>}>
      {list.loading ? <Loading /> : <Table rows={list.data} columns={columns(list.reload, run, busy)} empty={empty} />}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={newLabel}
        footer={<><Btn onClick={() => setForm(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'submit'} disabled={!form || !canSubmit(form)} onClick={async () => { const ok = await run('submit', () => submit(form), 'Request sent'); if (ok) { setForm(null); list.reload(); } }}>Submit</Btn></>}>
        {form && <div className="p-5 grid sm:grid-cols-2 gap-4">{renderForm(form, setForm)}</div>}
      </Modal>
    </Card>
  );
};

const MyRequestsPage = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'regularization';
  const [withdrawing, setWithdrawing] = useState(null);
  const [wBusy, wRun] = useAction();
  const [reloadKey, setReloadKey] = useState(0);

  return (
    <Page title="My requests" subtitle="Fix attendance, claim comp-off or overtime, get expenses reimbursed, or ask for a salary advance." wide={false}>
      <Tabs value={tab} onChange={(k) => setParams({ tab: k })} tabs={[
        { key: 'regularization', label: 'Attendance fix', icon: 'Clock' },
        { key: 'compoff', label: 'Comp-off', icon: 'CalendarPlus' },
        { key: 'overtime', label: 'Overtime', icon: 'Timer' },
        { key: 'claims', label: 'Expense claims', icon: 'Receipt' },
        { key: 'loans', label: 'Loans & advances', icon: 'HandCoins' },
      ]} />

      {tab === 'regularization' && (
        <RequestTab
          title="Attendance regularization"
          hint="Forgot to check in or out, or the time is wrong? Your manager approves the fix."
          newLabel="Fix attendance"
          load={() => hr.attendance.myRegularizations()}
          initial={() => ({ date: todayIso() })}
          canSubmit={(f) => f.date && (f.checkIn || f.checkOut) && (f.reason || '').length >= 3}
          submit={(f) => hr.attendance.requestRegularization({ date: f.date, checkIn: f.checkIn || undefined, checkOut: f.checkOut || undefined, reason: f.reason })}
          renderForm={(f, set) => (
            <>
              <Field label="Date" className="sm:col-span-2"><Input type="date" max={todayIso()} value={f.date} onChange={(e) => set({ ...f, date: e.target.value })} /></Field>
              <Field label="Check-in"><Input type="time" value={f.checkIn || ''} onChange={(e) => set({ ...f, checkIn: e.target.value })} /></Field>
              <Field label="Check-out"><Input type="time" value={f.checkOut || ''} onChange={(e) => set({ ...f, checkOut: e.target.value })} /></Field>
              <Field label="Reason" className="sm:col-span-2"><Textarea value={f.reason || ''} onChange={(e) => set({ ...f, reason: e.target.value })} placeholder="e.g. Client visit, forgot to check out" /></Field>
            </>
          )}
          columns={() => [
            { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
            { key: 'time', label: 'Times asked', render: (r) => [r.checkIn && `In ${r.checkIn}`, r.checkOut && `Out ${r.checkOut}`].filter(Boolean).join(' · ') },
            { key: 'reason', label: 'Reason', render: (r) => <span className="text-muted-foreground">{r.reason}</span> },
            { key: 'status', label: 'Status', render: (r) => <Decided r={r} /> },
          ]}
          empty={<Empty icon="Clock" title="No attendance fixes requested" />}
        />
      )}

      {tab === 'compoff' && (
        <RequestTab
          title="Compensatory off"
          hint="Worked on a weekly off or holiday? Claim it here. Once approved, it is added to your comp-off balance."
          newLabel="Claim comp-off"
          load={() => hr.leave.myCompOffs()}
          initial={() => ({ days: 1 })}
          canSubmit={(f) => f.workDate && (f.reason || '').length >= 3}
          submit={(f) => hr.leave.requestCompOff({ workDate: f.workDate, days: Number(f.days), reason: f.reason })}
          renderForm={(f, set) => (
            <>
              <Field label="Day you worked"><Input type="date" max={todayIso()} value={f.workDate || ''} onChange={(e) => set({ ...f, workDate: e.target.value })} /></Field>
              <Field label="Credit"><Select value={f.days} onChange={(e) => set({ ...f, days: e.target.value })} options={[{ value: 1, label: 'Full day' }, { value: 0.5, label: 'Half day' }]} /></Field>
              <Field label="What did you work on?" className="sm:col-span-2"><Textarea value={f.reason || ''} onChange={(e) => set({ ...f, reason: e.target.value })} /></Field>
              <p className="sm:col-span-2 text-xs text-muted-foreground">You must have checked in that day.</p>
            </>
          )}
          columns={() => [
            { key: 'workDate', label: 'Worked on', render: (r) => fmtDate(r.workDate) },
            { key: 'days', label: 'Days', align: 'right' },
            { key: 'reason', label: 'Reason', render: (r) => <span className="text-muted-foreground">{r.reason}</span> },
            { key: 'status', label: 'Status', render: (r) => <Decided r={r} /> },
          ]}
          empty={<Empty icon="CalendarPlus" title="No comp-off claimed" />}
        />
      )}

      {tab === 'overtime' && (
        <RequestTab
          title="Overtime"
          hint="Log extra hours for approval. Approved overtime is paid with your salary."
          newLabel="Log overtime"
          load={() => hr.attendance.myOvertime()}
          initial={() => ({ date: todayIso(), hours: 1 })}
          canSubmit={(f) => f.date && Number(f.hours) >= 0.25 && (f.description || '').length >= 3}
          submit={(f) => hr.attendance.requestOvertime({ date: f.date, hours: Number(f.hours), description: f.description })}
          renderForm={(f, set) => (
            <>
              <Field label="Date"><Input type="date" max={todayIso()} value={f.date} onChange={(e) => set({ ...f, date: e.target.value })} /></Field>
              <Field label="Extra hours"><Input type="number" min="0.25" max="16" step="0.25" value={f.hours} onChange={(e) => set({ ...f, hours: e.target.value })} /></Field>
              <Field label="Work done" className="sm:col-span-2"><Textarea value={f.description || ''} onChange={(e) => set({ ...f, description: e.target.value })} /></Field>
            </>
          )}
          columns={() => [
            { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
            { key: 'hours', label: 'Hours', align: 'right' },
            { key: 'description', label: 'Work', render: (r) => <span className="text-muted-foreground">{r.description}</span> },
            { key: 'status', label: 'Status', render: (r) => <Decided r={r} /> },
          ]}
          empty={<Empty icon="Timer" title="No overtime logged" />}
        />
      )}

      {tab === 'claims' && (
        <RequestTab
          key={`claims${reloadKey}`}
          title="Expense claims"
          hint="Spent your own money on work? Claim it with the receipt. Approved claims are paid with your next salary."
          newLabel="New claim"
          load={() => hr.claims.mine()}
          initial={() => ({ date: todayIso(), category: 'travel' })}
          canSubmit={(f) => (f.title || '').length >= 2 && Number(f.amount) >= 1 && f.date}
          submit={(f) => hr.claims.submit({ title: f.title, category: f.category, amount: Number(f.amount), date: f.date, description: f.description || undefined, attachmentUrl: f.attachmentUrl || undefined })}
          renderForm={(f, set) => (
            <>
              <Field label="What for" className="sm:col-span-2"><Input value={f.title || ''} onChange={(e) => set({ ...f, title: e.target.value })} placeholder="Cab to client office" /></Field>
              <Field label="Category"><Select value={f.category} onChange={(e) => set({ ...f, category: e.target.value })} options={CLAIM_CATS} /></Field>
              <Field label="Amount (₹)"><Input type="number" min="1" value={f.amount || ''} onChange={(e) => set({ ...f, amount: e.target.value })} /></Field>
              <Field label="Date spent"><Input type="date" max={todayIso()} value={f.date} onChange={(e) => set({ ...f, date: e.target.value })} /></Field>
              <div className="flex items-end"><ReceiptUpload value={f.attachmentUrl} onChange={(url) => set({ ...f, attachmentUrl: url })} /></div>
              <Field label="Details (optional)" className="sm:col-span-2"><Textarea value={f.description || ''} onChange={(e) => set({ ...f, description: e.target.value })} /></Field>
            </>
          )}
          columns={() => [
            { key: 'date', label: 'Date', render: (r) => fmtDate(r.date) },
            { key: 'title', label: 'For', render: (r) => <span>{r.title}<span className="block text-xs text-muted-foreground">{label(r.category)}</span></span> },
            { key: 'amount', label: 'Amount', align: 'right', render: (r) => money(r.amount) },
            { key: 'status', label: 'Status', render: (r) => (
              <span>
                <StatusBadge status={r.status} />
                {r.reimbursedIn && <span className="block text-[11px] text-muted-foreground">Paid in {MONTHS[Number(r.reimbursedIn.split('/')[0]) - 1]} {r.reimbursedIn.split('/')[1]} salary</span>}
                {r.reviewNote && <span className="block text-[11px] text-muted-foreground truncate max-w-[220px]">{r.reviewNote}</span>}
              </span>
            ) },
            { key: 'act', label: '', align: 'right', render: (r) => r.status === 'pending' && <Btn variant="ghost" onClick={() => setWithdrawing(r)}>Withdraw</Btn> },
          ]}
          empty={<Empty icon="Receipt" title="No claims yet" />}
        />
      )}

      {tab === 'loans' && (
        <RequestTab
          title="Loans & salary advances"
          hint="HR approves the amount and the monthly instalment, which is taken from your salary."
          newLabel="Request loan or advance"
          load={() => hr.loans.mine()}
          initial={() => ({ type: 'advance', startMonth: nextMonth() })}
          canSubmit={(f) => Number(f.amount) >= 1 && Number(f.monthlyInstallment) >= 1 && (f.reason || '').length >= 3}
          submit={(f) => hr.loans.request({ type: f.type, amount: Number(f.amount), monthlyInstallment: Number(f.monthlyInstallment), reason: f.reason, startMonth: f.startMonth || undefined })}
          renderForm={(f, set) => (
            <>
              <Field label="Type"><Select value={f.type} onChange={(e) => set({ ...f, type: e.target.value })} options={[{ value: 'advance', label: 'Salary advance' }, { value: 'loan', label: 'Loan' }]} /></Field>
              <Field label="Repay from"><Input type="month" value={f.startMonth} onChange={(e) => set({ ...f, startMonth: e.target.value })} /></Field>
              <Field label="Amount (₹)"><Input type="number" min="1" value={f.amount || ''} onChange={(e) => set({ ...f, amount: e.target.value })} /></Field>
              <Field label="Monthly repayment (₹)" hint={f.amount && f.monthlyInstallment ? `${Math.ceil(Number(f.amount) / Number(f.monthlyInstallment))} month(s)` : undefined}><Input type="number" min="1" value={f.monthlyInstallment || ''} onChange={(e) => set({ ...f, monthlyInstallment: e.target.value })} /></Field>
              <Field label="Reason" className="sm:col-span-2"><Textarea value={f.reason || ''} onChange={(e) => set({ ...f, reason: e.target.value })} /></Field>
            </>
          )}
          columns={() => [
            { key: 'type', label: 'Type', render: (r) => label(r.type) },
            { key: 'amount', label: 'Amount', align: 'right', render: (r) => money(r.amount) },
            { key: 'monthlyInstallment', label: 'Monthly', align: 'right', render: (r) => money(r.monthlyInstallment) },
            { key: 'outstanding', label: 'Still to repay', align: 'right', render: (r) => (['active', 'closed'].includes(r.status) ? money(r.outstanding) : '—') },
            { key: 'status', label: 'Status', render: (r) => <Decided r={r} /> },
          ]}
          empty={<Empty icon="HandCoins" title="No loans or advances" />}
        />
      )}

      <ConfirmModal open={Boolean(withdrawing)} onClose={() => setWithdrawing(null)} title="Withdraw this claim?" message={withdrawing ? `${withdrawing.title}, ${money(withdrawing.amount)}` : ''} confirmLabel="Withdraw" danger busy={wBusy === 'w'}
        onConfirm={async () => { const ok = await wRun('w', () => hr.claims.withdraw(withdrawing.id), 'Claim withdrawn'); if (ok) { setWithdrawing(null); setReloadKey((k) => k + 1); } }} />
    </Page>
  );
};

export default MyRequestsPage;
