import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import hr from '../../../services/hr.service';
import { RATING_TEXT, RatingPicker, Stars } from '../components/Rating';
import {
  Badge, Btn, Card, ConfirmModal, Empty, Field, Input, Loading, Modal, Page, Person, Select, StatusBadge, Table, Tabs, Textarea,
  fmtDate, fmtDateTime, label, useAction, useHrRole, useLoad,
} from '../ui';

const REC = [{ value: 'strong_yes', label: 'Strong yes' }, { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'strong_no', label: 'Strong no' }];

const Progress = ({ value }) => (
  <div className="flex items-center gap-2 min-w-[120px]">
    <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${value}%` }} /></div>
    <span className="text-xs tabular-nums text-muted-foreground w-9 text-right">{value}%</span>
  </div>
);

// ── Goals ─────────────────────────────────────────────────────────────────

export const GoalsCard = ({ employeeId = 'me', title = 'Goals', cycles = [] }) => {
  const [cycleId, setCycleId] = useState('');
  useEffect(() => { if (!cycleId && cycles.length) setCycleId(cycles.find((c) => c.status === 'active')?.id || cycles[0].id); }, [cycles, cycleId]);
  const goals = useLoad(() => hr.performance.goals(employeeId, cycleId || undefined), [employeeId, cycleId], []);
  const [form, setForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, run] = useAction();
  const save = async () => {
    const body = { title: form.title, description: form.description || undefined, weight: Number(form.weight) || 0, progress: Number(form.progress) || 0, status: form.status, dueDate: form.dueDate || undefined };
    if (!form.id) { body.cycleId = cycleId || null; if (employeeId !== 'me') body.employeeId = employeeId; }
    const ok = await run('s', () => (form.id ? hr.performance.updateGoal(form.id, body) : hr.performance.createGoal(body)), 'Goal saved');
    if (ok) { setForm(null); goals.reload(); }
  };
  const totalWeight = goals.data.reduce((s, g) => s + (g.weight || 0), 0);
  return (
    <Card bodyClassName="p-0" title={title} subtitle={totalWeight && totalWeight !== 100 ? `Weights add up to ${totalWeight}%; aim for 100%.` : 'Progress feeds into the review.'} actions={(
      <>
        {cycles.length > 0 && <Select value={cycleId} onChange={(e) => setCycleId(e.target.value)} options={cycles.map((c) => ({ value: c.id, label: c.name }))} className="w-48" aria-label="Review cycle" />}
        <Btn variant="primary" icon="Plus" onClick={() => setForm({ status: 'not_started', progress: 0, weight: '' })}>Add goal</Btn>
      </>
    )}>
      {goals.loading ? <Loading /> : (
        <Table rows={goals.data} onRowClick={setForm} empty={<Empty icon="Target" title="No goals yet" hint="Agree 3–5 goals with your manager." />} columns={[
          { key: 'title', label: 'Goal', render: (g) => <span className="font-medium">{g.title}{g.description && <span className="block text-xs text-muted-foreground font-normal line-clamp-1">{g.description}</span>}</span> },
          { key: 'weight', label: 'Weight', align: 'right', render: (g) => (g.weight ? `${g.weight}%` : '—') },
          { key: 'dueDate', label: 'Due', render: (g) => (g.dueDate ? fmtDate(g.dueDate) : '—') },
          { key: 'progress', label: 'Progress', render: (g) => <Progress value={g.progress} /> },
          { key: 'status', label: 'Status', render: (g) => <StatusBadge status={g.status} /> },
        ]} />
      )}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? 'Update goal' : 'New goal'} size="lg"
        footer={<>{form?.id && <Btn variant="ghost" className="mr-auto" onClick={() => setDeleting(form)}>Delete</Btn>}<Btn onClick={() => setForm(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 's'} disabled={(form?.title || '').length < 2} onClick={save}>Save</Btn></>}>
        {form && (
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <Field label="Goal" className="sm:col-span-2"><Input value={form.title || ''} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} placeholder="Ship the mobile app v2" /></Field>
            <Field label="How will we measure it?" className="sm:col-span-2"><Textarea value={form.description || ''} onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))} /></Field>
            <Field label="Weight %"><Input type="number" min="0" max="100" value={form.weight ?? ''} onChange={(e) => setForm((prev) => ({ ...prev, weight: e.target.value }))} /></Field>
            <Field label="Due"><Input type="date" value={form.dueDate || ''} onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))} /></Field>
            <Field label={`Progress: ${form.progress || 0}%`}><input type="range" min="0" max="100" step="5" value={form.progress || 0} onChange={(e) => setForm((prev) => ({ ...prev, progress: Number(e.target.value), status: Number(e.target.value) === 100 ? 'done' : form.status }))} className="w-full accent-[var(--color-primary)]" /></Field>
            <Field label="Status"><Select value={form.status} onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))} options={['not_started', 'on_track', 'at_risk', 'done']} /></Field>
          </div>
        )}
      </Modal>
      <ConfirmModal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete this goal?" message={deleting?.title} danger confirmLabel="Delete" busy={busy === 'd'}
        onConfirm={async () => { const ok = await run('d', () => hr.performance.deleteGoal(deleting.id), 'Goal deleted'); if (ok) { setDeleting(null); setForm(null); goals.reload(); } }} />
    </Card>
  );
};

// ── Review form (self or manager) ─────────────────────────────────────────

const ReviewForm = ({ review, as, onClose, onSaved }) => {
  const [form, setForm] = useState(() => (as === 'self'
    ? { rating: review.selfRating || 3, comments: review.selfComments || '' }
    : { rating: review.managerRating || review.selfRating || 3, comments: review.managerComments || '', recommendedIncrementPercent: review.recommendedIncrementPercent ?? '' }));
  const [busy, run] = useAction();
  const patch = (p) => setForm((f) => ({ ...f, ...p }));
  const submit = async () => {
    const body = { rating: form.rating, comments: form.comments };
    if (as === 'manager' && form.recommendedIncrementPercent !== '') body.recommendedIncrementPercent = Number(form.recommendedIncrementPercent);
    const ok = await run('s', () => (as === 'self' ? hr.performance.selfReview(review.id, body) : hr.performance.managerReview(review.id, body)), as === 'self' ? 'Self review sent to your manager' : 'Review submitted');
    if (ok) { onSaved(); onClose(); }
  };
  return (
    <Modal open onClose={onClose} size="lg" title={as === 'self' ? `${review.cycle?.name}: self review` : `Review ${review.employeeName}`} subtitle={review.cycle ? `${fmtDate(review.cycle.periodStart)} – ${fmtDate(review.cycle.periodEnd)}${review.cycle.dueDate ? ` · due ${fmtDate(review.cycle.dueDate)}` : ''}` : ''}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" loading={busy === 's'} disabled={(form.comments || '').trim().length < 3} onClick={submit}>Submit</Btn></>}>
      <div className="p-5 space-y-4">
        {review.goals?.length > 0 && (
          <div className="border border-border rounded-lg divide-y divide-border">
            <div className="px-3 py-2 text-xs text-muted-foreground flex justify-between"><span>Goals</span>{review.goalScore != null && <span>Weighted progress {review.goalScore}%</span>}</div>
            {review.goals.map((g) => <div key={g.id} className="px-3 py-2 flex items-center gap-3 text-sm"><span className="flex-1 truncate">{g.title}</span><Progress value={g.progress} /></div>)}
          </div>
        )}
        {as === 'manager' && review.selfComments && (
          <div className="bg-muted/40 rounded-lg p-3 text-sm">
            <div className="text-xs text-muted-foreground mb-1 flex justify-between"><span>Their self review</span><Stars value={review.selfRating} /></div>
            <p className="whitespace-pre-wrap">{review.selfComments}</p>
          </div>
        )}
        <Field label="Rating" hint={RATING_TEXT[form.rating]}><RatingPicker value={form.rating} onChange={(v) => patch({ rating: v })} /></Field>
        <Field label={as === 'self' ? 'What went well, what was hard, what you want to grow in' : 'Strengths, areas to improve, and examples'}><Textarea rows={6} value={form.comments || ''} onChange={(e) => patch({ comments: e.target.value })} /></Field>
        {as === 'manager' && <Field label="Recommended increment % (optional)"><Input type="number" min="0" max="100" step="0.5" value={form.recommendedIncrementPercent} onChange={(e) => patch({ recommendedIncrementPercent: e.target.value })} className="w-32" /></Field>}
      </div>
    </Modal>
  );
};

// ── Interview feedback ────────────────────────────────────────────────────

const Interviews = () => {
  const list = useLoad(() => hr.hiring.myInterviews(), [], []);
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState({});
  const [busy, run] = useAction();
  return (
    <Card bodyClassName="p-0" title="Interviews I'm on" subtitle="Share your feedback after each interview; HR sees everyone's.">
      {list.loading ? <Loading /> : (
        <Table rows={list.data} empty={<Empty icon="CalendarClock" title="You're not on any interview panel" />} columns={[
          { key: 'scheduledAt', label: 'When', render: (i) => fmtDateTime(i.scheduledAt) },
          { key: 'candidate', label: 'Candidate', render: (i) => <Person name={i.candidate} sub={i.jobTitle} /> },
          { key: 'round', label: 'Round', render: (i) => <span>{i.round}<span className="block text-xs text-muted-foreground">{label(i.mode)}{i.location ? ` · ${i.location}` : ''}</span></span> },
          { key: 'status', label: 'Status', render: (i) => <StatusBadge status={i.status} /> },
          { key: 'fb', label: 'My feedback', align: 'right', render: (i) => (i.myFeedback
            ? <span className="inline-flex items-center gap-2"><Stars value={i.myFeedback.rating} /><Btn variant="ghost" onClick={() => { setForm({ ...i.myFeedback }); setOpen(i); }}>Edit</Btn></span>
            : ['cancelled', 'no_show'].includes(i.status) ? '—' : <Btn variant="primary" onClick={() => { setForm({ rating: 3, recommendation: 'yes' }); setOpen(i); }}>Give feedback</Btn>) },
        ]} />
      )}
      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={`Feedback: ${open?.candidate}`} subtitle={open ? `${open.round} · ${open.jobTitle || ''}` : ''}
        footer={<><Btn onClick={() => setOpen(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'f'} onClick={async () => { const ok = await run('f', () => hr.hiring.feedback(open.id, { rating: form.rating, recommendation: form.recommendation, strengths: form.strengths || undefined, concerns: form.concerns || undefined }), 'Feedback saved'); if (ok) { setOpen(null); list.reload(); } }}>Save</Btn></>}>
        <div className="p-5 space-y-4">
          <Field label="Overall"><RatingPicker value={form.rating} onChange={(v) => setForm((prev) => ({ ...prev, rating: v }))} /></Field>
          <Field label="Hire?"><Select value={form.recommendation} onChange={(e) => setForm((prev) => ({ ...prev, recommendation: e.target.value }))} options={REC} /></Field>
          <Field label="Strengths"><Textarea value={form.strengths || ''} onChange={(e) => setForm((prev) => ({ ...prev, strengths: e.target.value }))} /></Field>
          <Field label="Concerns"><Textarea value={form.concerns || ''} onChange={(e) => setForm((prev) => ({ ...prev, concerns: e.target.value }))} /></Field>
        </div>
      </Modal>
    </Card>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────

const MyPerformancePage = () => {
  const role = useHrRole();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'goals';
  const mine = useLoad(() => hr.performance.myReviews(), [], []);
  const team = useLoad(() => (role?.isManager || role?.isHr ? hr.performance.teamReviews() : Promise.resolve([])), [role?.isManager, role?.isHr], []);
  const cycles = [...new Map(mine.data.map((r) => [r.cycle?.id, r.cycle]).filter(([k]) => k)).values()];
  const [writing, setWriting] = useState(null);
  const pendingSelf = mine.data.filter((r) => r.status === 'self_review' && r.cycle?.status === 'active').length;
  const pendingTeam = team.data.filter((r) => r.status === 'manager_review').length;

  return (
    <Page title="My performance" subtitle="Your goals and reviews, your team's reviews, and interview feedback." wide={false}>
      <Tabs value={tab} onChange={(k) => setParams({ tab: k })} tabs={[
        { key: 'goals', label: 'Goals', icon: 'Target' },
        { key: 'reviews', label: 'My reviews', icon: 'ClipboardCheck', count: pendingSelf },
        (role?.isManager || team.data.length > 0) && { key: 'team', label: 'Team reviews', icon: 'Users', count: pendingTeam },
        { key: 'interviews', label: 'Interviews', icon: 'CalendarClock' },
      ]} />
      {tab === 'goals' && <GoalsCard cycles={cycles} title="My goals" />}
      {tab === 'reviews' && (
        <Card bodyClassName="p-0" title="My reviews">
          {mine.loading ? <Loading /> : (
            <Table rows={mine.data} empty={<Empty icon="ClipboardCheck" title="No reviews yet" hint="HR starts a review cycle; you'll get a notification." />} columns={[
              { key: 'cycle', label: 'Cycle', render: (r) => <span className="font-medium">{r.cycle?.name}<span className="block text-xs text-muted-foreground font-normal">{r.cycle?.dueDate ? `Due ${fmtDate(r.cycle.dueDate)}` : ''}</span></span> },
              { key: 'selfRating', label: 'Self', render: (r) => <Stars value={r.selfRating} /> },
              { key: 'finalRating', label: 'Final', render: (r) => (r.status === 'completed' ? <span className="inline-flex items-center gap-2"><Stars value={r.finalRating ?? r.managerRating} />{RATING_TEXT[Math.round(r.finalRating ?? r.managerRating)] && <span className="text-xs text-muted-foreground">{RATING_TEXT[Math.round(r.finalRating ?? r.managerRating)]}</span>}</span> : <span className="text-muted-foreground text-xs">After review</span>) },
              { key: 'status', label: 'Stage', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'act', label: '', align: 'right', render: (r) => r.status === 'self_review' && r.cycle?.status === 'active' && <Btn variant="primary" onClick={() => setWriting({ review: r, as: 'self' })}>Write self review</Btn> },
            ]} />
          )}
          {mine.data.some((r) => r.status === 'completed' && r.managerComments) && (
            <div className="border-t border-border p-4 space-y-3">
              {mine.data.filter((r) => r.status === 'completed' && r.managerComments).map((r) => (
                <div key={r.id} className="text-sm"><div className="text-xs text-muted-foreground mb-1">{r.cycle?.name}: manager's feedback</div><p className="whitespace-pre-wrap">{r.managerComments}</p></div>
              ))}
            </div>
          )}
        </Card>
      )}
      {tab === 'team' && (
        <Card bodyClassName="p-0" title="Team reviews" subtitle="Your direct reports. Their self review comes first, then yours.">
          {team.loading ? <Loading /> : (
            <Table rows={team.data} empty={<Empty icon="Users" title="No reviews for your team" />} columns={[
              { key: 'employeeName', label: 'Person', render: (r) => <Person name={r.employeeName} sub={r.cycle?.name} /> },
              { key: 'goalScore', label: 'Goals', render: (r) => (r.goalScore != null ? `${r.goalScore}%` : '—') },
              { key: 'selfRating', label: 'Self', render: (r) => <Stars value={r.selfRating} /> },
              { key: 'managerRating', label: 'Yours', render: (r) => <Stars value={r.managerRating} /> },
              { key: 'status', label: 'Stage', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'act', label: '', align: 'right', render: (r) => (r.status === 'manager_review' && r.cycle?.status === 'active'
                ? <Btn variant="primary" onClick={() => setWriting({ review: r, as: 'manager' })}>Review</Btn>
                : r.status === 'self_review' ? <Badge>Waiting for self review</Badge> : null) },
            ]} />
          )}
        </Card>
      )}
      {tab === 'interviews' && <Interviews />}
      {writing && <ReviewForm key={`${writing.as}-${writing.review.id}`} review={writing.review} as={writing.as} onClose={() => setWriting(null)} onSaved={() => { mine.reload(); team.reload(); }} />}
    </Page>
  );
};

export default MyPerformancePage;
