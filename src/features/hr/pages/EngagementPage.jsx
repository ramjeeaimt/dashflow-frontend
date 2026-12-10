import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { API_ENDPOINTS } from '../../../api/endpoints';
import hr from '../../../services/hr.service';
import {
  Badge, Btn, Card, ConfirmModal, EmployeeMultiSelect, Empty, Field, Input, Loading, Modal, Page, Person, Select, StatusBadge, Table, Tabs, Textarea, Toggle,
  fmtDate, fmtDateTime, label, useAction, useList, useLoad,
} from '../ui';
import { AnnouncementCard, CATEGORY_TONE, TicketThread } from '../components/EngageParts';

// ── Announcements ─────────────────────────────────────────────────────────

const Announcements = () => {
  const list = useLoad(() => hr.engage.announcements(), [], []);
  const departments = useList(API_ENDPOINTS.DEPARTMENTS.BASE);
  const [form, setForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, run] = useAction();
  const save = async () => {
    const body = { title: form.title, body: form.body, category: form.category, departmentIds: form.departmentIds || [], pinned: Boolean(form.pinned), expiresOn: form.expiresOn || null, notify: Boolean(form.notify) };
    const ok = await run('s', () => (form.id ? hr.engage.updateAnnouncement(form.id, body) : hr.engage.announce(body)), 'Announcement posted');
    if (ok) { setForm(null); list.reload(); }
  };
  const deptName = (id) => departments.data.find((d) => d.id === id)?.name;
  return (
    <div className="space-y-3">
      <div className="flex justify-end"><Btn variant="primary" icon="Megaphone" onClick={() => setForm({ category: 'general', notify: true, departmentIds: [] })}>New announcement</Btn></div>
      {list.loading ? <Loading /> : !list.data.length ? <Card><Empty icon="Megaphone" title="No announcements" hint="Post news, policy changes and events. Everyone sees them on their dashboard and in Engage." /></Card> : list.data.map((a) => (
        <AnnouncementCard key={a.id} a={a} actions={(
          <div className="flex items-center gap-1 shrink-0">
            {a.departmentIds?.length > 0 && <Badge tone="blue">{a.departmentIds.map(deptName).filter(Boolean).join(', ') || `${a.departmentIds.length} dept`}</Badge>}
            <Btn variant="ghost" icon="Pencil" aria-label="Edit" onClick={() => setForm({ ...a, notify: false })} />
            <Btn variant="ghost" icon="Trash2" aria-label="Delete" onClick={() => setDeleting(a)} />
          </div>
        )} />
      ))}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? 'Edit announcement' : 'New announcement'} size="lg"
        footer={<><Btn onClick={() => setForm(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 's'} disabled={(form?.title || '').length < 2 || (form?.body || '').length < 2} onClick={save}>{form?.id ? 'Save' : 'Post'}</Btn></>}>
        {form && (
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <Field label="Title" className="sm:col-span-2"><Input value={form.title || ''} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} /></Field>
            <Field label="Message" className="sm:col-span-2"><Textarea rows={6} value={form.body || ''} onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))} /></Field>
            <Field label="Category"><Select value={form.category} onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))} options={Object.keys(CATEGORY_TONE)} /></Field>
            <Field label="Show until (optional)"><Input type="date" value={form.expiresOn || ''} onChange={(e) => setForm((prev) => ({ ...prev, expiresOn: e.target.value }))} /></Field>
            <div className="sm:col-span-2">
              <span className="text-xs font-medium text-muted-foreground">Who sees it</span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <button type="button" onClick={() => setForm((prev) => ({ ...prev, departmentIds: [] }))} className={`px-2.5 h-7 rounded-full border text-xs ${!form.departmentIds?.length ? 'bg-primary text-primary-foreground border-primary' : 'border-border'}`}>Everyone</button>
                {departments.data.map((d) => {
                  const on = form.departmentIds?.includes(d.id);
                  return <button key={d.id} type="button" aria-pressed={on} onClick={() => setForm((prev) => ({ ...prev, departmentIds: on ? form.departmentIds.filter((x) => x !== d.id) : [...(form.departmentIds || []), d.id] }))} className={`px-2.5 h-7 rounded-full border text-xs ${on ? 'bg-primary/10 text-primary border-primary/40' : 'border-border'}`}>{d.name}</button>;
                })}
              </div>
            </div>
            <Toggle checked={form.pinned} onChange={(v) => setForm((prev) => ({ ...prev, pinned: v }))} label="Pin to top" />
            <Toggle checked={form.notify} onChange={(v) => setForm((prev) => ({ ...prev, notify: v }))} label="Send a notification" />
          </div>
        )}
      </Modal>
      <ConfirmModal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete announcement?" message={deleting?.title} danger confirmLabel="Delete" busy={busy === 'd'}
        onConfirm={async () => { const ok = await run('d', () => hr.engage.deleteAnnouncement(deleting.id), 'Deleted'); if (ok) { setDeleting(null); list.reload(); } }} />
    </div>
  );
};

// ── Training ──────────────────────────────────────────────────────────────

const Training = () => {
  const list = useLoad(() => hr.engage.courses(), [], []);
  const [form, setForm] = useState(null);
  const [enrolling, setEnrolling] = useState(null);
  const [ids, setIds] = useState([]);
  const [viewing, setViewing] = useState(null);
  const enr = useLoad(() => (viewing ? hr.engage.enrollments(viewing.id) : Promise.resolve([])), [viewing?.id], []);
  const [busy, run] = useAction();
  const save = async () => {
    const body = { title: form.title, description: form.description || undefined, contentUrl: form.contentUrl || undefined, durationHours: Number(form.durationHours) || 1, mandatory: Boolean(form.mandatory), dueDate: form.dueDate || null, active: form.active !== false };
    const ok = await run('s', () => (form.id ? hr.engage.updateCourse(form.id, body) : hr.engage.createCourse(body)), 'Course saved');
    if (ok) { setForm(null); list.reload(); }
  };
  const enroll = async (all) => {
    const r = await run('e', () => hr.engage.enroll(enrolling.id, all ? { all: true } : { employeeIds: ids }));
    if (r) { toast.success(`${r.enrolled} enrolled${r.alreadyEnrolled ? `, ${r.alreadyEnrolled} already were` : ''}`); setEnrolling(null); list.reload(); }
  };
  return (
    <Card bodyClassName="p-0" title="Courses" actions={<Btn variant="primary" icon="Plus" onClick={() => setForm({ durationHours: 1, active: true })}>New course</Btn>}>
      {list.loading ? <Loading /> : (
        <Table rows={list.data} onRowClick={setViewing} empty={<Empty icon="GraduationCap" title="No courses" hint="Add induction, POSH, security awareness or skill courses and assign them." />} columns={[
          { key: 'title', label: 'Course', render: (c) => <span className="font-medium">{c.title}{c.mandatory && <Badge tone="red" className="ml-2">Mandatory</Badge>}{!c.active && <Badge className="ml-2">Inactive</Badge>}</span> },
          { key: 'durationHours', label: 'Hours', align: 'right' },
          { key: 'dueDate', label: 'Due', render: (c) => (c.dueDate ? fmtDate(c.dueDate) : '—') },
          { key: 'progress', label: 'Completed', render: (c) => `${c.completed}/${c.enrolled}` },
          { key: 'act', label: '', align: 'right', render: (c) => (
            <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
              <Btn icon="UserPlus" onClick={() => { setIds([]); setEnrolling(c); }}>Assign</Btn>
              <Btn variant="ghost" icon="Pencil" aria-label="Edit" onClick={() => setForm(c)} />
            </div>
          ) },
        ]} />
      )}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? 'Edit course' : 'New course'} size="lg"
        footer={<><Btn onClick={() => setForm(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 's'} disabled={(form?.title || '').length < 2} onClick={save}>Save</Btn></>}>
        {form && (
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <Field label="Title" className="sm:col-span-2"><Input value={form.title || ''} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} /></Field>
            <Field label="Description" className="sm:col-span-2"><Textarea value={form.description || ''} onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))} /></Field>
            <Field label="Link to material" hint="Video, slides or LMS link" className="sm:col-span-2"><Input type="url" value={form.contentUrl || ''} onChange={(e) => setForm((prev) => ({ ...prev, contentUrl: e.target.value }))} placeholder="https://" /></Field>
            <Field label="Hours"><Input type="number" min="0" step="0.5" value={form.durationHours} onChange={(e) => setForm((prev) => ({ ...prev, durationHours: e.target.value }))} /></Field>
            <Field label="Complete by"><Input type="date" value={form.dueDate || ''} onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))} /></Field>
            <Toggle checked={form.mandatory} onChange={(v) => setForm((prev) => ({ ...prev, mandatory: v }))} label="Mandatory" />
            <Toggle checked={form.active !== false} onChange={(v) => setForm((prev) => ({ ...prev, active: v }))} label="Active" />
          </div>
        )}
      </Modal>
      <Modal open={Boolean(enrolling)} onClose={() => setEnrolling(null)} title={`Assign ${enrolling?.title}`}
        footer={<><Btn onClick={() => enroll(true)} loading={busy === 'e'}>Everyone</Btn><Btn variant="primary" loading={busy === 'e'} disabled={!ids.length} onClick={() => enroll(false)}>Assign {ids.length || ''}</Btn></>}>
        <div className="p-5"><EmployeeMultiSelect value={ids} onChange={setIds} /></div>
      </Modal>
      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title={viewing?.title} subtitle="Who is assigned and how far they are" size="lg">
        {enr.loading ? <Loading /> : (
          <Table rows={enr.data} empty={<Empty title="No one assigned" />} columns={[
            { key: 'employeeName', label: 'Employee' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'completedAt', label: 'Completed', render: (r) => (r.completedAt ? fmtDate(r.completedAt) : '—') },
            { key: 'feedback', label: 'Feedback', render: (r) => <span className="text-muted-foreground">{r.feedback || '—'}</span> },
          ]} />
        )}
      </Modal>
    </Card>
  );
};

// ── Surveys ───────────────────────────────────────────────────────────────

const QTYPES = [{ value: 'enps', label: 'eNPS (0–10)' }, { value: 'rating', label: 'Rating (1–5)' }, { value: 'choice', label: 'Multiple choice' }, { value: 'text', label: 'Free text' }];
const newQ = (type = 'rating') => ({ id: Math.random().toString(36).slice(2, 10), type, text: '', options: type === 'choice' ? ['', ''] : undefined });

const Bars = ({ items }) => {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="space-y-1">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-2 text-xs">
          <span className="w-24 truncate text-muted-foreground">{i.label}</span>
          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden"><div className="h-full bg-primary rounded-full" style={{ width: `${(i.count / max) * 100}%` }} /></div>
          <span className="w-6 text-right tabular-nums">{i.count}</span>
        </div>
      ))}
    </div>
  );
};

const Results = ({ survey, onClose }) => {
  const r = useLoad(() => hr.engage.results(survey.id), [survey.id], null);
  return (
    <Modal open onClose={onClose} title={survey.title} subtitle={r.data ? `${r.data.responses} response(s)` : ''} size="lg">
      {r.loading ? <Loading /> : r.data && (
        <div className="p-5 space-y-4">
          {r.data.hidden && <p className="text-sm text-amber-700 dark:text-amber-300">This survey is anonymous. Results appear once at least {r.data.minForAnonymous} people answer, so no one can be identified.</p>}
          {r.data.questions.map((q) => (
            <div key={q.id} className="border border-border rounded-lg p-3">
              <div className="text-sm font-medium">{q.text}</div>
              <div className="text-xs text-muted-foreground mb-2">{q.answered} answered</div>
              {q.type === 'enps' && q.enps !== undefined && (
                <div className="space-y-2">
                  <div className="flex items-baseline gap-2"><span className={`text-2xl font-semibold ${q.enps >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{q.enps ?? '—'}</span><span className="text-xs text-muted-foreground">eNPS · {q.promoters} promoters, {q.passives} passives, {q.detractors} detractors</span></div>
                  <Bars items={q.distribution.map((c, i) => ({ label: String(i), count: c }))} />
                </div>
              )}
              {q.type === 'rating' && q.average !== undefined && (<div className="space-y-2"><div className="text-xl font-semibold">{q.average ?? '—'} <span className="text-xs text-muted-foreground font-normal">average of 5</span></div><Bars items={q.distribution.map((c, i) => ({ label: `${i + 1} ★`, count: c }))} /></div>)}
              {q.type === 'choice' && q.counts && <Bars items={q.counts.map((c) => ({ label: c.option, count: c.count }))} />}
              {q.type === 'text' && q.comments && (
                <ul className="space-y-1.5 max-h-60 overflow-y-auto">{q.comments.map((c, i) => <li key={i} className="text-sm bg-muted/40 rounded-md px-3 py-1.5">{String(c)}</li>)}</ul>
              )}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
};

const Surveys = () => {
  const list = useLoad(() => hr.engage.surveys(), [], []);
  const [form, setForm] = useState(null);
  const [results, setResults] = useState(null);
  const [busy, run] = useAction();
  const setQ = (i, patch) => setForm((f) => ({ ...f, questions: f.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)) }));
  const valid = form && form.title?.length >= 2 && form.questions.length && form.questions.every((q) => q.text.length >= 2 && (q.type !== 'choice' || q.options.filter(Boolean).length >= 2));
  const save = async () => {
    const body = { title: form.title, description: form.description || undefined, anonymous: form.anonymous !== false, closesOn: form.closesOn || null, questions: form.questions.map((q) => ({ id: q.id, type: q.type, text: q.text, ...(q.type === 'choice' ? { options: q.options.filter(Boolean) } : {}) })) };
    const ok = await run('s', () => (form.id ? hr.engage.updateSurvey(form.id, body) : hr.engage.createSurvey(body)), 'Survey saved');
    if (ok) { setForm(null); list.reload(); }
  };
  const status = async (s, st) => { const ok = await run(`st${s.id}`, () => hr.engage.setSurveyStatus(s.id, st), st === 'open' ? 'Survey is open; everyone has been told' : 'Survey closed'); if (ok) list.reload(); };
  return (
    <Card bodyClassName="p-0" title="Surveys" subtitle="Pulse checks and eNPS. Anonymous surveys never store who answered." actions={(
      <>
        <Btn icon="Gauge" onClick={() => setForm({ title: 'Quarterly eNPS', anonymous: true, questions: [{ ...newQ('enps'), text: 'How likely are you to recommend working here to a friend?' }, { ...newQ('text'), text: 'What is one thing we should change?' }] })}>eNPS template</Btn>
        <Btn variant="primary" icon="Plus" onClick={() => setForm({ anonymous: true, questions: [newQ()] })}>New survey</Btn>
      </>
    )}>
      {list.loading ? <Loading /> : (
        <Table rows={list.data} empty={<Empty icon="ClipboardList" title="No surveys" />} columns={[
          { key: 'title', label: 'Survey', render: (s) => <span className="font-medium">{s.title}{s.anonymous && <Badge className="ml-2">Anonymous</Badge>}</span> },
          { key: 'questions', label: 'Questions', render: (s) => s.questions.length },
          { key: 'responses', label: 'Responses', align: 'right' },
          { key: 'closesOn', label: 'Closes', render: (s) => (s.closesOn ? fmtDate(s.closesOn) : '—') },
          { key: 'status', label: 'Status', render: (s) => <StatusBadge status={s.status} /> },
          { key: 'act', label: '', align: 'right', render: (s) => (
            <div className="flex justify-end gap-1">
              {s.status === 'draft' && <Btn variant="ghost" icon="Pencil" aria-label="Edit" onClick={() => setForm(s)} />}
              {s.status !== 'draft' && <Btn icon="BarChart3" onClick={() => setResults(s)}>Results</Btn>}
              {s.status !== 'open' && <Btn variant="primary" loading={busy === `st${s.id}`} onClick={() => status(s, 'open')}>{s.status === 'draft' ? 'Open' : 'Reopen'}</Btn>}
              {s.status === 'open' && <Btn loading={busy === `st${s.id}`} onClick={() => status(s, 'closed')}>Close</Btn>}
            </div>
          ) },
        ]} />
      )}
      {results && <Results survey={results} onClose={() => setResults(null)} />}
      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? 'Edit survey' : 'New survey'} size="xl"
        footer={<><Btn onClick={() => setForm(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 's'} disabled={!valid} onClick={save}>Save draft</Btn></>}>
        {form && (
          <div className="p-5 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Title"><Input value={form.title || ''} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} /></Field>
              <Field label="Closes on (optional)"><Input type="date" value={form.closesOn || ''} onChange={(e) => setForm((prev) => ({ ...prev, closesOn: e.target.value }))} /></Field>
              <Field label="Intro" className="sm:col-span-2"><Textarea value={form.description || ''} onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))} /></Field>
              <Toggle checked={form.anonymous !== false} onChange={(v) => setForm((prev) => ({ ...prev, anonymous: v }))} label="Anonymous" hint="Names are never stored with answers." />
            </div>
            <ol className="space-y-3">
              {form.questions.map((q, i) => (
                <li key={q.id} className="border border-border rounded-lg p-3 space-y-2">
                  <div className="flex gap-2 items-end">
                    <Field label={`Question ${i + 1}`} className="flex-1"><Input value={q.text} onChange={(e) => setQ(i, { text: e.target.value })} /></Field>
                    <Field label="Type"><Select value={q.type} onChange={(e) => setQ(i, { type: e.target.value, options: e.target.value === 'choice' ? (q.options || ['', '']) : undefined })} options={QTYPES} /></Field>
                    <Btn variant="ghost" icon="Trash2" aria-label="Remove question" disabled={form.questions.length < 2} onClick={() => setForm((prev) => ({ ...prev, questions: form.questions.filter((_, k) => k !== i) }))} />
                  </div>
                  {q.type === 'choice' && (
                    <div className="pl-3 space-y-1.5">
                      {q.options.map((o, k) => (
                        <div key={k} className="flex gap-2">
                          <Input aria-label={`Option ${k + 1}`} value={o} placeholder={`Option ${k + 1}`} onChange={(e) => setQ(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} />
                          <Btn variant="ghost" icon="X" aria-label="Remove option" disabled={q.options.length < 3} onClick={() => setQ(i, { options: q.options.filter((_, j) => j !== k) })} />
                        </div>
                      ))}
                      {q.options.length < 10 && <Btn variant="ghost" icon="Plus" onClick={() => setQ(i, { options: [...q.options, ''] })}>Option</Btn>}
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {form.questions.length < 30 && <Btn icon="Plus" onClick={() => setForm((prev) => ({ ...prev, questions: [...form.questions, newQ()] }))}>Add question</Btn>}
          </div>
        )}
      </Modal>
    </Card>
  );
};

// ── Helpdesk ──────────────────────────────────────────────────────────────

const Helpdesk = () => {
  const [status, setStatus] = useState('');
  const list = useLoad(() => hr.engage.tickets(status || undefined), [status], []);
  const [open, setOpen] = useState(null);
  const [busy, run] = useAction();
  const current = open && list.data.find((t) => t.id === open);
  const update = async (patch) => { const ok = await run('u', () => hr.engage.updateTicket(current.id, patch), 'Ticket updated'); if (ok) list.reload(); };
  return (
    <Card bodyClassName="p-0" title="Helpdesk" subtitle="Questions employees raise about pay, leave, attendance, IT or documents." actions={<Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All" options={['open', 'in_progress', 'resolved', 'closed']} className="w-36" />}>
      {list.loading ? <Loading /> : (
        <Table rows={list.data} onRowClick={(t) => setOpen(t.id)} empty={<Empty icon="LifeBuoy" title="No tickets" />} columns={[
          { key: 'subject', label: 'Ticket', render: (t) => <Person name={t.subject} sub={`${t.employeeName} · ${label(t.category)}`} /> },
          { key: 'priority', label: 'Priority', render: (t) => <Badge tone={t.priority === 'high' ? 'red' : t.priority === 'low' ? 'gray' : 'blue'}>{label(t.priority)}</Badge> },
          { key: 'assigneeName', label: 'With', render: (t) => t.assigneeName || '—' },
          { key: 'updatedAt', label: 'Updated', render: (t) => fmtDateTime(t.updatedAt) },
          { key: 'status', label: 'Status', render: (t) => <StatusBadge status={t.status} /> },
        ]} />
      )}
      <Modal open={Boolean(current)} onClose={() => setOpen(null)} title={current?.subject} subtitle={current ? `${current.employeeName} · ${label(current.category)} · raised ${fmtDateTime(current.createdAt)}` : ''} size="lg">
        {current && (
          <div className="p-5 space-y-4">
            <div className="grid sm:grid-cols-3 gap-3">
              <Field label="Status"><Select value={current.status} onChange={(e) => update({ status: e.target.value })} options={['open', 'in_progress', 'resolved', 'closed']} /></Field>
              <Field label="Priority"><Select value={current.priority} onChange={(e) => update({ priority: e.target.value })} options={['low', 'normal', 'high']} /></Field>
              <Field label="Handled by"><Input defaultValue={current.assigneeName || ''} onBlur={(e) => e.target.value !== (current.assigneeName || '') && update({ assigneeName: e.target.value })} placeholder="Name" /></Field>
            </div>
            <TicketThread ticket={current} busy={busy === 'c'} onComment={async (text) => { const ok = await run('c', () => hr.engage.comment(current.id, text)); if (ok) list.reload(); return ok; }} />
          </div>
        )}
      </Modal>
    </Card>
  );
};

const EngagementPage = () => {
  const [tab, setTab] = useState('announcements');
  return (
    <Page title="Engagement" subtitle="Announcements, training, surveys and the employee helpdesk.">
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'announcements', label: 'Announcements', icon: 'Megaphone' },
        { key: 'training', label: 'Training', icon: 'GraduationCap' },
        { key: 'surveys', label: 'Surveys', icon: 'ClipboardList' },
        { key: 'helpdesk', label: 'Helpdesk', icon: 'LifeBuoy' },
      ]} />
      {tab === 'announcements' && <Announcements />}
      {tab === 'training' && <Training />}
      {tab === 'surveys' && <Surveys />}
      {tab === 'helpdesk' && <Helpdesk />}
    </Page>
  );
};

export default EngagementPage;
