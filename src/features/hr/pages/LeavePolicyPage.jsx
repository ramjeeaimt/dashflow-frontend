import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import hr from '../../../services/hr.service';
import {
  Badge, Btn, Card, ConfirmModal, Empty, Field, Input, Loading, Modal, Page, Person, Select, Table, Tabs, Toggle,
  fmtDate, label, money, useAction, useLoad,
} from '../ui';

const thisYear = new Date().getFullYear();
const BLANK = { name: '', code: '', color: '#6366f1', annualQuota: 12, accrual: 'yearly', carryForwardMax: 0, encashable: false, paid: true, allowNegative: false, isCompOff: false, active: true };

const TypeModal = ({ open, onClose, initial, onSaved }) => {
  const [form, setForm] = useState(BLANK);
  const [busy, run] = useAction();
  useEffect(() => { if (open) setForm(initial ? { ...BLANK, ...initial } : BLANK); }, [open, initial]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const save = async () => {
    const body = {
      name: form.name.trim(), code: form.code.trim(), color: form.color,
      annualQuota: Number(form.annualQuota) || 0, accrual: form.accrual, carryForwardMax: Number(form.carryForwardMax) || 0,
      encashable: form.encashable, paid: form.paid, allowNegative: form.allowNegative, isCompOff: form.isCompOff, active: form.active,
    };
    const ok = await run('save', () => (initial?.id ? hr.leave.updateType(initial.id, body) : hr.leave.createType(body)), 'Leave type saved');
    if (ok) { onSaved(); onClose(); }
  };
  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? `Edit ${initial.name}` : 'New leave type'} size="lg"
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" loading={busy === 'save'} onClick={save} disabled={!form.name || !form.code}>Save</Btn></>}>
      <div className="p-5 grid sm:grid-cols-2 gap-4">
        <Field label="Name"><Input value={form.name} onChange={set('name')} placeholder="Casual Leave" /></Field>
        <div className="grid grid-cols-[1fr_auto] gap-3">
          <Field label="Short code"><Input value={form.code} onChange={set('code')} placeholder="CL" maxLength={12} /></Field>
          <Field label="Colour"><input type="color" value={form.color} onChange={set('color')} className="h-9 w-12 rounded-md border border-border bg-card" /></Field>
        </div>
        <Field label="Days per year"><Input type="number" min="0" step="0.5" value={form.annualQuota} onChange={set('annualQuota')} /></Field>
        <Field label="How days are given" hint={form.accrual === 'monthly' ? 'A twelfth of the yearly days each month.' : 'All days on 1 January (pro-rated in the joining year).'}>
          <Select value={form.accrual} onChange={set('accrual')} options={[{ value: 'yearly', label: 'All at the start of the year' }, { value: 'monthly', label: 'Monthly' }]} />
        </Field>
        <Field label="Carry forward up to (days)" hint="Unused days moved to next year at year end. 0 = none.">
          <Input type="number" min="0" step="0.5" value={form.carryForwardMax} onChange={set('carryForwardMax')} />
        </Field>
        <div className="space-y-3 sm:pt-5">
          <Toggle checked={form.paid} onChange={set('paid')} label="Paid leave" />
          <Toggle checked={form.encashable} onChange={set('encashable')} label="Can be encashed" />
          <Toggle checked={form.allowNegative} onChange={set('allowNegative')} label="Allow beyond balance" hint="Extra days become unpaid." />
          <Toggle checked={form.isCompOff} onChange={set('isCompOff')} label="Comp-off credits go here" />
          <Toggle checked={form.active} onChange={set('active')} label="Active" />
        </div>
      </div>
    </Modal>
  );
};

const EmployeeBalanceModal = ({ row, year, types, onClose, onChanged }) => {
  const [mode, setMode] = useState('adjust');
  const [form, setForm] = useState({ leaveTypeId: '', days: '', note: '', amount: '' });
  const [busy, run] = useAction();
  const ledger = useLoad(() => (row ? hr.leave.ledger(row.employeeId, year) : Promise.resolve([])), [row?.employeeId, year], []);
  useEffect(() => { setForm({ leaveTypeId: types[0]?.id || '', days: '', note: '', amount: '' }); }, [row, types]);
  if (!row) return null;
  const encashable = types.filter((t) => t.encashable);
  const submit = async () => {
    const ok = mode === 'adjust'
      ? await run('go', () => hr.leave.adjust({ employeeId: row.employeeId, leaveTypeId: form.leaveTypeId, days: Number(form.days), note: form.note, year }), 'Balance updated')
      : await run('go', () => hr.leave.encash({ employeeId: row.employeeId, leaveTypeId: form.leaveTypeId, days: Number(form.days), year, ...(form.amount ? { amount: Number(form.amount) } : {}), note: form.note || undefined }), 'Leave encashed');
    if (ok) { onChanged(); ledger.reload(); setForm((f) => ({ ...f, days: '', note: '', amount: '' })); }
  };
  return (
    <Modal open onClose={onClose} title={row.employeeName} subtitle={`Leave balances for ${year}`} size="xl">
      <div className="p-5 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {row.balances.map((b) => (
            <div key={b.leaveTypeId} className="rounded-lg border border-border p-3">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="w-2 h-2 rounded-full" style={{ background: b.color }} />{b.name}</div>
              <div className="mt-1 text-lg font-semibold">{b.available}</div>
              <div className="text-[11px] text-muted-foreground leading-snug">
                Got {b.accrued}{b.carriedForward ? ` + ${b.carriedForward} carried` : ''}{b.adjusted ? ` ${b.adjusted > 0 ? '+' : '−'} ${Math.abs(b.adjusted)} adj.` : ''} · used {b.used}{b.pending ? ` · ${b.pending} pending` : ''}
              </div>
            </div>
          ))}
        </div>
        <Card title="Change balance" actions={<Tabs value={mode} onChange={setMode} tabs={[{ key: 'adjust', label: 'Add / remove days' }, { key: 'encash', label: 'Encash' }]} />}>
          <div className="grid sm:grid-cols-4 gap-3 items-end">
            <Field label="Leave type">
              <Select value={form.leaveTypeId} onChange={(e) => setForm((prev) => ({ ...prev, leaveTypeId: e.target.value }))} options={(mode === 'encash' ? encashable : types).map((t) => ({ value: t.id, label: t.name }))} />
            </Field>
            <Field label={mode === 'adjust' ? 'Days (use − to remove)' : 'Days to encash'}><Input type="number" step="0.5" value={form.days} onChange={(e) => setForm((prev) => ({ ...prev, days: e.target.value }))} /></Field>
            {mode === 'encash'
              ? <Field label="Amount (optional)" hint="Default: monthly salary ÷ 30 per day"><Input type="number" min="0" value={form.amount} onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))} /></Field>
              : <Field label="Reason"><Input value={form.note} onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))} placeholder="e.g. Joining bonus days" /></Field>}
            <Btn variant="primary" loading={busy === 'go'} onClick={submit} disabled={!form.leaveTypeId || !form.days || (mode === 'adjust' && form.note.trim().length < 3)}>
              {mode === 'adjust' ? 'Update balance' : 'Encash'}
            </Btn>
          </div>
          {mode === 'encash' && !encashable.length && <p className="mt-2 text-xs text-muted-foreground">No leave type is marked encashable.</p>}
        </Card>
        <Card title="History" bodyClassName="p-0">
          {ledger.loading ? <Loading /> : (
            <Table
              rows={ledger.data}
              empty={<Empty icon="History" title="No manual changes this year" />}
              columns={[
                { key: 'createdAt', label: 'When', render: (r) => fmtDate(r.createdAt) },
                { key: 'kind', label: 'Change', render: (r) => <Badge tone={r.days > 0 ? 'green' : 'amber'}>{label(r.kind)}</Badge> },
                { key: 'type', label: 'Type', render: (r) => types.find((t) => t.id === r.leaveTypeId)?.name || '—' },
                { key: 'days', label: 'Days', align: 'right', render: (r) => (r.days > 0 ? `+${r.days}` : r.days) },
                { key: 'amount', label: 'Amount', align: 'right', render: (r) => (r.amount ? money(r.amount) : '—') },
                { key: 'note', label: 'Note', render: (r) => <span className="text-muted-foreground">{r.note || '—'}</span> },
              ]}
            />
          )}
        </Card>
      </div>
    </Modal>
  );
};

const LeavePolicyPage = () => {
  const [tab, setTab] = useState('types');
  const [year, setYear] = useState(thisYear);
  const [editing, setEditing] = useState(null);
  const [openRow, setOpenRow] = useState(null);
  const [confirmCf, setConfirmCf] = useState(false);
  const [busy, run] = useAction();
  const types = useLoad(() => hr.leave.types(), [], []);
  const balances = useLoad(() => (tab === 'balances' ? hr.leave.allBalances(year) : Promise.resolve([])), [tab, year], []);
  const [q, setQ] = useState('');
  const activeTypes = useMemo(() => (types.data || []).filter((t) => t.active), [types.data]);
  const shown = (balances.data || []).filter((r) => `${r.employeeName} ${r.employeeCode || ''} ${r.department || ''}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Page
      title="Leave policy"
      subtitle="Leave types, yearly quotas, balances, carry-forward and encashment."
      actions={tab === 'types' && <Btn variant="primary" icon="Plus" onClick={() => setEditing({})}>New leave type</Btn>}
    >
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'types', label: 'Leave types', icon: 'ListChecks' },
        { key: 'balances', label: 'Balances', icon: 'Scale' },
        { key: 'yearend', label: 'Year end', icon: 'CalendarRange' },
      ]} />

      {tab === 'types' && (
        <Card bodyClassName="p-0">
          {types.loading ? <Loading /> : (
            <Table
              rows={types.data}
              onRowClick={(t) => setEditing(t)}
              columns={[
                { key: 'name', label: 'Leave type', render: (t) => <span className="inline-flex items-center gap-2 font-medium"><span className="w-2.5 h-2.5 rounded-full" style={{ background: t.color }} />{t.name}<span className="text-xs text-muted-foreground">{t.code}</span></span> },
                { key: 'annualQuota', label: 'Days / year', render: (t) => (t.isCompOff ? 'Earned' : t.annualQuota) },
                { key: 'accrual', label: 'Given', render: (t) => (t.accrual === 'monthly' ? 'Monthly' : 'Yearly') },
                { key: 'carryForwardMax', label: 'Carry forward', render: (t) => (t.carryForwardMax ? `up to ${t.carryForwardMax}` : '—') },
                { key: 'flags', label: 'Rules', render: (t) => (
                  <div className="flex flex-wrap gap-1">
                    <Badge tone={t.paid ? 'green' : 'gray'}>{t.paid ? 'Paid' : 'Unpaid'}</Badge>
                    {t.encashable && <Badge tone="violet">Encashable</Badge>}
                    {t.allowNegative && <Badge tone="amber">Beyond balance</Badge>}
                    {t.isCompOff && <Badge tone="blue">Comp-off</Badge>}
                  </div>
                ) },
                { key: 'active', label: 'Status', render: (t) => <Badge tone={t.active ? 'green' : 'gray'}>{t.active ? 'Active' : 'Off'}</Badge> },
              ]}
            />
          )}
        </Card>
      )}

      {tab === 'balances' && (
        <Card
          bodyClassName="p-0"
          title="Everyone's balances"
          subtitle="Available days (after approved and pending leave). Click a person to adjust or encash."
          actions={(
            <>
              <Input placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} className="w-48" />
              <Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={[thisYear - 1, thisYear, thisYear + 1].map((y) => ({ value: y, label: String(y) }))} className="w-28" />
            </>
          )}
        >
          {balances.loading ? <Loading /> : (
            <Table
              rows={shown}
              rowKey="employeeId"
              onRowClick={setOpenRow}
              columns={[
                { key: 'employeeName', label: 'Employee', render: (r) => <Person name={r.employeeName} sub={[r.employeeCode, r.department].filter(Boolean).join(' · ')} /> },
                ...activeTypes.map((t) => ({
                  key: t.id,
                  label: t.code,
                  align: 'right',
                  render: (r) => {
                    const b = r.balances.find((x) => x.leaveTypeId === t.id);
                    if (!b) return '—';
                    return <span className={b.available < 0 ? 'text-rose-600 font-medium' : ''}>{b.available}{b.pending ? <span className="text-[11px] text-amber-600"> ({b.pending}p)</span> : null}</span>;
                  },
                })),
              ]}
            />
          )}
        </Card>
      )}

      {tab === 'yearend' && (
        <Card title="Carry forward unused leave" subtitle="Run once after the year ends. Safe to run again: it replaces the earlier carry-forward.">
          <div className="space-y-3 text-sm text-muted-foreground max-w-2xl">
            <p>For every active employee, unused days of each leave type that allows carry-forward move into the next year, up to that type's limit:</p>
            <ul className="list-disc pl-5 space-y-1">
              {activeTypes.filter((t) => t.carryForwardMax > 0).map((t) => <li key={t.id}><b className="text-foreground">{t.name}</b>: up to {t.carryForwardMax} days</li>)}
              {!activeTypes.some((t) => t.carryForwardMax > 0) && <li>No leave type allows carry-forward yet. Edit a type to set a limit.</li>}
            </ul>
            <div className="flex items-end gap-3 pt-2">
              <Field label="Carry from year"><Select value={year} onChange={(e) => setYear(Number(e.target.value))} options={[thisYear - 1, thisYear].map((y) => ({ value: y, label: String(y) }))} className="w-32" /></Field>
              <Btn variant="primary" icon="ArrowRightLeft" onClick={() => setConfirmCf(true)}>Carry {year} → {year + 1}</Btn>
            </div>
          </div>
        </Card>
      )}

      <TypeModal open={Boolean(editing)} initial={editing?.id ? editing : null} onClose={() => setEditing(null)} onSaved={types.reload} />
      {openRow && <EmployeeBalanceModal row={openRow} year={year} types={activeTypes} onClose={() => setOpenRow(null)} onChanged={async () => { await balances.reload(); }} />}
      <ConfirmModal
        open={confirmCf}
        onClose={() => setConfirmCf(false)}
        title={`Carry ${year} balances into ${year + 1}?`}
        message="Unused days are capped at each type's limit. Running it again replaces the previous result."
        confirmLabel="Carry forward"
        busy={busy === 'cf'}
        onConfirm={async () => {
          const r = await run('cf', () => hr.leave.carryForward(year));
          if (!r) return;
          setConfirmCf(false);
          toast.success(`${r.message}: ${r.entries} balance(s) moved`);
        }}
      />
    </Page>
  );
};

export default LeavePolicyPage;
