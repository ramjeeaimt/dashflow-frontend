import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import hr from '../../../services/hr.service';
import DetailsForm from '../components/DetailsForm';
import { HistoryList } from '../components/HistoryList';
import { Checklist } from '../components/Checklist';
import {
  Badge, Btn, Card, Empty, Field, Input, Loading, Page, Select, Stat, StatusBadge, Table, Tabs, Toggle,
  currentFy, fmtDate, fyOptions, label, money, useAction, useLoad,
} from '../ui';
import { ReceiptUpload } from '../components/ReceiptUpload';

const SECTIONS = [
  { value: '80C', label: '80C: PF, PPF, ELSS, LIC, tuition, home-loan principal (max ₹1.5L)' },
  { value: '80D', label: '80D: health insurance' },
  { value: '80CCD1B', label: '80CCD(1B): NPS (max ₹50k)' },
  { value: '24B', label: '24(b): home-loan interest (max ₹2L)' },
  { value: '80E', label: '80E: education-loan interest' },
  { value: '80G', label: '80G: donations' },
  { value: 'OTHER', label: 'Other' },
];
const MONTHS3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ── Pay & tax ─────────────────────────────────────────────────────────────

const PayTab = () => {
  const s = useLoad(() => hr.payroll.structure('me'), [], null);
  const p = s.data?.preview;
  if (s.loading) return <Loading />;
  if (!p) return <Card><Empty icon="Wallet" title="No salary details yet" /></Card>;
  const e = p.earnings;
  const d = p.deductions;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon="Wallet" label="Monthly gross" value={money(e.gross)} />
        <Stat icon="Banknote" label="Take-home (estimate)" value={money(p.netMonthly)} tone="green" />
        <Stat icon="Landmark" label="Yearly CTC" value={money(p.annualCtc)} tone="violet" />
        <Stat icon="Receipt" label="Tax this year (estimate)" value={p.tax ? money(p.tax.annualTax) : '—'} hint={p.tax ? `${label(p.tax.regime)} regime` : undefined} tone="amber" />
      </div>
      <div className="grid md:grid-cols-2 gap-4">
        <Card title="Earnings per month">
          <dl className="text-sm divide-y divide-border">
            {[['Basic', e.basic], ['HRA', e.hra], ['Conveyance', e.conveyance], ['Special allowance', e.special]].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1.5"><dt className="text-muted-foreground">{k}</dt><dd className="tabular-nums">{money(v)}</dd></div>
            ))}
            <div className="flex justify-between py-1.5 font-semibold"><dt>Gross</dt><dd className="tabular-nums">{money(e.gross)}</dd></div>
          </dl>
        </Card>
        <Card title="Deductions per month">
          <dl className="text-sm divide-y divide-border">
            {[['Provident fund', d.pf], ['ESI', d.esi], ['Professional tax', d.professionalTax], ['Income tax (TDS)', d.tds]].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1.5"><dt className="text-muted-foreground">{k}</dt><dd className="tabular-nums">{money(v)}</dd></div>
            ))}
            <div className="flex justify-between py-1.5 font-semibold"><dt>Total</dt><dd className="tabular-nums">{money(d.total)}</dd></div>
          </dl>
          <p className="text-xs text-muted-foreground mt-2">Your employer also puts {money(p.employer.pf)} into your PF{p.employer.esi ? ` and ${money(p.employer.esi)} into ESI` : ''} each month.</p>
        </Card>
      </div>
      <p className="text-xs text-muted-foreground">Estimates for a full month. Your payslip shows the actual amounts after leave, overtime and other adjustments.</p>
    </div>
  );
};

const DeclarationTab = () => {
  const [fy, setFy] = useState(currentFy());
  const decl = useLoad(() => hr.payroll.myDeclaration(fy), [fy], null);
  const stmt = useLoad(() => hr.payroll.taxStatement('me', fy), [fy], null);
  const [form, setForm] = useState(null);
  const [busy, run] = useAction();
  useEffect(() => { if (decl.data) setForm({ ...decl.data, items: decl.data.items || [] }); }, [decl.data]);
  const locked = form?.status === 'verified';
  const setItem = (i, patch) => setForm((f) => ({ ...f, items: f.items.map((x, k) => (k === i ? { ...x, ...patch } : x)) }));
  const save = async (submit) => {
    const body = {
      financialYear: fy, regime: form.regime, rentPaidMonthly: Number(form.rentPaidMonthly) || 0, metroCity: Boolean(form.metroCity), submit,
      items: form.items.filter((i) => i.label && Number(i.amount) > 0).map((i) => ({ section: i.section, label: i.label, amount: Number(i.amount), proofUrl: i.proofUrl || undefined })),
    };
    const ok = await run(submit ? 'sub' : 'save', () => hr.payroll.saveDeclaration(body), submit ? 'Sent to HR for verification' : 'Draft saved');
    if (ok) { decl.reload(); stmt.reload(); }
  };
  const st = stmt.data;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Select value={fy} onChange={(e) => setFy(e.target.value)} options={fyOptions().map((f) => ({ value: f, label: `FY ${f}` }))} className="w-32" aria-label="Financial year" />
        {form && <StatusBadge status={form.status} />}
      </div>
      {!form ? <Loading /> : (
        <Card title="Investment declaration" subtitle="Tell HR what you will invest or pay this year so less tax is deducted each month. Deductions only count under the old regime.">
          <div className="space-y-4">
            <div className="grid sm:grid-cols-3 gap-4">
              <Field label="Tax regime" hint="New regime has lower rates but almost no deductions."><Select value={form.regime} disabled={locked} onChange={(e) => setForm((prev) => ({ ...prev, regime: e.target.value }))} options={[{ value: 'new', label: 'New regime' }, { value: 'old', label: 'Old regime' }]} /></Field>
              <Field label="Rent paid per month (₹)" hint="For HRA exemption (old regime)"><Input type="number" min="0" disabled={locked} value={form.rentPaidMonthly || ''} onChange={(e) => setForm((prev) => ({ ...prev, rentPaidMonthly: e.target.value }))} /></Field>
              <div className="pt-5"><Toggle checked={form.metroCity} onChange={(v) => !locked && setForm((prev) => ({ ...prev, metroCity: v }))} label="I live in a metro" hint="Delhi, Mumbai, Kolkata or Chennai" /></div>
            </div>
            <div className="space-y-2">
              {form.items.map((it, i) => (
                <div key={i} className="grid sm:grid-cols-[1.3fr_1.5fr_0.8fr_auto_auto] gap-2 items-end">
                  <Field label={i === 0 ? 'Section' : ''}><Select value={it.section} disabled={locked} onChange={(e) => setItem(i, { section: e.target.value })} options={SECTIONS} aria-label="Section" /></Field>
                  <Field label={i === 0 ? 'What' : ''}><Input value={it.label} disabled={locked} onChange={(e) => setItem(i, { label: e.target.value })} placeholder="e.g. PPF" aria-label="What" /></Field>
                  <Field label={i === 0 ? 'Amount (₹)' : ''}><Input type="number" min="0" disabled={locked} value={it.amount} onChange={(e) => setItem(i, { amount: e.target.value })} aria-label="Amount" /></Field>
                  <ReceiptUpload value={it.proofUrl} onChange={(url) => setItem(i, { proofUrl: url })} disabled={locked} label="Proof" />
                  {!locked && <Btn variant="ghost" icon="Trash2" aria-label="Remove item" onClick={() => setForm((prev) => ({ ...prev, items: form.items.filter((_, k) => k !== i) }))} />}
                  {locked && it.verifiedAmount != null && <Badge tone="green">Accepted {money(it.verifiedAmount)}</Badge>}
                </div>
              ))}
              {!locked && form.items.length < 40 && <Btn icon="Plus" onClick={() => setForm((prev) => ({ ...prev, items: [...form.items, { section: '80C', label: '', amount: '' }] }))}>Add investment</Btn>}
            </div>
            {!locked ? (
              <div className="flex justify-end gap-2">
                <Btn loading={busy === 'save'} onClick={() => save(false)}>Save draft</Btn>
                <Btn variant="primary" loading={busy === 'sub'} onClick={() => save(true)}>Submit to HR</Btn>
              </div>
            ) : <p className="text-xs text-muted-foreground">Verified by {form.verifiedByName} on {fmtDate(form.verifiedAt)}. Ask HR if something needs to change.</p>}
          </div>
        </Card>
      )}

      <Card bodyClassName="p-0" title={`Salary and tax statement: FY ${fy}`} subtitle={st?.note}>
        {stmt.loading ? <Loading /> : !st?.lines?.length ? <Empty icon="FileText" title="No payslips in this year yet" /> : (
          <>
            <Table rows={st.lines.map((l) => ({ ...l, id: `${l.year}-${l.month}` }))} columns={[
              { key: 'm', label: 'Month', render: (l) => `${MONTHS3[l.month - 1]} ${l.year}` },
              { key: 'gross', label: 'Gross', align: 'right', render: (l) => money(l.gross) },
              { key: 'pf', label: 'PF', align: 'right', render: (l) => money(l.pf) },
              { key: 'esi', label: 'ESI', align: 'right', render: (l) => money(l.esi) },
              { key: 'professionalTax', label: 'PT', align: 'right', render: (l) => money(l.professionalTax) },
              { key: 'tds', label: 'TDS', align: 'right', render: (l) => money(l.tds) },
              { key: 'net', label: 'Net', align: 'right', render: (l) => money(l.net) },
            ]} />
            <div className="px-4 py-3 border-t border-border flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <span>Gross <b>{money(st.totals.gross)}</b></span>
              <span>PF <b>{money(st.totals.pf)}</b></span>
              <span>TDS <b>{money(st.totals.tds)}</b></span>
              <span>Net <b>{money(st.totals.net)}</b></span>
              <Btn variant="ghost" icon="Printer" className="ml-auto" onClick={() => window.print()}>Print</Btn>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

// ── Shift ─────────────────────────────────────────────────────────────────

const ShiftTab = () => {
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const r = useLoad(() => hr.attendance.myRoster(iso(days[0]), iso(days[13])), [], null);
  if (r.loading) return <Loading />;
  const data = r.data || { shifts: [], entries: [] };
  const reg = data.regularShift;
  return (
    <Card title="My shift" subtitle={reg ? `Usually ${reg.name}, ${reg.startTime}–${reg.endTime} (grace ${reg.graceMinutes} min)` : 'You follow the company office hours.'}>
      <ul className="grid grid-cols-2 sm:grid-cols-7 gap-2">
        {days.map((d) => {
          const e = data.entries.find((x) => x.date === iso(d));
          const s = e ? data.shifts.find((x) => x.id === e.shiftId) : reg;
          const off = e && !e.shiftId;
          return (
            <li key={iso(d)} className={`rounded-lg border p-2 text-xs ${e ? 'border-primary/40 bg-primary/5' : 'border-border'}`}>
              <div className="font-medium">{d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
              <div className="text-muted-foreground mt-0.5">{off ? 'Day off' : s ? `${s.name} ${s.startTime}–${s.endTime}` : 'Office hours'}</div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground mt-3">Highlighted days were changed by HR for that day only.</p>
    </Card>
  );
};

// ── Onboarding ────────────────────────────────────────────────────────────

const OnboardingTab = ({ data, reload }) => {
  const [busy, run] = useAction();
  return (
    <Card title="Welcome aboard" subtitle={`Joining ${fmtDate(data.joiningDate)}${data.buddyName ? ` · your buddy is ${data.buddyName}` : ''}`}>
      <Checklist items={data.checklist} canToggle={(i) => i.owner === 'employee' && data.status !== 'completed'} busyKey={busy}
        onToggle={async (i) => { const ok = await run(i.key, () => hr.onboarding.toggle(data.id, i.key, !i.done)); if (ok) reload(); }} />
      <p className="text-xs text-muted-foreground mt-3">Steps marked HR, IT or Manager are done by them. Fill in your personal and bank details in the Details tab.</p>
    </Card>
  );
};

const MyHrPage = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'details';
  const onboarding = useLoad(() => hr.onboarding.mine(), [], null);
  const history = useLoad(() => (tab === 'history' ? hr.people.history('me') : Promise.resolve([])), [tab], []);
  const assets = useLoad(() => (tab === 'assets' ? hr.people.assets('me') : Promise.resolve([])), [tab], []);
  const showOnboarding = onboarding.data && onboarding.data.status !== 'cancelled';

  return (
    <Page title="My HR profile" subtitle="Your personal and bank details, pay and tax, career history, assets and shift." wide={false}>
      <Tabs value={tab} onChange={(k) => setParams({ tab: k })} tabs={[
        showOnboarding && onboarding.data.status !== 'completed' && { key: 'onboarding', label: 'Onboarding', icon: 'Rocket', count: onboarding.data.progress.total - onboarding.data.progress.done },
        { key: 'details', label: 'Details', icon: 'IdCard' },
        { key: 'pay', label: 'Pay', icon: 'Wallet' },
        { key: 'tax', label: 'Tax', icon: 'Receipt' },
        { key: 'history', label: 'Career', icon: 'History' },
        { key: 'assets', label: 'Assets', icon: 'Laptop' },
        { key: 'shift', label: 'Shift', icon: 'Clock' },
      ]} />
      {tab === 'onboarding' && (showOnboarding ? <OnboardingTab data={onboarding.data} reload={onboarding.reload} /> : <Card><Empty icon="Rocket" title="No onboarding in progress" /></Card>)}
      {tab === 'details' && <DetailsForm employeeId="me" onSaved={onboarding.reload} />}
      {tab === 'pay' && <PayTab />}
      {tab === 'tax' && <DeclarationTab />}
      {tab === 'history' && <Card>{history.loading ? <Loading /> : <HistoryList rows={history.data} />}</Card>}
      {tab === 'assets' && (
        <Card bodyClassName="p-0" title="Company assets with you" subtitle="Return these to HR or IT when you leave.">
          {assets.loading ? <Loading /> : (
            <Table rows={assets.data} empty={<Empty icon="Laptop" title="No assets issued to you" />} columns={[
              { key: 'name', label: 'Asset', render: (a) => <span className="font-medium">{a.name}<span className="block text-xs text-muted-foreground font-normal">{label(a.category)}</span></span> },
              { key: 'assetTag', label: 'Tag', render: (a) => a.assetTag || '—' },
              { key: 'serialNumber', label: 'Serial', render: (a) => a.serialNumber || '—' },
              { key: 'assignedAt', label: 'Issued', render: (a) => fmtDate(a.assignedAt) },
            ]} />
          )}
        </Card>
      )}
      {tab === 'shift' && <ShiftTab />}
    </Page>
  );
};

export default MyHrPage;
