import React, { useEffect, useState } from 'react';
import hr from '../../../services/hr.service';
import { Btn, Card, Field, Icon, Input, Loading, Select, Textarea, useAction, useLoad } from '../ui';

const EMPTY = {
  gender: '', bloodGroup: '', maritalStatus: '', personalEmail: '', personalPhone: '', fatherName: '', permanentAddress: '',
  pan: '', aadhaar: '', uan: '', esicNumber: '', passportNumber: '',
  bankName: '', bankAccountHolder: '', bankAccountNumber: '', bankIfsc: '',
  education: [], experience: [],
};

const Section = ({ title, icon, children }) => (
  <Card title={<span className="inline-flex items-center gap-2"><Icon name={icon} size={15} className="text-muted-foreground" />{title}</span>}>
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{children}</div>
  </Card>
);

/** Personal, ID, bank, education and experience details: for HR or the employee themself. */
const DetailsForm = ({ employeeId = 'me', onSaved }) => {
  const { data, loading, reload } = useLoad(() => hr.people.details(employeeId), [employeeId], null);
  const [form, setForm] = useState(EMPTY);
  const [busy, run] = useAction();
  useEffect(() => {
    if (data) {
      const next = { ...EMPTY };
      for (const k of Object.keys(EMPTY)) if (data[k] !== undefined && data[k] !== null) next[k] = data[k];
      setForm(next);
    }
  }, [data]);
  if (loading) return <Loading />;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const upper = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value.toUpperCase().replace(/\s/g, '') }));
  const digits = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value.replace(/\D/g, '') }));
  const listSet = (list, i, k, v) => setForm((f) => ({ ...f, [list]: f[list].map((row, j) => (j === i ? { ...row, [k]: v } : row)) }));

  const save = async () => {
    const body = {};
    for (const [k, v] of Object.entries(form)) {
      if (Array.isArray(v)) body[k] = v.filter((r) => Object.values(r).some((x) => String(x || '').trim()));
      else body[k] = typeof v === 'string' ? v.trim() : v;
    }
    body.education = body.education.filter((r) => r.degree);
    body.experience = body.experience.filter((r) => r.company);
    if (!body.personalEmail) delete body.personalEmail;
    const ok = await run('save', () => hr.people.saveDetails(employeeId, body), 'Details saved');
    if (ok) { reload(); onSaved?.(); }
  };

  return (
    <div className="space-y-4">
      <Section title="Personal" icon="User">
        <Field label="Gender"><Select value={form.gender} onChange={set('gender')} placeholder="—" options={['female', 'male', 'non-binary', 'prefer not to say']} /></Field>
        <Field label="Blood group"><Select value={form.bloodGroup} onChange={set('bloodGroup')} placeholder="—" options={['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((v) => ({ value: v, label: v }))} /></Field>
        <Field label="Marital status"><Select value={form.maritalStatus} onChange={set('maritalStatus')} placeholder="—" options={['single', 'married', 'divorced', 'widowed']} /></Field>
        <Field label="Personal email"><Input type="email" value={form.personalEmail} onChange={set('personalEmail')} /></Field>
        <Field label="Personal phone"><Input value={form.personalPhone} onChange={set('personalPhone')} /></Field>
        <Field label="Father's / guardian's name"><Input value={form.fatherName} onChange={set('fatherName')} /></Field>
        <Field label="Permanent address" className="sm:col-span-2 lg:col-span-3"><Textarea value={form.permanentAddress} onChange={set('permanentAddress')} /></Field>
      </Section>

      <Section title="Government IDs" icon="IdCard">
        <Field label="PAN" hint="ABCDE1234F"><Input value={form.pan} onChange={upper('pan')} maxLength={10} /></Field>
        <Field label="Aadhaar" hint="12 digits"><Input value={form.aadhaar} onChange={digits('aadhaar')} maxLength={12} inputMode="numeric" /></Field>
        <Field label="UAN (PF)" hint="12 digits"><Input value={form.uan} onChange={digits('uan')} maxLength={12} inputMode="numeric" /></Field>
        <Field label="ESIC number"><Input value={form.esicNumber} onChange={set('esicNumber')} /></Field>
        <Field label="Passport number"><Input value={form.passportNumber} onChange={upper('passportNumber')} /></Field>
      </Section>

      <Section title="Salary bank account" icon="Landmark">
        <Field label="Bank name"><Input value={form.bankName} onChange={set('bankName')} /></Field>
        <Field label="Account holder"><Input value={form.bankAccountHolder} onChange={set('bankAccountHolder')} /></Field>
        <Field label="Account number"><Input value={form.bankAccountNumber} onChange={digits('bankAccountNumber')} inputMode="numeric" /></Field>
        <Field label="IFSC" hint="HDFC0001234"><Input value={form.bankIfsc} onChange={upper('bankIfsc')} maxLength={11} /></Field>
      </Section>

      <Card title="Education" actions={<Btn icon="Plus" onClick={() => setForm((f) => ({ ...f, education: [...f.education, { degree: '', institution: '', year: '', score: '' }] }))}>Add</Btn>}>
        {!form.education.length && <p className="text-sm text-muted-foreground">No education added.</p>}
        <div className="space-y-2">
          {form.education.map((r, i) => (
            <div key={i} className="grid sm:grid-cols-[2fr_2fr_1fr_1fr_auto] gap-2">
              <Input placeholder="Degree" value={r.degree} onChange={(e) => listSet('education', i, 'degree', e.target.value)} />
              <Input placeholder="Institution" value={r.institution || ''} onChange={(e) => listSet('education', i, 'institution', e.target.value)} />
              <Input placeholder="Year" value={r.year || ''} onChange={(e) => listSet('education', i, 'year', e.target.value)} />
              <Input placeholder="Score" value={r.score || ''} onChange={(e) => listSet('education', i, 'score', e.target.value)} />
              <Btn variant="ghost" icon="Trash2" aria-label="Remove" onClick={() => setForm((f) => ({ ...f, education: f.education.filter((_, j) => j !== i) }))} />
            </div>
          ))}
        </div>
      </Card>

      <Card title="Previous employment" actions={<Btn icon="Plus" onClick={() => setForm((f) => ({ ...f, experience: [...f.experience, { company: '', role: '', from: '', to: '' }] }))}>Add</Btn>}>
        {!form.experience.length && <p className="text-sm text-muted-foreground">No previous employment added.</p>}
        <div className="space-y-2">
          {form.experience.map((r, i) => (
            <div key={i} className="grid sm:grid-cols-[2fr_2fr_1fr_1fr_auto] gap-2">
              <Input placeholder="Company" value={r.company} onChange={(e) => listSet('experience', i, 'company', e.target.value)} />
              <Input placeholder="Role" value={r.role || ''} onChange={(e) => listSet('experience', i, 'role', e.target.value)} />
              <Input placeholder="From (YYYY-MM)" value={r.from || ''} onChange={(e) => listSet('experience', i, 'from', e.target.value)} />
              <Input placeholder="To (YYYY-MM)" value={r.to || ''} onChange={(e) => listSet('experience', i, 'to', e.target.value)} />
              <Btn variant="ghost" icon="Trash2" aria-label="Remove" onClick={() => setForm((f) => ({ ...f, experience: f.experience.filter((_, j) => j !== i) }))} />
            </div>
          ))}
        </div>
      </Card>

      <div className="flex justify-end"><Btn variant="primary" icon="Save" loading={busy === 'save'} onClick={save}>Save details</Btn></div>
    </div>
  );
};

export default DetailsForm;
