import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_ENDPOINTS } from '../../../api/endpoints';
import hr from '../../../services/hr.service';
import {
  Badge, Btn, Card, EmployeeMultiSelect, EmployeeSelect, Empty, Field, Icon, Input, Loading, Modal, Page, Person, Select, Stat, StatusBadge, Table, Tabs, Textarea, Toggle,
  fmtDate, fmtDateTime, label, money, useAction, useList, useLoad,
} from '../ui';
import { Stars } from '../components/Rating';

const STAGES = ['PENDING', 'REVIEWED', 'SHORTLISTED', 'CALL DONE', 'INTERVIEW DONE', 'GOOGLE MEET DONE', 'SELECTED', 'REJECTED'];
const STAGE_TONE = { PENDING: 'amber', REVIEWED: 'gray', SHORTLISTED: 'blue', 'CALL DONE': 'blue', 'INTERVIEW DONE': 'violet', 'GOOGLE MEET DONE': 'violet', SELECTED: 'green', REJECTED: 'red' };
const REC = { strong_yes: ['Strong yes', 'green'], yes: ['Yes', 'green'], no: ['No', 'red'], strong_no: ['Strong no', 'red'] };
const NEXT_OFFER = { pending_approval: [['rejected', 'Reject', 'ghost'], ['approved', 'Approve', 'primary']], approved: [['sent', 'Mark sent', 'primary']], sent: [['declined', 'Declined', 'ghost'], ['accepted', 'Accepted', 'primary']] };
const stageLabel = (s) => s.charAt(0) + s.slice(1).toLowerCase();

// ── Pipeline drawer for one candidate ─────────────────────────────────────

const CandidateModal = ({ applicationId, onClose, onChanged }) => {
  const navigate = useNavigate();
  const p = useLoad(() => (applicationId ? hr.hiring.pipeline(applicationId) : Promise.resolve(null)), [applicationId], null);
  const departments = useList(API_ENDPOINTS.DEPARTMENTS.BASE);
  const designations = useList(API_ENDPOINTS.DESIGNATIONS.BASE);
  const [mode, setMode] = useState(null);
  const [form, setForm] = useState({});
  const [busy, run] = useAction();
  useEffect(() => setMode(null), [applicationId]);
  if (!applicationId) return null;
  const d = p.data;
  const app = d?.application;
  const done = () => { setMode(null); p.reload(); onChanged(); };
  const offer = d?.offers?.[0];

  const schedule = async () => {
    const ok = await run('sch', () => hr.hiring.schedule({
      applicationId, round: form.round, scheduledAt: new Date(form.scheduledAt).toISOString(), durationMinutes: Number(form.durationMinutes) || 45,
      mode: form.mode, location: form.location || undefined, interviewerIds: form.interviewerIds || [],
    }), 'Interview scheduled; the panel has been told');
    if (ok) done();
  };
  const makeOffer = async () => {
    const ok = await run('off', () => hr.hiring.createOffer({
      applicationId, designation: form.designation, departmentId: form.departmentId || undefined, annualCtc: Number(form.annualCtc), joiningDate: form.joiningDate, notes: form.notes || undefined,
    }), 'Offer created; it needs approval before it is sent');
    if (ok) done();
  };
  const convert = async () => {
    const r = await run('cv', () => hr.hiring.convert(offer.id, {
      employeeCode: form.employeeCode, designationId: form.designationId || undefined, departmentId: form.departmentId || undefined, reportingManagerId: form.reportingManagerId || undefined,
    }), `${app.fullName} is now an employee. Onboarding has started.`);
    if (r) { onChanged(); onClose(); navigate(`/hr/people/${r.employeeId}`); }
  };

  return (
    <Modal open onClose={onClose} size="xl" title={app?.fullName || 'Candidate'} subtitle={app ? [app.jobTitle, app.email, app.phone].filter(Boolean).join(' · ') : ''}>
      {p.loading && !d ? <Loading /> : d && (
        <div className="p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <Field label="Stage" className="w-56">
              <Select value={app.status} onChange={async (e) => { const v = e.target.value; const ok = await run('st', () => hr.hiring.setCandidateStatus(applicationId, v), 'Stage updated'); if (ok) { p.reload(); onChanged(); } }} options={STAGES.map((s) => ({ value: s, label: stageLabel(s) }))} />
            </Field>
            <div className="text-sm text-muted-foreground">{[app.experience && `${app.experience} experience`, app.location].filter(Boolean).join(' · ')}</div>
            {d.averageRating != null && <div className="ml-auto text-sm">Panel average <Stars value={d.averageRating} /></div>}
          </div>

          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold">Interviews</h3>
              <Btn icon="CalendarPlus" onClick={() => { setForm({ round: `Round ${d.interviews.length + 1}`, mode: 'video', durationMinutes: 45, interviewerIds: [] }); setMode('schedule'); }}>Schedule</Btn>
            </div>
            {!d.interviews.length ? <p className="text-sm text-muted-foreground">No interviews yet.</p> : (
              <ul className="space-y-2">
                {d.interviews.map((i) => (
                  <li key={i.id} className="border border-border rounded-lg p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-sm">{i.round}</span>
                      <StatusBadge status={i.status} />
                      <span className="text-xs text-muted-foreground">{fmtDateTime(i.scheduledAt)} · {i.durationMinutes} min · {label(i.mode)}{i.location ? ` · ${i.location}` : ''}</span>
                      {i.status === 'scheduled' && (
                        <span className="ml-auto flex gap-1">
                          <Btn variant="ghost" onClick={async () => { const ok = await run(`i${i.id}`, () => hr.hiring.setInterviewStatus(i.id, 'cancelled'), 'Cancelled'); if (ok) p.reload(); }}>Cancel</Btn>
                          <Btn variant="ghost" onClick={async () => { const ok = await run(`i${i.id}`, () => hr.hiring.setInterviewStatus(i.id, 'no_show'), 'Marked no-show'); if (ok) p.reload(); }}>No-show</Btn>
                          <Btn onClick={async () => { const ok = await run(`i${i.id}`, () => hr.hiring.setInterviewStatus(i.id, 'completed'), 'Marked done'); if (ok) p.reload(); }}>Done</Btn>
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Panel: {i.panel.map((x) => x.name).join(', ') || '—'}</div>
                    {i.feedback.length > 0 && (
                      <ul className="mt-2 space-y-1.5">
                        {i.feedback.map((f) => (
                          <li key={f.id} className="text-sm bg-muted/40 rounded-md px-3 py-2">
                            <div className="flex items-center gap-2"><span className="font-medium">{f.interviewerName}</span><Stars value={f.rating} /><Badge tone={REC[f.recommendation]?.[1]}>{REC[f.recommendation]?.[0]}</Badge></div>
                            {f.strengths && <p className="text-xs mt-1"><span className="text-muted-foreground">Strengths:</span> {f.strengths}</p>}
                            {f.concerns && <p className="text-xs"><span className="text-muted-foreground">Concerns:</span> {f.concerns}</p>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold">Offer</h3>
              {(!offer || ['rejected', 'declined'].includes(offer.status)) && <Btn icon="FileSignature" onClick={() => { setForm({ designation: app.jobTitle || '' }); setMode('offer'); }}>Make offer</Btn>}
            </div>
            {!offer ? <p className="text-sm text-muted-foreground">No offer yet.</p> : (
              <div className="border border-border rounded-lg p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-sm">{offer.designation}</span>
                  <StatusBadge status={offer.status} />
                  <span className="text-xs text-muted-foreground">{money(offer.annualCtc)} a year · joins {fmtDate(offer.joiningDate)}</span>
                  <span className="ml-auto flex gap-1">
                    {(NEXT_OFFER[offer.status] || []).map(([s, l, v]) => (
                      <Btn key={s} variant={v} loading={busy === `o${s}`} onClick={async () => { const ok = await run(`o${s}`, () => hr.hiring.setOfferStatus(offer.id, s), `Offer ${s}`); if (ok) done(); }}>{l}</Btn>
                    ))}
                    {offer.status === 'accepted' && !offer.employeeId && <Btn variant="primary" icon="UserPlus" onClick={() => { setForm({ departmentId: offer.departmentId || '' }); setMode('convert'); }}>Make employee</Btn>}
                  </span>
                </div>
                {offer.approvedByName && <div className="text-xs text-muted-foreground">{offer.status === 'rejected' ? 'Rejected' : 'Approved'} by {offer.approvedByName}</div>}
                {offer.employeeId && <Btn variant="ghost" icon="ExternalLink" onClick={() => navigate(`/hr/people/${offer.employeeId}`)}>Open employee</Btn>}
                {offer.status === 'approved' && <p className="text-xs text-muted-foreground">Write the offer letter in Documents, send it, then mark it sent.</p>}
              </div>
            )}
          </section>

          {mode === 'schedule' && (
            <section className="border-t border-border pt-4 grid sm:grid-cols-2 gap-4">
              <Field label="Round"><Input value={form.round} onChange={(e) => setForm((prev) => ({ ...prev, round: e.target.value }))} /></Field>
              <Field label="When"><Input type="datetime-local" value={form.scheduledAt || ''} onChange={(e) => setForm((prev) => ({ ...prev, scheduledAt: e.target.value }))} /></Field>
              <Field label="Mode"><Select value={form.mode} onChange={(e) => setForm((prev) => ({ ...prev, mode: e.target.value }))} options={['video', 'phone', 'in_person']} /></Field>
              <Field label="Minutes"><Input type="number" min="10" max="480" value={form.durationMinutes} onChange={(e) => setForm((prev) => ({ ...prev, durationMinutes: e.target.value }))} /></Field>
              <Field label={form.mode === 'in_person' ? 'Venue' : 'Meeting link'} className="sm:col-span-2"><Input value={form.location || ''} onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))} /></Field>
              <div className="sm:col-span-2"><span className="text-xs font-medium text-muted-foreground">Panel</span><EmployeeMultiSelect value={form.interviewerIds} onChange={(v) => setForm((prev) => ({ ...prev, interviewerIds: v }))} /></div>
              <div className="sm:col-span-2 flex justify-end gap-2"><Btn onClick={() => setMode(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'sch'} disabled={!form.scheduledAt || !form.interviewerIds?.length} onClick={schedule}>Schedule</Btn></div>
            </section>
          )}
          {mode === 'offer' && (
            <section className="border-t border-border pt-4 grid sm:grid-cols-2 gap-4">
              <Field label="Designation"><Input value={form.designation || ''} onChange={(e) => setForm((prev) => ({ ...prev, designation: e.target.value }))} /></Field>
              <Field label="Department"><Select value={form.departmentId || ''} onChange={(e) => setForm((prev) => ({ ...prev, departmentId: e.target.value }))} placeholder="Choose" options={departments.data.map((x) => ({ value: x.id, label: x.name }))} /></Field>
              <Field label="Annual CTC (₹)"><Input type="number" min="0" value={form.annualCtc || ''} onChange={(e) => setForm((prev) => ({ ...prev, annualCtc: e.target.value }))} /></Field>
              <Field label="Joining date"><Input type="date" value={form.joiningDate || ''} onChange={(e) => setForm((prev) => ({ ...prev, joiningDate: e.target.value }))} /></Field>
              <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes || ''} onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))} /></Field>
              <div className="sm:col-span-2 flex justify-end gap-2"><Btn onClick={() => setMode(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'off'} disabled={!form.designation || !form.annualCtc || !form.joiningDate} onClick={makeOffer}>Create offer</Btn></div>
            </section>
          )}
          {mode === 'convert' && (
            <section className="border-t border-border pt-4 grid sm:grid-cols-2 gap-4">
              <p className="sm:col-span-2 text-xs text-muted-foreground">Creates their login with {app.email}, monthly salary of {money(Math.round(offer.annualCtc / 12))}, and starts onboarding. They set a password with “Forgot password”.</p>
              <Field label="Employee code"><Input value={form.employeeCode || ''} onChange={(e) => setForm((prev) => ({ ...prev, employeeCode: e.target.value }))} placeholder="EMP-042" /></Field>
              <Field label="Reporting manager"><EmployeeSelect value={form.reportingManagerId} onChange={(v) => setForm((prev) => ({ ...prev, reportingManagerId: v }))} placeholder="None" /></Field>
              <Field label="Designation"><Select value={form.designationId || ''} onChange={(e) => setForm((prev) => ({ ...prev, designationId: e.target.value }))} placeholder="Choose" options={designations.data.map((x) => ({ value: x.id, label: x.name }))} /></Field>
              <Field label="Department"><Select value={form.departmentId || ''} onChange={(e) => setForm((prev) => ({ ...prev, departmentId: e.target.value }))} placeholder="Choose" options={departments.data.map((x) => ({ value: x.id, label: x.name }))} /></Field>
              <div className="sm:col-span-2 flex justify-end gap-2"><Btn onClick={() => setMode(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'cv'} disabled={(form.employeeCode || '').length < 2} onClick={convert}>Create employee</Btn></div>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
};

// ── Page ──────────────────────────────────────────────────────────────────

const HiringPage = () => {
  const [tab, setTab] = useState('candidates');
  const jobs = useLoad(() => hr.hiring.jobs(), [], []);
  const [jobId, setJobId] = useState('');
  const [stage, setStage] = useState('');
  const [q, setQ] = useState('');
  const cands = useLoad(() => hr.hiring.candidates(jobId || undefined), [jobId], []);
  const board = useLoad(() => hr.hiring.board(), [], { upcoming: [], offers: [] });
  const [openApp, setOpenApp] = useState(null);
  const [jobForm, setJobForm] = useState(null);
  const [candForm, setCandForm] = useState(null);
  const [busy, run] = useAction();
  const rows = (cands.data || []).filter((c) => (!stage || c.status === stage) && `${c.fullName} ${c.email}`.toLowerCase().includes(q.toLowerCase()));
  const reloadAll = () => { cands.reload(); board.reload(); jobs.reload(); };

  return (
    <Page title="Hiring" subtitle="Openings, candidates, interviews with panel feedback, offers with approval, and one click to make the hire an employee."
      actions={<><Btn icon="Briefcase" onClick={() => setJobForm({ type: 'Full-time', isActive: true })}>New opening</Btn><Btn variant="primary" icon="UserPlus" disabled={!jobs.data.length} onClick={() => setCandForm({ jobId: jobId || jobs.data[0]?.id })}>Add candidate</Btn></>}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon="Briefcase" label="Open roles" value={jobs.data.filter((j) => j.isActive).length} />
        <Stat icon="Users" label="Candidates" value={cands.data.length} tone="blue" />
        <Stat icon="CalendarClock" label="Upcoming interviews" value={board.data.upcoming.length} tone="violet" />
        <Stat icon="FileSignature" label="Offers out" value={board.data.offers.filter((o) => ['pending_approval', 'approved', 'sent'].includes(o.status)).length} tone="amber" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'candidates', label: 'Candidates', icon: 'Users' },
        { key: 'interviews', label: 'Interviews', icon: 'CalendarClock', count: board.data.upcoming.length },
        { key: 'offers', label: 'Offers', icon: 'FileSignature' },
        { key: 'jobs', label: 'Openings', icon: 'Briefcase' },
      ]} />

      {tab === 'candidates' && (
        <Card bodyClassName="p-0" actions={(
          <>
            <Input placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} className="w-56" />
            <Select value={jobId} onChange={(e) => setJobId(e.target.value)} placeholder="All openings" options={jobs.data.map((j) => ({ value: j.id, label: j.title }))} className="w-48" />
            <Select value={stage} onChange={(e) => setStage(e.target.value)} placeholder="All stages" options={STAGES.map((s) => ({ value: s, label: stageLabel(s) }))} className="w-40" />
          </>
        )}>
          {cands.loading ? <Loading /> : (
            <Table rows={rows} onRowClick={(c) => setOpenApp(c.id)} empty={<Empty icon="Users" title="No candidates" hint={jobs.data.length ? 'Add candidates by hand, or they arrive from your careers page.' : 'Create an opening first.'} />} columns={[
              { key: 'fullName', label: 'Candidate', render: (c) => <Person name={c.fullName} sub={c.email} /> },
              { key: 'jobTitle', label: 'Opening' },
              { key: 'experience', label: 'Experience', render: (c) => c.experience || '—' },
              { key: 'createdAt', label: 'Applied', render: (c) => fmtDate(c.createdAt) },
              { key: 'status', label: 'Stage', render: (c) => <Badge tone={STAGE_TONE[c.status]}>{stageLabel(c.status)}</Badge> },
            ]} />
          )}
        </Card>
      )}
      {tab === 'interviews' && (
        <Card bodyClassName="p-0" title="Upcoming interviews">
          <Table rows={board.data.upcoming} onRowClick={(i) => setOpenApp(i.applicationId)} empty={<Empty icon="CalendarClock" title="Nothing scheduled" />} columns={[
            { key: 'scheduledAt', label: 'When', render: (i) => fmtDateTime(i.scheduledAt) },
            { key: 'candidate', label: 'Candidate', render: (i) => <Person name={i.candidate} sub={i.jobTitle} /> },
            { key: 'round', label: 'Round' },
            { key: 'mode', label: 'Mode', render: (i) => label(i.mode) },
          ]} />
        </Card>
      )}
      {tab === 'offers' && (
        <Card bodyClassName="p-0" title="Offers">
          <Table rows={board.data.offers} onRowClick={(o) => setOpenApp(o.applicationId)} empty={<Empty icon="FileSignature" title="No offers yet" />} columns={[
            { key: 'candidate', label: 'Candidate', render: (o) => <Person name={o.candidate} sub={o.jobTitle} /> },
            { key: 'designation', label: 'Role' },
            { key: 'annualCtc', label: 'CTC', align: 'right', render: (o) => money(o.annualCtc) },
            { key: 'joiningDate', label: 'Joining', render: (o) => fmtDate(o.joiningDate) },
            { key: 'status', label: 'Status', render: (o) => <span className="inline-flex items-center gap-1"><StatusBadge status={o.status} />{o.employeeId && <Badge tone="green"><Icon name="UserCheck" size={11} />Employee</Badge>}</span> },
          ]} />
        </Card>
      )}
      {tab === 'jobs' && (
        <Card bodyClassName="p-0">
          {jobs.loading ? <Loading /> : (
            <Table rows={jobs.data} empty={<Empty icon="Briefcase" title="No openings" action={<Btn variant="primary" icon="Plus" onClick={() => setJobForm({ type: 'Full-time', isActive: true })}>New opening</Btn>} />} columns={[
              { key: 'title', label: 'Opening', render: (j) => <Person name={j.title} sub={[j.department, j.location].filter(Boolean).join(' · ')} /> },
              { key: 'type', label: 'Type', render: (j) => j.type || '—' },
              { key: 'candidates', label: 'Candidates', align: 'right' },
              { key: 'isActive', label: 'Status', render: (j) => <Badge tone={j.isActive ? 'green' : 'gray'}>{j.isActive ? 'Open' : 'Closed'}</Badge> },
              { key: 'act', label: '', align: 'right', render: (j) => <Btn variant="ghost" icon="Pencil" aria-label="Edit" onClick={() => setJobForm(j)} /> },
            ]} />
          )}
        </Card>
      )}

      <CandidateModal applicationId={openApp} onClose={() => setOpenApp(null)} onChanged={reloadAll} />

      <Modal open={Boolean(jobForm)} onClose={() => setJobForm(null)} title={jobForm?.id ? 'Edit opening' : 'New opening'} size="lg"
        footer={<><Btn onClick={() => setJobForm(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'job'} disabled={(jobForm?.title || '').length < 2} onClick={async () => {
          const body = {}; for (const k of ['title', 'department', 'location', 'type', 'experience', 'description']) if (jobForm[k]) body[k] = jobForm[k]; body.isActive = Boolean(jobForm.isActive);
          const ok = await run('job', () => (jobForm.id ? hr.hiring.updateJob(jobForm.id, body) : hr.hiring.createJob(body)), 'Opening saved'); if (ok) { setJobForm(null); jobs.reload(); }
        }}>Save</Btn></>}>
        {jobForm && (
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <Field label="Title" className="sm:col-span-2"><Input value={jobForm.title || ''} onChange={(e) => setJobForm((prev) => ({ ...prev, title: e.target.value }))} /></Field>
            <Field label="Department"><Input value={jobForm.department || ''} onChange={(e) => setJobForm((prev) => ({ ...prev, department: e.target.value }))} /></Field>
            <Field label="Location"><Input value={jobForm.location || ''} onChange={(e) => setJobForm((prev) => ({ ...prev, location: e.target.value }))} /></Field>
            <Field label="Type"><Select value={jobForm.type || 'Full-time'} onChange={(e) => setJobForm((prev) => ({ ...prev, type: e.target.value }))} options={['Full-time', 'Part-time', 'Contract', 'Internship'].map((v) => ({ value: v, label: v }))} /></Field>
            <Field label="Experience"><Input value={jobForm.experience || ''} onChange={(e) => setJobForm((prev) => ({ ...prev, experience: e.target.value }))} placeholder="2–4 years" /></Field>
            <Field label="Description" className="sm:col-span-2"><Textarea rows={5} value={jobForm.description || ''} onChange={(e) => setJobForm((prev) => ({ ...prev, description: e.target.value }))} /></Field>
            <Toggle checked={jobForm.isActive} onChange={(v) => setJobForm((prev) => ({ ...prev, isActive: v }))} label="Accepting candidates" />
          </div>
        )}
      </Modal>
      <Modal open={Boolean(candForm)} onClose={() => setCandForm(null)} title="Add candidate"
        footer={<><Btn onClick={() => setCandForm(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'cand'} disabled={!candForm?.jobId || (candForm?.fullName || '').length < 2 || !candForm?.email} onClick={async () => {
          const body = { jobId: candForm.jobId, fullName: candForm.fullName, email: candForm.email }; for (const k of ['phone', 'experience', 'location']) if (candForm[k]) body[k] = candForm[k];
          const r = await run('cand', () => hr.hiring.addCandidate(body), 'Candidate added'); if (r) { setCandForm(null); cands.reload(); jobs.reload(); setOpenApp(r.id); }
        }}>Add</Btn></>}>
        {candForm && (
          <div className="p-5 grid sm:grid-cols-2 gap-4">
            <Field label="Opening" className="sm:col-span-2"><Select value={candForm.jobId || ''} onChange={(e) => setCandForm((prev) => ({ ...prev, jobId: e.target.value }))} options={jobs.data.map((j) => ({ value: j.id, label: j.title }))} /></Field>
            <Field label="Full name"><Input value={candForm.fullName || ''} onChange={(e) => setCandForm((prev) => ({ ...prev, fullName: e.target.value }))} /></Field>
            <Field label="Email"><Input type="email" value={candForm.email || ''} onChange={(e) => setCandForm((prev) => ({ ...prev, email: e.target.value }))} /></Field>
            <Field label="Phone"><Input value={candForm.phone || ''} onChange={(e) => setCandForm((prev) => ({ ...prev, phone: e.target.value }))} /></Field>
            <Field label="Experience"><Input value={candForm.experience || ''} onChange={(e) => setCandForm((prev) => ({ ...prev, experience: e.target.value }))} /></Field>
            <Field label="Location" className="sm:col-span-2"><Input value={candForm.location || ''} onChange={(e) => setCandForm((prev) => ({ ...prev, location: e.target.value }))} /></Field>
          </div>
        )}
      </Modal>
    </Page>
  );
};

export { REC };
export default HiringPage;
