import React, { useEffect, useRef, useState } from 'react';
import hr from '../../../services/hr.service';
import { Btn, Card, Field, Input, Loading, Select, Toggle, money, useAction, useLoad } from '../ui';

const DEFAULTS = { monthlyGross: 0, basicPercent: 50, hraPercent: 40, conveyance: 0, pfEnabled: true, pfCapped: true, esiEnabled: true, ptEnabled: true, ptState: '', tdsEnabled: true, taxRegime: 'new' };

const Line = ({ k, v, strong, muted }) => (
  <div className={`flex justify-between gap-3 py-1 text-sm ${strong ? 'font-semibold text-foreground border-t border-border mt-1 pt-2' : muted ? 'text-muted-foreground' : ''}`}>
    <span>{k}</span><span className="tabular-nums">{money(v)}</span>
  </div>
);

/** Salary structure with a live payslip preview (HR only). */
const SalaryStructureForm = ({ employeeId, onSaved }) => {
  const { data, loading, reload } = useLoad(() => hr.payroll.structure(employeeId), [employeeId], null);
  const states = useLoad(() => hr.payroll.ptStates(), [], []);
  const [form, setForm] = useState(DEFAULTS);
  const [preview, setPreview] = useState(null);
  const [note, setNote] = useState('');
  const [busy, run] = useAction();
  const timer = useRef(null);

  useEffect(() => {
    if (!data) return;
    const s = data.structure || {};
    setForm({ ...DEFAULTS, ...Object.fromEntries(Object.entries(s).filter(([k]) => k in DEFAULTS && s[k] !== null)), monthlyGross: s.monthlyGross ?? data.preview?.earnings?.gross ?? 0 });
    setPreview(data.preview);
  }, [data]);

  const body = () => ({
    ...form,
    monthlyGross: Number(form.monthlyGross) || 0,
    basicPercent: Number(form.basicPercent) || 50,
    hraPercent: Number(form.hraPercent) || 0,
    conveyance: Number(form.conveyance) || 0,
    ptState: form.ptState || undefined,
  });

  // Recalculate the preview shortly after each change
  useEffect(() => {
    if (!data) return undefined;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      hr.payroll.preview(employeeId, body()).then(setPreview).catch(() => {});
    }, 350);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  if (loading) return <Loading />;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const save = async () => {
    const ok = await run('save', () => hr.payroll.saveStructure(employeeId, { ...body(), note: note || undefined }), 'Salary structure saved');
    if (ok) { setNote(''); reload(); onSaved?.(); }
  };
  const p = preview;

  return (
    <div className="grid lg:grid-cols-[1fr_340px] gap-4 items-start">
      <Card title="Structure" subtitle={data?.structure ? `In effect from ${data.structure.effectiveFrom || '—'}` : 'Not set up yet: payroll runs without statutory deductions for this person.'}>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Monthly gross (₹)" hint="Also becomes the salary payroll uses."><Input type="number" min="0" value={form.monthlyGross} onChange={set('monthlyGross')} /></Field>
          <Field label="Basic (% of gross)"><Input type="number" min="10" max="100" value={form.basicPercent} onChange={set('basicPercent')} /></Field>
          <Field label="HRA (% of basic)" hint="50% metro, 40% non-metro is typical"><Input type="number" min="0" max="100" value={form.hraPercent} onChange={set('hraPercent')} /></Field>
          <Field label="Conveyance / fixed allowance (₹/month)"><Input type="number" min="0" value={form.conveyance} onChange={set('conveyance')} /></Field>
          <Field label="Professional tax state"><Select value={form.ptState || ''} onChange={set('ptState')} placeholder="Company default" options={states.data.map((s) => ({ value: s.value, label: s.label }))} /></Field>
          <Field label="Tax regime" hint="An employee's own declaration overrides this."><Select value={form.taxRegime} onChange={set('taxRegime')} options={[{ value: 'new', label: 'New regime' }, { value: 'old', label: 'Old regime' }]} /></Field>
        </div>
        <div className="mt-4 grid sm:grid-cols-2 gap-3">
          <Toggle checked={form.pfEnabled} onChange={set('pfEnabled')} label="Provident Fund (PF)" hint="12% employee + 12% employer" />
          <Toggle checked={form.pfCapped} onChange={set('pfCapped')} label="Cap PF at ₹15,000 basic" hint="Statutory wage ceiling" />
          <Toggle checked={form.esiEnabled} onChange={set('esiEnabled')} label="ESI" hint="Applies only when gross ≤ ₹21,000" />
          <Toggle checked={form.ptEnabled} onChange={set('ptEnabled')} label="Professional tax" />
          <Toggle checked={form.tdsEnabled} onChange={set('tdsEnabled')} label="Income tax (TDS)" hint="Projected yearly tax spread over the year" />
        </div>
        <div className="mt-4 flex flex-col sm:flex-row gap-2 sm:items-end">
          <Field label="Note for history (optional)" className="flex-1"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Annual revision 2026" /></Field>
          <Btn variant="primary" icon="Save" loading={busy === 'save'} onClick={save}>Save structure</Btn>
        </div>
      </Card>
      <Card title="Monthly payslip preview" subtitle="Full month, before leave deductions">
        {!p ? <Loading /> : (
          <div>
            <Line k="Basic" v={p.earnings.basic} />
            <Line k="HRA" v={p.earnings.hra} />
            {p.earnings.conveyance > 0 && <Line k="Conveyance" v={p.earnings.conveyance} />}
            <Line k="Special allowance" v={p.earnings.special} />
            <Line k="Gross" v={p.earnings.gross} strong />
            <div className="mt-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Deductions</div>
            <Line k="PF" v={p.deductions.pf} muted />
            <Line k="ESI" v={p.deductions.esi} muted />
            <Line k="Professional tax" v={p.deductions.professionalTax} muted />
            <Line k="TDS (estimate)" v={p.deductions.tds} muted />
            <Line k="Take-home" v={p.netMonthly} strong />
            <div className="mt-3 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground space-y-0.5">
              <div className="flex justify-between"><span>Employer PF + ESI</span><span>{money(p.employer.pf + p.employer.esi)}/mo</span></div>
              <div className="flex justify-between font-medium text-foreground"><span>Cost to company</span><span>{money(p.annualCtc)}/yr</span></div>
              {p.tax && <div className="flex justify-between"><span>Projected tax ({p.tax.regime})</span><span>{money(p.tax.annualTax)}/yr</span></div>}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">Estimates. Check state PT slabs and final tax with your accountant.</p>
          </div>
        )}
      </Card>
    </div>
  );
};

export default SalaryStructureForm;
