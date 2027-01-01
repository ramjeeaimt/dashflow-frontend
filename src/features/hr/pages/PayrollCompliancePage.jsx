import React, { useEffect, useState } from 'react';
import hr from '../../../services/hr.service';
import {
  Badge, Btn, Card, DecisionModal, EmployeeSelect, Empty, Field, Input, Loading, Modal, Page, Person, Select, Stat, StatusBadge, Table, Tabs, Textarea, Toggle,
  MONTHS, currentFy, downloadText, fmtDate, fyOptions, label, money, nextMonth, useAction, useLoad,
} from '../ui';

const now = new Date();

// ── Settings ──────────────────────────────────────────────────────────────

const SettingsTab = () => {
  const s = useLoad(() => hr.settings(), [], null);
  const pt = useLoad(() => hr.payroll.ptStates(), [], []);
  const [form, setForm] = useState(null);
  const [busy, run] = useAction();
  useEffect(() => { if (s.data) setForm(s.data); }, [s.data]);
  if (!form) return <Loading />;
  const set = (k, num) => (v) => setForm((f) => ({ ...f, [k]: v?.target ? (num ? Number(v.target.value) : v.target.value) : v }));
  const save = async () => { const ok = await run('save', () => hr.saveSettings(form), 'Settings saved'); if (ok) s.reload(); };
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card title="Approvals & attendance">
        <div className="space-y-4">
          <Toggle checked={form.managerApprovalForLeaves} onChange={set('managerApprovalForLeaves')} label="Reporting manager approves leave first" hint="HR can still decide directly at any time." />
          <Toggle checked={form.overtimeRequiresApproval} onChange={set('overtimeRequiresApproval')} label="Pay only approved overtime" hint="Off: payroll pays all overtime worked." />
          <div className="grid grid-cols-2 gap-4">
            <Field label="Probation (months)"><Input type="number" min="0" max="24" value={form.probationMonths} onChange={set('probationMonths', true)} /></Field>
            <Field label="Regularization window (days)" hint="How far back people can fix attendance"><Input type="number" min="1" max="90" value={form.regularizationWindowDays} onChange={set('regularizationWindowDays', true)} /></Field>
          </div>
        </div>
      </Card>
      <Card title="Payroll">
        <div className="space-y-4">
          <Toggle checked={form.statutoryEnabled} onChange={set('statutoryEnabled')} label="Deduct PF, ESI, PT and TDS" hint="Only for employees who have a salary structure." />
          <Toggle checked={form.reimburseClaimsInPayroll} onChange={set('reimburseClaimsInPayroll')} label="Pay approved expense claims with salary" />
          <Toggle checked={form.recoverLoansInPayroll} onChange={set('recoverLoansInPayroll')} label="Recover loan instalments from salary" />
          <Toggle checked={Boolean(form.bankFileIncludeApprovedDrafts)} onChange={set('bankFileIncludeApprovedDrafts')} label="Bank file includes finance-approved drafts" hint="Off: the bank file has only payslips already sent to employees." />
          <Toggle checked={form.allowReopenPayslips !== false} onChange={set('allowReopenPayslips')} label="Admins can reopen sent or paid payslips" hint="Moves a payslip back to draft to fix it. A reason is asked for and kept on the payslip." />
          <Field label="Default professional tax state"><Select value={form.defaultPtState} onChange={set('defaultPtState')} options={pt.data} /></Field>
        </div>
      </Card>
      <Card title="PF & ESI rates" subtitle="Defaults follow current EPFO and ESIC rules. Change only if the law changes." className="lg:col-span-2">
        <div className="grid sm:grid-cols-3 gap-4">
          <Field label="PF employee %"><Input type="number" step="0.01" value={form.pfEmployeeRate} onChange={set('pfEmployeeRate', true)} /></Field>
          <Field label="PF employer %"><Input type="number" step="0.01" value={form.pfEmployerRate} onChange={set('pfEmployerRate', true)} /></Field>
          <Field label="PF wage ceiling (₹)"><Input type="number" value={form.pfWageCeiling} onChange={set('pfWageCeiling', true)} /></Field>
          <Field label="ESI employee %"><Input type="number" step="0.01" value={form.esiEmployeeRate} onChange={set('esiEmployeeRate', true)} /></Field>
          <Field label="ESI employer %"><Input type="number" step="0.01" value={form.esiEmployerRate} onChange={set('esiEmployerRate', true)} /></Field>
          <Field label="ESI gross ceiling (₹)"><Input type="number" value={form.esiGrossCeiling} onChange={set('esiGrossCeiling', true)} /></Field>
        </div>
      </Card>
      <div className="lg:col-span-2 flex justify-end"><Btn variant="primary" icon="Save" loading={busy === 'save'} onClick={save}>Save settings</Btn></div>
    </div>
  );
};

// ── Declarations ──────────────────────────────────────────────────────────

const DeclarationsTab = () => {
  const [fy, setFy] = useState(currentFy());
  const list = useLoad(() => hr.payroll.declarations(fy), [fy], []);
  const [open, setOpen] = useState(null);
  const [items, setItems] = useState([]);
  const [busy, run] = useAction();
  useEffect(() => { if (open) setItems(open.items.map((i) => ({ ...i, verifiedAmount: i.verifiedAmount ?? i.amount }))); }, [open]);
  const total = (r, k = 'amount') => (r.items || []).reduce((s, i) => s + (Number(i[k]) || 0), 0);
  return (
    <Card bodyClassName="p-0" title="Investment declarations" subtitle="Employees declare tax-saving investments; verified amounts reduce TDS under the old regime." actions={<Select value={fy} onChange={(e) => setFy(e.target.value)} options={fyOptions().map((f) => ({ value: f, label: `FY ${f}` }))} className="w-32" />}>
      {list.loading ? <Loading /> : (
        <Table rows={list.data} onRowClick={setOpen} empty={<Empty icon="FileCheck" title="No declarations for this year" />} columns={[
          { key: 'employeeName', label: 'Employee', render: (r) => <Person name={r.employeeName} sub={r.employeeCode} /> },
          { key: 'regime', label: 'Regime', render: (r) => <Badge tone={r.regime === 'old' ? 'violet' : 'blue'}>{label(r.regime)}</Badge> },
          { key: 'amount', label: 'Declared', align: 'right', render: (r) => money(total(r)) },
          { key: 'rent', label: 'Rent / month', align: 'right', render: (r) => (r.rentPaidMonthly ? money(r.rentPaidMonthly) : '—') },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]} />
      )}
      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={`${open?.employeeName}: FY ${open?.financialYear}`} subtitle={open ? `${label(open.regime)} regime${open.rentPaidMonthly ? ` · rent ${money(open.rentPaidMonthly)}/month${open.metroCity ? ' (metro)' : ''}` : ''}` : ''} size="lg"
        footer={open && open.status !== 'draft' && <><Btn onClick={() => setOpen(null)}>Close</Btn><Btn variant="primary" icon="BadgeCheck" loading={busy === 'v'} onClick={async () => { const ok = await run('v', () => hr.payroll.verifyDeclaration(open.id, items.map((i) => ({ section: i.section, label: i.label, amount: Number(i.amount), proofUrl: i.proofUrl || undefined, verifiedAmount: Number(i.verifiedAmount) }))), 'Declaration verified'); if (ok) { setOpen(null); list.reload(); } }}>{open.status === 'verified' ? 'Verify again' : 'Verify'}</Btn></>}>
        {open && (
          <div className="p-5">
            {open.status === 'draft' && <p className="mb-3 text-xs text-amber-700 dark:text-amber-300">Still a draft: the employee has not submitted it.</p>}
            <Table rows={items.map((i, idx) => ({ ...i, idx }))} rowKey="idx" empty={<Empty title="No items declared" />} columns={[
              { key: 'section', label: 'Section', render: (i) => <Badge>{i.section}</Badge> },
              { key: 'label', label: 'Item' },
              { key: 'proof', label: 'Proof', render: (i) => (i.proofUrl ? <a href={i.proofUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline" onClick={(e) => e.stopPropagation()}>View</a> : <span className="text-muted-foreground">None</span>) },
              { key: 'amount', label: 'Declared', align: 'right', render: (i) => money(i.amount) },
              { key: 'verifiedAmount', label: 'Accepted', align: 'right', render: (i) => <Input type="number" min="0" aria-label={`Accepted amount for ${i.label}`} className="w-28 text-right ml-auto" value={i.verifiedAmount} onChange={(e) => setItems((xs) => xs.map((x, k) => (k === i.idx ? { ...x, verifiedAmount: e.target.value } : x)))} disabled={open.status === 'draft'} /> },
            ]} />
          </div>
        )}
      </Modal>
    </Card>
  );
};

// ── Loans ─────────────────────────────────────────────────────────────────

const LoansTab = () => {
  const [status, setStatus] = useState('');
  const list = useLoad(() => hr.loans.list(status || undefined), [status], []);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({});
  const [deciding, setDeciding] = useState(null);
  const [terms, setTerms] = useState({});
  const [viewing, setViewing] = useState(null);
  const recov = useLoad(() => (viewing ? hr.loans.recoveries(viewing.id) : Promise.resolve([])), [viewing?.id], []);
  const [busy, run] = useAction();
  const rows = list.data || [];
  const active = rows.filter((l) => l.status === 'active');
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat icon="Hourglass" label="Awaiting decision" value={rows.filter((l) => l.status === 'pending').length} tone="amber" />
        <Stat icon="HandCoins" label="Active loans" value={active.length} tone="blue" />
        <Stat icon="Wallet" label="Outstanding" value={money(active.reduce((s, l) => s + l.outstanding, 0))} tone="green" />
      </div>
      <Card bodyClassName="p-0" title="Loans & salary advances" actions={(
        <>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All" options={['pending', 'active', 'closed', 'rejected']} className="w-36" />
          <Btn variant="primary" icon="Plus" onClick={() => { setForm({ type: 'loan', startMonth: nextMonth() }); setCreating(true); }}>New loan</Btn>
        </>
      )}>
        {list.loading ? <Loading /> : (
          <Table rows={rows} onRowClick={(l) => l.status !== 'pending' && setViewing(l)} empty={<Empty icon="HandCoins" title="No loans" hint="Employees can request a loan or advance from My requests." />} columns={[
            { key: 'employeeName', label: 'Employee', render: (l) => <Person name={l.employeeName} sub={`${label(l.type)} · ${l.reason}`} /> },
            { key: 'amount', label: 'Amount', align: 'right', render: (l) => money(l.amount) },
            { key: 'monthlyInstallment', label: 'Monthly', align: 'right', render: (l) => money(l.monthlyInstallment) },
            { key: 'startMonth', label: 'From', render: (l) => l.startMonth || '—' },
            { key: 'outstanding', label: 'Outstanding', align: 'right', render: (l) => money(l.outstanding) },
            { key: 'status', label: 'Status', render: (l) => <StatusBadge status={l.status} /> },
            { key: 'act', label: '', align: 'right', render: (l) => l.status === 'pending' && (
              <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                <Btn variant="ghost" onClick={() => setDeciding({ loan: l, decision: 'reject' })}>Reject</Btn>
                <Btn variant="primary" onClick={() => { setTerms({ startMonth: l.startMonth || nextMonth(), monthlyInstallment: l.monthlyInstallment }); setDeciding({ loan: l, decision: 'approve' }); }}>Approve</Btn>
              </div>
            ) },
          ]} />
        )}
      </Card>
      <DecisionModal open={Boolean(deciding)} onClose={() => setDeciding(null)} decision={deciding?.decision} busy={busy === 'd'}
        title={deciding ? `${deciding.decision === 'approve' ? 'Approve' : 'Reject'} ${money(deciding.loan.amount)} ${deciding.loan.type} for ${deciding.loan.employeeName}` : ''}
        extra={deciding?.decision === 'approve' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Recover from"><Input type="month" value={terms.startMonth} onChange={(e) => setTerms((prev) => ({ ...prev, startMonth: e.target.value }))} /></Field>
            <Field label="Monthly instalment (₹)"><Input type="number" min="1" value={terms.monthlyInstallment} onChange={(e) => setTerms((prev) => ({ ...prev, monthlyInstallment: Number(e.target.value) }))} /></Field>
          </div>
        )}
        onConfirm={async (note) => {
          const body = { decision: deciding.decision, note: note || undefined, ...(deciding.decision === 'approve' ? terms : {}) };
          const ok = await run('d', () => hr.team.decide('loan', deciding.loan.id, body), deciding.decision === 'approve' ? 'Loan approved' : 'Loan rejected');
          if (ok) { setDeciding(null); list.reload(); }
        }} />
      <Modal open={creating} onClose={() => setCreating(false)} title="Give a loan or advance" subtitle="Starts active straight away."
        footer={<><Btn onClick={() => setCreating(false)}>Cancel</Btn><Btn variant="primary" loading={busy === 'c'} disabled={!form.employeeId || !form.amount || !form.monthlyInstallment || (form.reason || '').length < 3} onClick={async () => { const ok = await run('c', () => hr.loans.create({ ...form, amount: Number(form.amount), monthlyInstallment: Number(form.monthlyInstallment) }), 'Loan created'); if (ok) { setCreating(false); list.reload(); } }}>Create</Btn></>}>
        <div className="p-5 grid grid-cols-2 gap-4">
          <Field label="Employee" className="col-span-2"><EmployeeSelect value={form.employeeId} onChange={(v) => setForm((prev) => ({ ...prev, employeeId: v }))} /></Field>
          <Field label="Type"><Select value={form.type} onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))} options={['loan', 'advance']} /></Field>
          <Field label="Recover from"><Input type="month" value={form.startMonth} onChange={(e) => setForm((prev) => ({ ...prev, startMonth: e.target.value }))} /></Field>
          <Field label="Amount (₹)"><Input type="number" min="1" value={form.amount || ''} onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))} /></Field>
          <Field label="Monthly instalment (₹)"><Input type="number" min="1" value={form.monthlyInstallment || ''} onChange={(e) => setForm((prev) => ({ ...prev, monthlyInstallment: e.target.value }))} /></Field>
          <Field label="Reason" className="col-span-2"><Textarea value={form.reason || ''} onChange={(e) => setForm((prev) => ({ ...prev, reason: e.target.value }))} /></Field>
        </div>
      </Modal>
      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title={`${viewing?.employeeName}: ${label(viewing?.type)}`} subtitle={viewing ? `${money(viewing.recovered)} of ${money(viewing.amount)} recovered` : ''}
        footer={viewing?.status === 'active' && <><Btn onClick={() => setViewing(null)}>Close</Btn><Btn variant="danger" loading={busy === 'cl'} onClick={async () => { const ok = await run('cl', () => hr.loans.close(viewing.id), 'Loan closed'); if (ok) { setViewing(null); list.reload(); } }}>Close loan</Btn></>}>
        <div className="p-5">
          {recov.loading ? <Loading /> : (
            <Table rows={recov.data} empty={<Empty icon="Receipt" title="Nothing recovered yet" hint="Instalments are taken when payroll is generated." />} columns={[
              { key: 'month', label: 'Payroll', render: (r) => `${MONTHS[r.month - 1]} ${r.year}` },
              { key: 'amount', label: 'Recovered', align: 'right', render: (r) => money(r.amount) },
            ]} />
          )}
        </div>
      </Modal>
    </div>
  );
};

// ── Claims ────────────────────────────────────────────────────────────────

const ClaimsTab = () => {
  const [status, setStatus] = useState('pending');
  const list = useLoad(() => hr.claims.list(status || undefined), [status], []);
  const [deciding, setDeciding] = useState(null);
  const [busy, run] = useAction();
  return (
    <Card bodyClassName="p-0" title="Expense claims" subtitle="Managers approve their team's claims; HR can approve any. Approved claims are paid with the next salary." actions={<Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All" options={['pending', 'approved', 'rejected']} className="w-36" />}>
      {list.loading ? <Loading /> : (
        <Table rows={list.data} empty={<Empty icon="Receipt" title="No claims" />} columns={[
          { key: 'employeeName', label: 'Employee', render: (c) => <Person name={c.employeeName} sub={`${label(c.category)} · ${fmtDate(c.date)}`} /> },
          { key: 'title', label: 'For', render: (c) => <span>{c.title}{c.description && <span className="block text-xs text-muted-foreground truncate max-w-xs">{c.description}</span>}</span> },
          { key: 'attachmentUrl', label: 'Receipt', render: (c) => (c.attachmentUrl ? <a href={c.attachmentUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">View</a> : '—') },
          { key: 'amount', label: 'Amount', align: 'right', render: (c) => money(c.amount) },
          { key: 'status', label: 'Status', render: (c) => <span><StatusBadge status={c.status} />{c.reimbursedPayrollId && <span className="block text-[11px] text-muted-foreground mt-0.5">Paid in payroll</span>}</span> },
          { key: 'act', label: '', align: 'right', render: (c) => c.status === 'pending' && (
            <div className="flex justify-end gap-1">
              <Btn variant="ghost" onClick={() => setDeciding({ c, decision: 'reject' })}>Reject</Btn>
              <Btn variant="primary" onClick={() => setDeciding({ c, decision: 'approve' })}>Approve</Btn>
            </div>
          ) },
        ]} />
      )}
      <DecisionModal open={Boolean(deciding)} onClose={() => setDeciding(null)} decision={deciding?.decision} busy={busy === 'd'}
        title={deciding ? `${deciding.decision === 'approve' ? 'Approve' : 'Reject'} ${money(deciding.c.amount)} for ${deciding.c.employeeName}` : ''}
        onConfirm={async (note) => { const ok = await run('d', () => hr.team.decide('claim', deciding.c.id, { decision: deciding.decision, note: note || undefined }), 'Saved'); if (ok) { setDeciding(null); list.reload(); } }} />
    </Card>
  );
};

// ── Files ─────────────────────────────────────────────────────────────────

const FilesTab = () => {
  const [m, setM] = useState({ month: now.getMonth() === 0 ? 12 : now.getMonth(), year: now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear() });
  const reg = useLoad(() => hr.payroll.register(m.month, m.year), [m.month, m.year], null);
  const [bank, setBank] = useState(null);
  const [busy, run] = useAction();
  useEffect(() => setBank(null), [m.month, m.year]);
  const tag = `${m.year}-${String(m.month).padStart(2, '0')}`;
  const t = reg.data?.totals || {};
  return (
    <div className="space-y-4">
      <Card actions={(
        <>
          <Select value={m.month} onChange={(e) => setM((prev) => ({ ...prev, month: Number(e.target.value) }))} options={MONTHS.map((n, i) => ({ value: i + 1, label: n }))} className="w-36" />
          <Select value={m.year} onChange={(e) => setM((prev) => ({ ...prev, year: Number(e.target.value) }))} options={[0, 1, 2].map((k) => ({ value: now.getFullYear() - k, label: String(now.getFullYear() - k) }))} className="w-28" />
        </>
      )} title="Payroll month" subtitle="Files are built from the payslips generated for this month.">
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="border border-border rounded-lg p-4 space-y-2">
            <div className="font-medium text-sm">Bank transfer file</div>
            <p className="text-xs text-foreground">One row per employee with account, IFSC and net pay. Upload it to your bank's bulk payment portal. Only sent payslips are included (and finance-approved drafts, if turned on in Settings). Salaries on hold are left out.</p>
            {bank && (
              <div className="text-xs space-y-1">
                <div>{bank.count} payment(s), {money(bank.total)} total{bank.skippedOnHold ? ` · ${bank.skippedOnHold} on hold` : ''}</div>
                {bank.missing.length > 0 && <div className="text-amber-700 dark:text-amber-300">Missing bank details: {bank.missing.map((x) => x.employeeName).join(', ')}</div>}
              </div>
            )}
            <Btn icon="Download" loading={busy === 'b'} onClick={async () => { const r = await run('b', () => hr.payroll.bankFile(m.month, m.year)); if (r) { setBank(r); if (r.count) downloadText(r.csv, `salary-transfer-${tag}.csv`); } }}>Download bank file</Btn>
          </div>
          <div className="border border-border rounded-lg p-4 space-y-2">
            <div className="font-medium text-sm">Statutory register</div>
            <p className="text-xs text-muted-foreground">PF, ESI, professional tax and TDS for each employee, for ECR, ESIC and TDS filing.</p>
            <Btn icon="Download" disabled={!reg.data?.rows?.length} onClick={() => downloadText(reg.data.csv, `statutory-register-${tag}.csv`)}>Download register</Btn>
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon="Landmark" label="PF (employee + employer)" value={money((t.pfEmployee || 0) + (t.pfEmployer || 0))} />
        <Stat icon="HeartPulse" label="ESI (employee + employer)" value={money((t.esiEmployee || 0) + (t.esiEmployer || 0))} tone="blue" />
        <Stat icon="Building2" label="Professional tax" value={money(t.professionalTax)} tone="violet" />
        <Stat icon="Receipt" label="TDS" value={money(t.tds)} tone="amber" />
      </div>
      <Card bodyClassName="p-0" title="Register">
        {reg.loading ? <Loading /> : (
          <Table rows={reg.data?.rows} rowKey="employeeId" empty={<Empty icon="FileSpreadsheet" title="No payslips for this month" hint="Generate payroll from Finance → Payroll first." />} columns={[
            { key: 'employeeName', label: 'Employee', render: (r) => <Person name={r.employeeName} sub={[r.employeeCode, r.uan && `UAN ${r.uan}`].filter(Boolean).join(' · ')} /> },
            { key: 'grossEarned', label: 'Gross', align: 'right', render: (r) => money(r.grossEarned) },
            { key: 'pfEmployee', label: 'PF', align: 'right', render: (r) => money(r.pfEmployee) },
            { key: 'pfEmployer', label: 'PF (er)', align: 'right', render: (r) => money(r.pfEmployer) },
            { key: 'esiEmployee', label: 'ESI', align: 'right', render: (r) => money(r.esiEmployee) },
            { key: 'esiEmployer', label: 'ESI (er)', align: 'right', render: (r) => money(r.esiEmployer) },
            { key: 'professionalTax', label: 'PT', align: 'right', render: (r) => money(r.professionalTax) },
            { key: 'tds', label: 'TDS', align: 'right', render: (r) => money(r.tds) },
          ]} />
        )}
      </Card>
    </div>
  );
};

const PayrollCompliancePage = () => {
  const [tab, setTab] = useState('files');
  return (
    <Page title="Payroll compliance" subtitle="Statutory deductions, bank transfers, tax declarations, loans and expense claims. Figures are estimates: check them with your CA before filing.">
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'files', label: 'Bank & statutory', icon: 'FileSpreadsheet' },
        { key: 'declarations', label: 'Tax declarations', icon: 'FileCheck' },
        { key: 'loans', label: 'Loans', icon: 'HandCoins' },
        { key: 'claims', label: 'Expense claims', icon: 'Receipt' },
        { key: 'settings', label: 'Settings', icon: 'Settings' },
      ]} />
      {tab === 'files' && <FilesTab />}
      {tab === 'declarations' && <DeclarationsTab />}
      {tab === 'loans' && <LoansTab />}
      {tab === 'claims' && <ClaimsTab />}
      {tab === 'settings' && <SettingsTab />}
    </Page>
  );
};

export default PayrollCompliancePage;
