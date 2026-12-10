import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import hr from '../../../services/hr.service';
import {
  Badge, Btn, Card, ConfirmModal, EmployeeSelect, Empty, Field, Input, Loading, Modal, Page, Person, Select, Stat, StatusBadge, Table, Textarea,
  fmtDate, label, money, useAction, useLoad,
} from '../ui';

const CATEGORIES = ['laptop', 'desktop', 'monitor', 'phone', 'id_card', 'access_card', 'sim', 'furniture', 'vehicle', 'other'];
const CAT_ICON = { laptop: 'Laptop', desktop: 'Monitor', monitor: 'MonitorSmartphone', phone: 'Smartphone', id_card: 'IdCard', access_card: 'KeyRound', sim: 'Signal', furniture: 'Armchair', vehicle: 'Car', other: 'Package' };
const BLANK = { name: '', category: 'laptop', assetTag: '', serialNumber: '', purchaseDate: '', cost: '', condition: 'good', status: 'available', notes: '' };

const AssetModal = ({ open, initial, onClose, onSaved }) => {
  const [form, setForm] = useState(BLANK);
  const [busy, run] = useAction();
  useEffect(() => { if (open) setForm(initial?.id ? { ...BLANK, ...Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, v ?? ''])) } : BLANK); }, [open, initial]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async () => {
    const body = { name: form.name, category: form.category, condition: form.condition };
    for (const k of ['assetTag', 'serialNumber', 'purchaseDate', 'notes']) if (form[k]) body[k] = form[k];
    if (form.cost !== '') body.cost = Number(form.cost);
    if (form.status !== 'assigned') body.status = form.status;
    const ok = await run('s', () => (initial?.id ? hr.assets.update(initial.id, body) : hr.assets.create(body)), 'Asset saved');
    if (ok) { onSaved(); onClose(); }
  };
  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? 'Edit asset' : 'Add asset'} size="lg"
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" loading={busy === 's'} onClick={save} disabled={form.name.trim().length < 2}>Save</Btn></>}>
      <div className="p-5 grid sm:grid-cols-2 gap-4">
        <Field label="Name"><Input value={form.name} onChange={set('name')} placeholder='MacBook Air 13"' /></Field>
        <Field label="Category"><Select value={form.category} onChange={set('category')} options={CATEGORIES} /></Field>
        <Field label="Asset tag"><Input value={form.assetTag} onChange={set('assetTag')} placeholder="LT-0042" /></Field>
        <Field label="Serial number"><Input value={form.serialNumber} onChange={set('serialNumber')} /></Field>
        <Field label="Purchase date"><Input type="date" value={form.purchaseDate} onChange={set('purchaseDate')} /></Field>
        <Field label="Cost (₹)"><Input type="number" min="0" value={form.cost} onChange={set('cost')} /></Field>
        <Field label="Condition"><Select value={form.condition} onChange={set('condition')} options={['new', 'good', 'fair', 'damaged']} /></Field>
        {form.status !== 'assigned' && <Field label="Status"><Select value={form.status} onChange={set('status')} options={['available', 'maintenance', 'retired', 'lost']} /></Field>}
        <Field label="Notes" className="sm:col-span-2"><Textarea value={form.notes} onChange={set('notes')} /></Field>
      </div>
    </Modal>
  );
};

const AssetsPage = () => {
  const [params] = useSearchParams();
  const [status, setStatus] = useState(params.get('status') || '');
  const [q, setQ] = useState('');
  const list = useLoad(() => hr.assets.list({ status: status || undefined }), [status], []);
  const [editing, setEditing] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [returning, setReturning] = useState(null);
  const [historyOf, setHistoryOf] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState({});
  const [busy, run] = useAction();
  const history = useLoad(() => (historyOf ? hr.assets.history(historyOf.id) : Promise.resolve([])), [historyOf?.id], []);
  const rows = (list.data || []).filter((a) => `${a.name} ${a.assetTag || ''} ${a.serialNumber || ''} ${a.assignedTo || ''}`.toLowerCase().includes(q.toLowerCase()));
  const all = list.data || [];
  const totalValue = all.reduce((s, a) => s + (Number(a.cost) || 0), 0);

  return (
    <Page title="Assets" subtitle="Company equipment and who has it. Assets still with a leaving employee show up in their exit." actions={<Btn variant="primary" icon="Plus" onClick={() => setEditing({})}>Add asset</Btn>}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat icon="Package" label="Total assets" value={all.length} hint={totalValue ? `${money(totalValue)} value` : undefined} />
        <Stat icon="UserCheck" label="Issued" value={all.filter((a) => a.status === 'assigned').length} tone="blue" />
        <Stat icon="PackageCheck" label="In store" value={all.filter((a) => a.status === 'available').length} tone="green" />
        <Stat icon="Wrench" label="Repair / lost" value={all.filter((a) => ['maintenance', 'lost'].includes(a.status)).length} tone="amber" />
      </div>
      <Card bodyClassName="p-0" actions={(
        <>
          <Input placeholder="Search name, tag, serial, person" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses" options={['available', 'assigned', 'maintenance', 'retired', 'lost']} className="w-40" />
        </>
      )}>
        {list.loading ? <Loading /> : (
          <Table rows={rows} empty={<Empty icon="Package" title="No assets" hint="Add laptops, ID cards, phones and anything else you hand out." />} columns={[
            { key: 'name', label: 'Asset', render: (a) => <Person name={a.name} sub={[label(a.category), a.assetTag, a.serialNumber].filter(Boolean).join(' · ')} /> },
            { key: 'status', label: 'Status', render: (a) => <StatusBadge status={a.status} /> },
            { key: 'assignedTo', label: 'With', render: (a) => (a.assignedTo ? <span>{a.assignedTo}<span className="block text-[11px] text-muted-foreground">since {fmtDate(a.assignedAt)}</span></span> : '—') },
            { key: 'condition', label: 'Condition', render: (a) => <Badge>{label(a.condition)}</Badge> },
            { key: 'cost', label: 'Cost', align: 'right', render: (a) => money(a.cost) },
            { key: 'act', label: '', align: 'right', render: (a) => (
              <div className="flex justify-end gap-1">
                {a.status === 'available' && <Btn icon="UserPlus" onClick={() => { setForm({}); setAssigning(a); }}>Issue</Btn>}
                {a.status === 'assigned' && <Btn icon="Undo2" onClick={() => { setForm({ condition: 'good' }); setReturning(a); }}>Take back</Btn>}
                <Btn variant="ghost" icon="History" aria-label="History" onClick={() => setHistoryOf(a)} />
                <Btn variant="ghost" icon="Pencil" aria-label="Edit" onClick={() => setEditing(a)} />
                {a.status !== 'assigned' && <Btn variant="ghost" icon="Trash2" aria-label="Delete" onClick={() => setDeleting(a)} />}
              </div>
            ) },
          ]} />
        )}
      </Card>

      <AssetModal open={Boolean(editing)} initial={editing} onClose={() => setEditing(null)} onSaved={list.reload} />
      <Modal open={Boolean(assigning)} onClose={() => setAssigning(null)} title={`Issue ${assigning?.name}`}
        footer={<><Btn onClick={() => setAssigning(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'as'} disabled={!form.employeeId} onClick={async () => { const ok = await run('as', () => hr.assets.assign(assigning.id, { employeeId: form.employeeId, note: form.note || undefined }), 'Asset issued'); if (ok) { setAssigning(null); list.reload(); } }}>Issue</Btn></>}>
        <div className="p-5 space-y-4">
          <Field label="Give to"><EmployeeSelect value={form.employeeId} onChange={(v) => setForm((prev) => ({ ...prev, employeeId: v }))} /></Field>
          <Field label="Note (optional)"><Input value={form.note || ''} onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))} placeholder="e.g. with charger and bag" /></Field>
        </div>
      </Modal>
      <Modal open={Boolean(returning)} onClose={() => setReturning(null)} title={`Take back ${returning?.name}`} subtitle={returning?.assignedTo ? `From ${returning.assignedTo}` : ''}
        footer={<><Btn onClick={() => setReturning(null)}>Cancel</Btn><Btn variant="primary" loading={busy === 'rt'} onClick={async () => { const ok = await run('rt', () => hr.assets.giveBack(returning.id, { condition: form.condition, note: form.note || undefined }), 'Asset returned'); if (ok) { setReturning(null); list.reload(); } }}>Confirm return</Btn></>}>
        <div className="p-5 space-y-4">
          <Field label="Condition on return" hint="Damaged goes to repair; lost is marked lost."><Select value={form.condition} onChange={(e) => setForm((prev) => ({ ...prev, condition: e.target.value }))} options={['new', 'good', 'fair', 'damaged', 'lost']} /></Field>
          <Field label="Note (optional)"><Input value={form.note || ''} onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))} /></Field>
        </div>
      </Modal>
      <Modal open={Boolean(historyOf)} onClose={() => setHistoryOf(null)} title={`${historyOf?.name}: history`} size="lg">
        {history.loading ? <Loading /> : (
          <Table rows={history.data} empty={<Empty icon="History" title="Never issued" />} columns={[
            { key: 'employeeName', label: 'Person' },
            { key: 'assignedAt', label: 'Issued', render: (h) => fmtDate(h.assignedAt) },
            { key: 'returnedAt', label: 'Returned', render: (h) => (h.returnedAt ? fmtDate(h.returnedAt) : <Badge tone="blue">Still with them</Badge>) },
            { key: 'returnCondition', label: 'Condition', render: (h) => (h.returnCondition ? label(h.returnCondition) : '—') },
            { key: 'note', label: 'Note', render: (h) => <span className="text-muted-foreground">{h.note || '—'}</span> },
          ]} />
        )}
      </Modal>
      <ConfirmModal open={Boolean(deleting)} onClose={() => setDeleting(null)} title={`Delete ${deleting?.name}?`} message="Its issue history is deleted too. Prefer marking it retired." danger confirmLabel="Delete" busy={busy === 'del'}
        onConfirm={async () => { const ok = await run('del', () => hr.assets.remove(deleting.id), 'Asset deleted'); if (ok) { setDeleting(null); list.reload(); } }} />
    </Page>
  );
};

export { CAT_ICON };
export default AssetsPage;
