import React, { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import hr from '../../../services/hr.service';
import {
  Badge, Btn, Card, ConfirmModal, Empty, Field, Input, Loading, Modal, Page, Person, Stat, StatusBadge, Table,
  fmtDate, useAction, useLoad,
} from '../ui';
import { RATING_TEXT, RatingPicker, Stars } from '../components/Rating';

const CycleModal = ({ open, initial, onClose, onSaved }) => {
  const [form, setForm] = useState({});
  const [busy, run] = useAction();
  useEffect(() => { if (open) setForm(initial?.id ? { name: initial.name, periodStart: initial.periodStart, periodEnd: initial.periodEnd, dueDate: initial.dueDate || '' } : { name: '', periodStart: '', periodEnd: '', dueDate: '' }); }, [open, initial]);
  const save = async () => {
    const body = { name: form.name, periodStart: form.periodStart, periodEnd: form.periodEnd, ...(form.dueDate ? { dueDate: form.dueDate } : {}) };
    const ok = await run('s', () => (initial?.id ? hr.performance.updateCycle(initial.id, body) : hr.performance.createCycle(body)), 'Cycle saved');
    if (ok) { onSaved(); onClose(); }
  };
  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? 'Edit cycle' : 'New review cycle'}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" loading={busy === 's'} disabled={!form.name || !form.periodStart || !form.periodEnd} onClick={save}>Save</Btn></>}>
      <div className="p-5 grid grid-cols-2 gap-4">
        <Field label="Name" className="col-span-2"><Input value={form.name || ''} onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))} placeholder="Annual review 2026" /></Field>
        <Field label="Period from"><Input type="date" value={form.periodStart || ''} onChange={(e) => setForm((prev) => ({ ...prev, periodStart: e.target.value }))} /></Field>
        <Field label="Period to"><Input type="date" value={form.periodEnd || ''} onChange={(e) => setForm((prev) => ({ ...prev, periodEnd: e.target.value }))} /></Field>
        <Field label="Reviews due by" className="col-span-2"><Input type="date" value={form.dueDate || ''} onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))} /></Field>
      </div>
    </Modal>
  );
};

const ReviewModal = ({ review, onClose, onSaved }) => {
  const [form, setForm] = useState({});
  const [busy, run] = useAction();
  useEffect(() => { if (review) setForm({ finalRating: review.finalRating ?? review.managerRating ?? review.selfRating ?? 3, recommendedIncrementPercent: review.recommendedIncrementPercent ?? '' }); }, [review]);
  if (!review) return null;
  const save = async () => {
    const body = { finalRating: form.finalRating, ...(form.recommendedIncrementPercent !== '' ? { recommendedIncrementPercent: Number(form.recommendedIncrementPercent) } : {}) };
    const ok = await run('f', () => hr.performance.finalize(review.id, body), 'Review finalised');
    if (ok) { onSaved(); onClose(); }
  };
  return (
    <Modal open onClose={onClose} title={review.employeeName} subtitle={`Reviewer: ${review.reviewerName || 'HR'} · ${review.department || ''}`} size="lg"
      footer={<><Btn onClick={onClose}>Close</Btn><Btn variant="primary" loading={busy === 'f'} onClick={save}>Save final rating</Btn></>}>
      <div className="p-5 space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="border border-border rounded-lg p-3">
            <div className="flex justify-between text-xs text-muted-foreground mb-1"><span>Self review</span><Stars value={review.selfRating} /></div>
            <p className="text-sm whitespace-pre-wrap">{review.selfComments || <span className="text-muted-foreground">Not submitted</span>}</p>
          </div>
          <div className="border border-border rounded-lg p-3">
            <div className="flex justify-between text-xs text-muted-foreground mb-1"><span>Manager review</span><Stars value={review.managerRating} /></div>
            <p className="text-sm whitespace-pre-wrap">{review.managerComments || <span className="text-muted-foreground">Not submitted</span>}</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4 border-t border-border pt-4">
          <Field label="Final rating" hint={RATING_TEXT[form.finalRating]}><RatingPicker value={form.finalRating} onChange={(v) => setForm((prev) => ({ ...prev, finalRating: v }))} name="Final rating" /></Field>
          <Field label="Recommended increment %"><Input type="number" min="0" max="100" step="0.5" value={form.recommendedIncrementPercent} onChange={(e) => setForm((prev) => ({ ...prev, recommendedIncrementPercent: e.target.value }))} /></Field>
        </div>
        <p className="text-xs text-muted-foreground">To apply an increment, add a salary revision on the employee's HR profile.</p>
      </div>
    </Modal>
  );
};

const PerformancePage = () => {
  const cycles = useLoad(() => hr.performance.cycles(), [], []);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [openReview, setOpenReview] = useState(null);
  const [busy, run] = useAction();
  const cycle = (cycles.data || []).find((c) => c.id === selected) || (cycles.data || [])[0];
  const reviews = useLoad(() => (cycle && cycle.status !== 'draft' ? hr.performance.cycleReviews(cycle.id) : Promise.resolve([])), [cycle?.id, cycle?.status], []);
  const rows = reviews.data || [];

  return (
    <Page title="Performance" subtitle="Review cycles: goals, self review, manager review, then a final rating." actions={<Btn variant="primary" icon="Plus" onClick={() => setEditing({})}>New cycle</Btn>}>
      {cycles.loading ? <Loading /> : !cycles.data.length ? (
        <Card><Empty icon="Target" title="No review cycles" hint="Create a cycle, then launch it: everyone gets a self review, and their reporting manager reviews them next." action={<Btn variant="primary" icon="Plus" onClick={() => setEditing({})}>New cycle</Btn>} /></Card>
      ) : (
        <div className="grid lg:grid-cols-[280px_1fr] gap-4 items-start">
          <Card bodyClassName="p-2" title="Cycles">
            <ul className="space-y-1">
              {cycles.data.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setSelected(c.id)} className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${cycle?.id === c.id ? 'bg-primary/10' : 'hover:bg-muted/50'}`}>
                    <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium truncate">{c.name}</span><StatusBadge status={c.status} /></div>
                    <div className="text-[11px] text-muted-foreground">{fmtDate(c.periodStart)} – {fmtDate(c.periodEnd)}</div>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
          {cycle && (
            <div className="space-y-4 min-w-0">
              <Card title={cycle.name} subtitle={`${fmtDate(cycle.periodStart)} – ${fmtDate(cycle.periodEnd)}${cycle.dueDate ? ` · due ${fmtDate(cycle.dueDate)}` : ''}`} actions={(
                <>
                  {cycle.status !== 'closed' && <Btn variant="ghost" icon="Pencil" onClick={() => setEditing(cycle)}>Edit</Btn>}
                  {cycle.status === 'draft' && <Btn variant="primary" icon="Rocket" onClick={() => setConfirm('launch')}>Launch</Btn>}
                  {cycle.status === 'active' && <Btn icon="Lock" onClick={() => setConfirm('close')}>Close cycle</Btn>}
                  {cycle.status === 'active' && <Btn variant="primary" icon="UserPlus" onClick={() => setConfirm('launch')}>Add new joiners</Btn>}
                </>
              )}>
                {cycle.status === 'draft' ? (
                  <p className="text-sm text-muted-foreground">Not launched yet. Launching gives every active employee a review in this cycle; they can then set goals for it and write their self review.</p>
                ) : (
                  <div className="grid grid-cols-3 gap-3">
                    <Stat icon="PenLine" label="Self review" value={cycle.counts?.self_review ?? 0} tone="amber" />
                    <Stat icon="UserCheck" label="Manager review" value={cycle.counts?.manager_review ?? 0} tone="blue" />
                    <Stat icon="BadgeCheck" label="Completed" value={cycle.counts?.completed ?? 0} tone="green" />
                  </div>
                )}
              </Card>
              {cycle.status !== 'draft' && (
                <Card bodyClassName="p-0" title="Reviews">
                  {reviews.loading ? <Loading /> : (
                    <Table rows={rows} onRowClick={setOpenReview} empty={<Empty title="No reviews" />} columns={[
                      { key: 'employeeName', label: 'Employee', render: (r) => <Person name={r.employeeName} sub={r.department || r.employeeCode} /> },
                      { key: 'reviewerName', label: 'Reviewer', render: (r) => r.reviewerName || <Badge tone="amber">No manager</Badge> },
                      { key: 'selfRating', label: 'Self', render: (r) => <Stars value={r.selfRating} /> },
                      { key: 'managerRating', label: 'Manager', render: (r) => <Stars value={r.managerRating} /> },
                      { key: 'finalRating', label: 'Final', render: (r) => <Stars value={r.finalRating} /> },
                      { key: 'inc', label: 'Increment', align: 'right', render: (r) => (r.recommendedIncrementPercent != null ? `${r.recommendedIncrementPercent}%` : '—') },
                      { key: 'status', label: 'Stage', render: (r) => <StatusBadge status={r.status} /> },
                    ]} />
                  )}
                </Card>
              )}
            </div>
          )}
        </div>
      )}
      <CycleModal open={Boolean(editing)} initial={editing} onClose={() => setEditing(null)} onSaved={cycles.reload} />
      <ReviewModal review={openReview} onClose={() => setOpenReview(null)} onSaved={() => { reviews.reload(); cycles.reload(); }} />
      <ConfirmModal open={Boolean(confirm)} onClose={() => setConfirm(null)} busy={busy === 'c'}
        title={confirm === 'launch' ? `Launch ${cycle?.name}?` : `Close ${cycle?.name}?`}
        message={confirm === 'launch' ? 'Every active employee without a review in this cycle gets one and is asked to write a self review. Anyone without a reporting manager is reviewed by HR.' : 'No more self or manager reviews can be submitted. You can still set final ratings.'}
        confirmLabel={confirm === 'launch' ? 'Launch' : 'Close'}
        onConfirm={async () => {
          const r = await run('c', () => (confirm === 'launch' ? hr.performance.launch(cycle.id) : hr.performance.close(cycle.id)), confirm === 'launch' ? undefined : 'Cycle closed');
          if (r) { if (confirm === 'launch') toast.success(`${r.created} review(s) created`); setConfirm(null); cycles.reload(); reviews.reload(); }
        }} />
    </Page>
  );
};

export default PerformancePage;
