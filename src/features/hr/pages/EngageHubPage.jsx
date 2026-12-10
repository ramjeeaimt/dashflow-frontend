import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import hr from '../../../services/hr.service';
import { AnnouncementCard, TicketThread } from '../components/EngageParts';
import {
  Badge, Btn, Card, Empty, Field, Input, Loading, Modal, Page, Select, StatusBadge, Table, Tabs, Textarea,
  fmtDate, fmtDateTime, label, useAction, useLoad,
} from '../ui';

// ── Survey answering ──────────────────────────────────────────────────────

const Scale = ({ from, to, value, onChange, name, low, high }) => (
  <div>
    <div role="radiogroup" aria-label={name} className="flex flex-wrap gap-1">
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} onClick={() => onChange(n)}
          className={`w-9 h-9 rounded-md border text-sm font-medium transition-colors ${value === n ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:border-primary/50'}`}>{n}</button>
      ))}
    </div>
    {(low || high) && <div className="flex justify-between text-[11px] text-muted-foreground mt-1 max-w-[440px]"><span>{low}</span><span>{high}</span></div>}
  </div>
);

const SurveyModal = ({ survey, onClose, onDone }) => {
  const [answers, setAnswers] = useState({});
  const [busy, run] = useAction();
  if (!survey) return null;
  const set = (id, v) => setAnswers((a) => ({ ...a, [id]: v }));
  const missing = survey.questions.filter((q) => q.type !== 'text' && answers[q.id] === undefined).length;
  return (
    <Modal open onClose={onClose} title={survey.title} subtitle={survey.anonymous ? 'Anonymous: your name is not stored with your answers.' : 'Your name is shared with HR.'} size="lg"
      footer={<><Btn onClick={onClose}>Later</Btn><Btn variant="primary" loading={busy === 's'} disabled={missing > 0} onClick={async () => { const ok = await run('s', () => hr.engage.answer(survey.id, answers), 'Thanks for your answers'); if (ok) { onDone(); onClose(); } }}>Submit</Btn></>}>
      <div className="p-5 space-y-5">
        {survey.description && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{survey.description}</p>}
        {survey.questions.map((q, i) => (
          <fieldset key={q.id} className="space-y-2">
            <legend className="text-sm font-medium">{i + 1}. {q.text}{q.type === 'text' && <span className="text-xs text-muted-foreground font-normal"> (optional)</span>}</legend>
            {q.type === 'enps' && <Scale from={0} to={10} value={answers[q.id]} onChange={(v) => set(q.id, v)} name={q.text} low="Not at all likely" high="Extremely likely" />}
            {q.type === 'rating' && <Scale from={1} to={5} value={answers[q.id]} onChange={(v) => set(q.id, v)} name={q.text} low="Poor" high="Excellent" />}
            {q.type === 'choice' && (
              <div className="space-y-1.5">
                {q.options.map((o) => (
                  <label key={o} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="radio" name={q.id} checked={answers[q.id] === o} onChange={() => set(q.id, o)} className="accent-[var(--color-primary)]" />{o}
                  </label>
                ))}
              </div>
            )}
            {q.type === 'text' && <Textarea aria-label={q.text} value={answers[q.id] || ''} onChange={(e) => set(q.id, e.target.value)} maxLength={3000} />}
          </fieldset>
        ))}
      </div>
    </Modal>
  );
};

// ── Training ──────────────────────────────────────────────────────────────

const MyTraining = () => {
  const list = useLoad(() => hr.engage.myTraining(), [], []);
  const [done, setDone] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [busy, run] = useAction();
  const update = async (row, status, fb) => { const ok = await run(row.id, () => hr.engage.updateMyTraining(row.id, { status, feedback: fb || undefined }), status === 'completed' ? 'Marked complete' : 'Started'); if (ok) list.reload(); return ok; };
  return (
    <Card bodyClassName="p-0" title="My training">
      {list.loading ? <Loading /> : (
        <Table rows={list.data} empty={<Empty icon="GraduationCap" title="No training assigned" />} columns={[
          { key: 'course', label: 'Course', render: (r) => (
            <span>
              <span className="font-medium">{r.course.title}</span>{r.course.mandatory && <Badge tone="red" className="ml-2">Mandatory</Badge>}
              {r.course.description && <span className="block text-xs text-muted-foreground line-clamp-2">{r.course.description}</span>}
            </span>
          ) },
          { key: 'hours', label: 'Hours', align: 'right', render: (r) => r.course.durationHours },
          { key: 'due', label: 'Due', render: (r) => (r.course.dueDate ? fmtDate(r.course.dueDate) : '—') },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'act', label: '', align: 'right', render: (r) => (
            <div className="flex justify-end gap-1">
              {r.course.contentUrl && <a href={r.course.contentUrl} target="_blank" rel="noreferrer" onClick={() => r.status === 'assigned' && update(r, 'in_progress')} className="h-9 px-3 inline-flex items-center rounded-md border border-border text-sm hover:bg-muted">Open</a>}
              {r.status !== 'completed' && <Btn variant="primary" loading={busy === r.id} onClick={() => { setFeedback(''); setDone(r); }}>Done</Btn>}
            </div>
          ) },
        ]} />
      )}
      <Modal open={Boolean(done)} onClose={() => setDone(null)} title={`Finished ${done?.course.title}?`}
        footer={<><Btn onClick={() => setDone(null)}>Cancel</Btn><Btn variant="primary" loading={busy === done?.id} onClick={async () => { if (await update(done, 'completed', feedback)) setDone(null); }}>Mark complete</Btn></>}>
        <div className="p-5"><Field label="Feedback on the course (optional)"><Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} /></Field></div>
      </Modal>
    </Card>
  );
};

// ── Helpdesk ──────────────────────────────────────────────────────────────

const MyTickets = () => {
  const list = useLoad(() => hr.engage.myTickets(), [], []);
  const [form, setForm] = useState(null);
  const [open, setOpen] = useState(null);
  const [busy, run] = useAction();
  const current = open && list.data.find((t) => t.id === open);
  return (
    <Card bodyClassName="p-0" title="Ask HR" subtitle="Questions about pay, leave, attendance, IT or documents." actions={<Btn variant="primary" icon="Plus" onClick={() => setForm({ category: 'payroll', priority: 'normal' })}>New question</Btn>}>
      {list.loading ? <Loading /> : (
        <Table rows={list.data} onRowClick={(t) => setOpen(t.id)} empty={<Empty icon="LifeBuoy" title="No questions yet" />} columns={[
          { key: 'subject', label: 'Subject', render: (t) => <span className="font-medium">{t.subject}<span className="block text-xs text-muted-foreground font-normal">{label(t.category)}</span></span> },
          { key: 'updatedAt', label: 'Updated', render: (t) => fmtDateTime(t.updatedAt) },
          { key: 'replies', label: 'Replies', align: 'right', render: (t) => (t.comments || []).filter((c) => c.fromHr).length },
          { key: 'status', label: 'Status', render: (t) => <StatusBadge status={t.status} /> },
        ]} />
      )}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title="Ask HR"
        footer={<><Btn onClick={() => setForm(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'r'} disabled={(form?.subject || '').length < 3 || (form?.description || '').length < 3} onClick={async () => { const ok = await run('r', () => hr.engage.raise(form), 'Sent to HR'); if (ok) { setForm(null); list.reload(); } }}>Send</Btn></>}>
        {form && (
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <Field label="About"><Select value={form.category} onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))} options={['payroll', 'leave', 'attendance', 'it', 'documents', 'other']} /></Field>
            <Field label="Urgency"><Select value={form.priority} onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))} options={['low', 'normal', 'high']} /></Field>
            <Field label="Subject" className="sm:col-span-2"><Input value={form.subject || ''} onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))} /></Field>
            <Field label="Details" className="sm:col-span-2"><Textarea rows={5} value={form.description || ''} onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))} /></Field>
          </div>
        )}
      </Modal>
      <Modal open={Boolean(current)} onClose={() => setOpen(null)} title={current?.subject} subtitle={current ? `${label(current.category)} · ${label(current.status)}${current.assigneeName ? ` · with ${current.assigneeName}` : ''}` : ''} size="lg">
        {current && (
          <div className="p-5">
            <TicketThread ticket={current} busy={busy === 'c'} onComment={async (text) => { const ok = await run('c', () => hr.engage.comment(current.id, text)); if (ok) list.reload(); return ok; }} />
          </div>
        )}
      </Modal>
    </Card>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────

const EngageHubPage = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'news';
  const news = useLoad(() => hr.engage.announcements(), [], []);
  const surveys = useLoad(() => hr.engage.surveys(), [], []);
  const [answering, setAnswering] = useState(null);
  const openSurveys = surveys.data.filter((s) => s.status === 'open' && !s.answered);

  return (
    <Page title="Engage" subtitle="Company news, your training, surveys, and questions for HR." wide={false}>
      <Tabs value={tab} onChange={(k) => setParams({ tab: k })} tabs={[
        { key: 'news', label: 'News', icon: 'Megaphone' },
        { key: 'training', label: 'Training', icon: 'GraduationCap' },
        { key: 'surveys', label: 'Surveys', icon: 'ClipboardList', count: openSurveys.length },
        { key: 'help', label: 'Ask HR', icon: 'LifeBuoy' },
      ]} />
      {tab === 'news' && (news.loading ? <Loading /> : !news.data.length ? <Card><Empty icon="Megaphone" title="No announcements" /></Card> : (
        <div className="space-y-3">{news.data.map((a) => <AnnouncementCard key={a.id} a={a} />)}</div>
      ))}
      {tab === 'training' && <MyTraining />}
      {tab === 'surveys' && (
        <Card bodyClassName="p-0" title="Surveys">
          {surveys.loading ? <Loading /> : (
            <Table rows={surveys.data.filter((s) => s.status === 'open')} empty={<Empty icon="ClipboardList" title="No open surveys" />} columns={[
              { key: 'title', label: 'Survey', render: (s) => <span className="font-medium">{s.title}{s.anonymous && <Badge className="ml-2">Anonymous</Badge>}</span> },
              { key: 'q', label: 'Questions', render: (s) => s.questions.length },
              { key: 'closesOn', label: 'Closes', render: (s) => (s.closesOn ? fmtDate(s.closesOn) : '—') },
              { key: 'act', label: '', align: 'right', render: (s) => (s.answered ? <Badge tone="green">Answered</Badge> : <Btn variant="primary" onClick={() => setAnswering(s)}>Answer</Btn>) },
            ]} />
          )}
        </Card>
      )}
      {tab === 'help' && <MyTickets />}
      <SurveyModal survey={answering} onClose={() => setAnswering(null)} onDone={surveys.reload} />
    </Page>
  );
};

export default EngageHubPage;
