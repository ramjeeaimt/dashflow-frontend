import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import hr from '../../../services/hr.service';
import {
  Btn, Card, ConfirmModal, EmployeeSelect, Empty, Field, Input, Loading, Modal, Page, Person, Select, Stat, StatusBadge, Table, Textarea,
  fmtDate, label, useAction, useLoad,
} from '../ui';
import { Checklist, OWNER } from '../components/Checklist';


const Progress = ({ done, total }) => (
  <div className="flex items-center gap-2 min-w-[140px]">
    <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
    <span className="text-xs text-muted-foreground tabular-nums">{done}/{total}</span>
  </div>
);

const OnboardingPage = () => {
  const [status, setStatus] = useState('');
  const list = useLoad(() => hr.onboarding.list(status || undefined), [status], []);
  const [open, setOpen] = useState(null);
  const [starting, setStarting] = useState(false);
  const [form, setForm] = useState({});
  const [newItem, setNewItem] = useState({ label: '', owner: 'hr' });
  const [confirm, setConfirm] = useState(null);
  const [busy, run] = useAction();
  const rows = list.data || [];
  const current = open && rows.find((r) => r.id === open);
  const counts = { pending: rows.filter((r) => r.status === 'pending').length, in_progress: rows.filter((r) => r.status === 'in_progress').length, completed: rows.filter((r) => r.status === 'completed').length };

  const toggle = async (item) => {
    const ok = await run(item.key, () => hr.onboarding.toggle(current.id, item.key, !item.done));
    if (ok) list.reload();
  };

  return (
    <Page title="Onboarding" subtitle="New joiners' first steps: paperwork, accounts, assets and introductions. Starts automatically when you add an employee."
      actions={<Btn variant="primary" icon="UserPlus" onClick={() => { setForm({}); setStarting(true); }}>Start onboarding</Btn>}>
      <div className="grid grid-cols-3 gap-3">
        <Stat icon="Inbox" label="Not started" value={counts.pending} tone="amber" />
        <Stat icon="Loader" label="In progress" value={counts.in_progress} tone="blue" />
        <Stat icon="PartyPopper" label="Completed" value={counts.completed} tone="green" />
      </div>
      <Card bodyClassName="p-0" title="Joiners" actions={<Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All open & done" options={['pending', 'in_progress', 'completed', 'cancelled']} className="w-44" />}>
        {list.loading ? <Loading /> : (
          <Table rows={rows} onRowClick={(r) => setOpen(r.id)} empty={<Empty icon="UserPlus" title="No onboarding yet" hint="Add an employee or start onboarding for an existing one." />} columns={[
            { key: 'employeeName', label: 'Employee', render: (r) => <Person name={r.employeeName} sub={[r.designation, r.department].filter(Boolean).join(' · ') || r.employeeCode} /> },
            { key: 'joiningDate', label: 'Joining', render: (r) => fmtDate(r.joiningDate) },
            { key: 'progress', label: 'Progress', render: (r) => <Progress {...r.progress} /> },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]} />
        )}
      </Card>

      <Modal open={Boolean(current)} onClose={() => setOpen(null)} title={current?.employeeName} subtitle={current ? `Joining ${fmtDate(current.joiningDate)} · ${label(current.status)}` : ''} size="lg"
        footer={current && ['pending', 'in_progress'].includes(current.status) && (
          <>
            <Btn variant="ghost" onClick={() => setConfirm('cancel')}>Cancel onboarding</Btn>
            <Btn variant="primary" icon="CheckCheck" onClick={() => setConfirm('complete')} disabled={current.progress.done < current.progress.total}>Mark complete</Btn>
          </>
        )}>
        {current && (
          <div className="p-5 space-y-4">
            <Progress {...current.progress} />
            <Checklist items={current.checklist} canToggle={() => ['pending', 'in_progress'].includes(current.status)} onToggle={toggle} busyKey={busy} />
            {['pending', 'in_progress'].includes(current.status) && (
              <div className="flex flex-col sm:flex-row gap-2 sm:items-end border-t border-border pt-4">
                <Field label="Add a step" className="flex-1"><Input value={newItem.label} onChange={(e) => setNewItem((prev) => ({ ...prev, label: e.target.value }))} placeholder="e.g. Safety induction" /></Field>
                <Field label="Owner"><Select value={newItem.owner} onChange={(e) => setNewItem((prev) => ({ ...prev, owner: e.target.value }))} options={Object.entries(OWNER).map(([v, [l]]) => ({ value: v, label: l }))} /></Field>
                <Btn icon="Plus" loading={busy === 'add'} disabled={newItem.label.trim().length < 2} onClick={async () => { const ok = await run('add', () => hr.onboarding.addItem(current.id, newItem)); if (ok) { setNewItem({ label: '', owner: 'hr' }); list.reload(); } }}>Add</Btn>
              </div>
            )}
            <div className="flex flex-wrap gap-3 text-xs">
              <Link className="text-primary hover:underline" to={`/hr/people/${current.employeeId}?tab=details`}>Personal & bank details</Link>
              <Link className="text-primary hover:underline" to={`/hr/people/${current.employeeId}?tab=salary`}>Salary structure</Link>
              <Link className="text-primary hover:underline" to="/hr/assets">Issue assets</Link>
              <Link className="text-primary hover:underline" to={`/documents?new=offer_letter&for=${current.employeeId}`}>Create appointment letter</Link>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={starting} onClose={() => setStarting(false)} title="Start onboarding"
        footer={<><Btn onClick={() => setStarting(false)}>Cancel</Btn><Btn variant="primary" loading={busy === 'start'} disabled={!form.employeeId} onClick={async () => { const ok = await run('start', () => hr.onboarding.start({ employeeId: form.employeeId, joiningDate: form.joiningDate || undefined, buddyEmployeeId: form.buddyEmployeeId || undefined, notes: form.notes || undefined }), 'Onboarding started'); if (ok) { setStarting(false); list.reload(); } }}>Start</Btn></>}>
        <div className="p-5 space-y-4">
          <Field label="Employee"><EmployeeSelect value={form.employeeId} onChange={(v) => setForm((prev) => ({ ...prev, employeeId: v }))} /></Field>
          <Field label="Joining date" hint="Defaults to their hire date. Probation end is set from it."><Input type="date" value={form.joiningDate || ''} onChange={(e) => setForm((prev) => ({ ...prev, joiningDate: e.target.value }))} /></Field>
          <Field label="Buddy (optional)"><EmployeeSelect value={form.buddyEmployeeId} onChange={(v) => setForm((prev) => ({ ...prev, buddyEmployeeId: v }))} placeholder="No buddy" exclude={[form.employeeId]} /></Field>
          <Field label="Notes"><Textarea value={form.notes || ''} onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))} /></Field>
        </div>
      </Modal>

      <ConfirmModal open={Boolean(confirm)} onClose={() => setConfirm(null)} busy={busy === 'c'}
        title={confirm === 'complete' ? 'Mark onboarding complete?' : 'Cancel onboarding?'}
        message={confirm === 'complete' ? 'The employee is told their joining steps are done.' : 'The checklist is kept but closed.'}
        danger={confirm === 'cancel'}
        confirmLabel={confirm === 'complete' ? 'Complete' : 'Cancel onboarding'}
        onConfirm={async () => { const ok = await run('c', () => (confirm === 'complete' ? hr.onboarding.complete(current.id) : hr.onboarding.cancel(current.id)), 'Saved'); if (ok) { setConfirm(null); list.reload(); } }} />
    </Page>
  );
};

export default OnboardingPage;
