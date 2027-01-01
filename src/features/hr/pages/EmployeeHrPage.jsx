import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { API_ENDPOINTS } from '../../../api/endpoints';
import hr from '../../../services/hr.service';
import DetailsForm from '../components/DetailsForm';
import SalaryStructureForm from '../components/SalaryStructureForm';
import { HistoryList } from '../components/HistoryList';
import {
  Badge, Btn, Card, EmployeeSelect, Empty, Field, Icon, Input, Loading, Modal, Page, Select, StatusBadge, Table, Tabs, Textarea,
  fmtDate, resetPeopleCache, todayIso, useAction, useList, useLoad, usePeople,
} from '../ui';

const EVENT_TYPES = [
  { value: 'salary_revision', label: 'Salary revision' },
  { value: 'promotion', label: 'Promotion' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'confirmation', label: 'Confirm employment' },
  { value: 'probation_extension', label: 'Extend probation' },
];

const CareerEventModal = ({ open, onClose, employeeId, defaultType, onSaved }) => {
  const designations = useList(API_ENDPOINTS.DESIGNATIONS.BASE);
  const departments = useList(API_ENDPOINTS.DEPARTMENTS.BASE);
  const [form, setForm] = useState({});
  const [busy, run] = useAction();
  useEffect(() => { if (open) setForm({ type: defaultType || 'salary_revision', effectiveDate: todayIso() }); }, [open, defaultType]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async () => {
    const body = { type: form.type, effectiveDate: form.effectiveDate, note: form.note || undefined };
    if (form.newSalary) body.newSalary = Number(form.newSalary);
    if (form.designationId) body.designationId = form.designationId;
    if (form.departmentId) body.departmentId = form.departmentId;
    if (form.branch) body.branch = form.branch;
    if (form.probationEndDate) body.probationEndDate = form.probationEndDate;
    // With "CEO/Founder must approve" on, a salary or designation change comes
    // back as a request waiting for approval, not a saved change.
    let pending = false;
    const ok = await run('save', async () => {
      const res = await hr.people.addEvent(employeeId, body);
      pending = Boolean((res?.data ?? res)?.pendingApproval);
      return res;
    }, null);
    if (ok) toast.success(pending ? 'Sent to the CEO/Founder for approval' : 'Saved to history');
    if (ok) { onSaved(); onClose(); }
  };
  const t = form.type;
  return (
    <Modal open={open} onClose={onClose} title="Record a change" size="lg"
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" loading={busy === 'save'} onClick={save}>Save</Btn></>}>
      <div className="p-5 grid sm:grid-cols-2 gap-4">
        <Field label="What changed"><Select value={t} onChange={set('type')} options={EVENT_TYPES} /></Field>
        <Field label="Effective from"><Input type="date" value={form.effectiveDate || ''} onChange={set('effectiveDate')} /></Field>
        {(t === 'salary_revision' || t === 'promotion') && (
          <Field label={t === 'promotion' ? 'New monthly salary (optional)' : 'New monthly salary (₹)'}><Input type="number" min="0" value={form.newSalary || ''} onChange={set('newSalary')} /></Field>
        )}
        {t === 'promotion' && (
          <Field label="New designation"><Select value={form.designationId || ''} onChange={set('designationId')} placeholder="Choose" options={designations.data.map((d) => ({ value: d.id, label: d.name }))} /></Field>
        )}
        {t === 'transfer' && (
          <>
            <Field label="New department"><Select value={form.departmentId || ''} onChange={set('departmentId')} placeholder="No change" options={departments.data.map((d) => ({ value: d.id, label: d.name }))} /></Field>
            <Field label="New branch / location"><Input value={form.branch || ''} onChange={set('branch')} placeholder="No change" /></Field>
          </>
        )}
        {t === 'probation_extension' && (
          <Field label="New probation end date"><Input type="date" value={form.probationEndDate || ''} onChange={set('probationEndDate')} /></Field>
        )}
        <Field label="Note" className="sm:col-span-2"><Textarea value={form.note || ''} onChange={set('note')} placeholder="Shown in the employee's history" /></Field>
      </div>
    </Modal>
  );
};

const EmploymentCard = ({ employeeId, onEvent }) => {
  const emp = useLoad(() => hr.people.employment(employeeId), [employeeId], null);
  const people = usePeople();
  const [form, setForm] = useState(null);
  const [busy, run] = useAction();
  useEffect(() => { if (emp.data) setForm({ reportingManagerId: emp.data.reportingManagerId || '', probationEndDate: emp.data.probationEndDate || '' }); }, [emp.data]);
  if (emp.loading || !form) return <Loading />;
  const save = async () => {
    const ok = await run('save', () => hr.people.saveEmployment(employeeId, {
      reportingManagerId: form.reportingManagerId || null,
      probationEndDate: form.probationEndDate || null,
    }), 'Employment updated');
    if (ok) { resetPeopleCache(); emp.reload(); }
  };
  const d = emp.data;
  const manager = people.find((p) => p.id === d.reportingManagerId);
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card title="Reporting line & probation">
        <div className="space-y-4">
          <Field label="Reports to" hint="Their manager gives first approval on leave, corrections, comp-off, overtime and claims.">
            <EmployeeSelect value={form.reportingManagerId} onChange={(v) => setForm((prev) => ({ ...prev, reportingManagerId: v || '' }))} placeholder="No manager" exclude={[employeeId]} />
          </Field>
          <Field label="Probation ends"><Input type="date" value={form.probationEndDate} onChange={(e) => setForm((prev) => ({ ...prev, probationEndDate: e.target.value }))} /></Field>
          <div className="flex justify-end"><Btn variant="primary" loading={busy === 'save'} onClick={save}>Save</Btn></div>
        </div>
      </Card>
      <Card title="Status">
        <dl className="grid grid-cols-2 gap-y-3 text-sm">
          <dt className="text-muted-foreground">Manager</dt><dd>{manager?.name || d.manager || '—'}</dd>
          <dt className="text-muted-foreground">Employment</dt><dd><StatusBadge status={d.confirmationStatus || 'probation'} /></dd>
          <dt className="text-muted-foreground">Probation ends</dt><dd>{fmtDate(d.probationEndDate)}</dd>
          <dt className="text-muted-foreground">Confirmed on</dt><dd>{fmtDate(d.confirmationDate)}</dd>
        </dl>
        {d.confirmationStatus !== 'confirmed' && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Btn variant="primary" icon="BadgeCheck" onClick={() => onEvent('confirmation')}>Confirm employment</Btn>
            <Btn icon="CalendarClock" onClick={() => onEvent('probation_extension')}>Extend probation</Btn>
          </div>
        )}
      </Card>
    </div>
  );
};

const EmployeeHrPage = () => {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'employment';
  const setTab = (t) => setParams({ tab: t }, { replace: true });
  const people = usePeople();
  const person = people.find((p) => p.id === id);
  const [eventType, setEventType] = useState(null);
  const history = useLoad(() => (tab === 'history' ? hr.people.history(id) : Promise.resolve([])), [id, tab], []);
  const balances = useLoad(() => (tab === 'leave' ? hr.leave.balances(id) : Promise.resolve([])), [id, tab], []);
  const assets = useLoad(() => (tab === 'assets' ? hr.people.assets(id) : Promise.resolve([])), [id, tab], []);
  const [version, setVersion] = useState(0);

  return (
    <Page
      title={person ? person.name : 'Employee HR record'}
      subtitle={person ? [person.employeeCode, person.designation, person.department].filter(Boolean).join(' · ') : 'Employment, personal details, salary and history'}
      actions={(
        <>
          <Link to="/employee-management" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"><Icon name="ArrowLeft" size={15} />Directory</Link>
          <Btn variant="primary" icon="Plus" onClick={() => setEventType('salary_revision')}>Record change</Btn>
        </>
      )}
    >
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'employment', label: 'Employment', icon: 'Briefcase' },
        { key: 'details', label: 'Personal & bank', icon: 'IdCard' },
        { key: 'salary', label: 'Salary structure', icon: 'Banknote' },
        { key: 'history', label: 'Career history', icon: 'History' },
        { key: 'leave', label: 'Leave balance', icon: 'CalendarDays' },
        { key: 'assets', label: 'Assets', icon: 'Laptop' },
      ]} />

      {tab === 'employment' && <EmploymentCard key={version} employeeId={id} onEvent={setEventType} />}
      {tab === 'details' && <DetailsForm employeeId={id} />}
      {tab === 'salary' && <SalaryStructureForm employeeId={id} />}
      {tab === 'history' && (
        <Card bodyClassName="p-4">{history.loading ? <Loading /> : <HistoryList rows={history.data} />}</Card>
      )}
      {tab === 'leave' && (
        <Card bodyClassName="p-0" title={`Leave balances ${new Date().getFullYear()}`} actions={<Link to="/hr/leave-policy?tab=balances" className="text-xs text-primary hover:underline">Adjust in Leave policy</Link>}>
          {balances.loading ? <Loading /> : (
            <Table rows={balances.data} rowKey="leaveTypeId" columns={[
              { key: 'name', label: 'Type', render: (b) => <span className="inline-flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ background: b.color }} />{b.name}</span> },
              { key: 'accrued', label: 'Given', align: 'right' },
              { key: 'carriedForward', label: 'Carried', align: 'right' },
              { key: 'adjusted', label: 'Adjusted', align: 'right' },
              { key: 'used', label: 'Used', align: 'right' },
              { key: 'pending', label: 'Pending', align: 'right' },
              { key: 'available', label: 'Available', align: 'right', render: (b) => <b>{b.available}</b> },
            ]} />
          )}
        </Card>
      )}
      {tab === 'assets' && (
        <Card bodyClassName="p-0" title="Assets with this person" actions={<Link to="/hr/assets" className="text-xs text-primary hover:underline">Manage assets</Link>}>
          {assets.loading ? <Loading /> : (
            <Table rows={assets.data} empty={<Empty icon="Laptop" title="No assets issued" />} columns={[
              { key: 'name', label: 'Asset', render: (a) => <span className="font-medium">{a.name}</span> },
              { key: 'assetTag', label: 'Tag' },
              { key: 'serialNumber', label: 'Serial' },
              { key: 'assignedAt', label: 'Issued', render: (a) => fmtDate(a.assignedAt) },
              { key: 'condition', label: 'Condition', render: (a) => <Badge>{a.condition}</Badge> },
            ]} />
          )}
        </Card>
      )}

      <CareerEventModal
        open={Boolean(eventType)}
        defaultType={eventType}
        employeeId={id}
        onClose={() => setEventType(null)}
        onSaved={() => { history.reload(); setVersion((v) => v + 1); }}
      />
    </Page>
  );
};

export default EmployeeHrPage;
