import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import hr from '../../../services/hr.service';
import {
  Badge, Btn, Card, ConfirmModal, EmployeeMultiSelect, Empty, Field, Input, Loading, Modal, Page, Table, Tabs, Toggle,
  useAction, useLoad,
} from '../ui';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const mondayOf = (d) => { const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); x.setHours(0, 0, 0, 0); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const BLANK = { name: '', startTime: '09:00', endTime: '18:00', graceMinutes: 15, breakMinutes: 60, color: '#0ea5e9', isDefault: false };

const ShiftModal = ({ open, onClose, initial, onSaved }) => {
  const [form, setForm] = useState(BLANK);
  const [busy, run] = useAction();
  useEffect(() => { if (open) setForm(initial?.id ? { ...BLANK, ...initial } : BLANK); }, [open, initial]);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const save = async () => {
    const body = { name: form.name, startTime: form.startTime, endTime: form.endTime, graceMinutes: Number(form.graceMinutes) || 0, breakMinutes: Number(form.breakMinutes) || 0, color: form.color, isDefault: form.isDefault };
    const ok = await run('s', () => (initial?.id ? hr.attendance.updateShift(initial.id, body) : hr.attendance.createShift(body)), 'Shift saved');
    if (ok) { onSaved(); onClose(); }
  };
  return (
    <Modal open={open} onClose={onClose} title={initial?.id ? `Edit ${initial.name}` : 'New shift'}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" loading={busy === 's'} onClick={save} disabled={!form.name}>Save</Btn></>}>
      <div className="p-5 grid grid-cols-2 gap-4">
        <Field label="Name" className="col-span-2"><Input value={form.name} onChange={set('name')} placeholder="General / Morning / Night" /></Field>
        <Field label="Starts"><Input type="time" value={form.startTime} onChange={set('startTime')} /></Field>
        <Field label="Ends"><Input type="time" value={form.endTime} onChange={set('endTime')} /></Field>
        <Field label="Grace (minutes)" hint="Late after this"><Input type="number" min="0" value={form.graceMinutes} onChange={set('graceMinutes')} /></Field>
        <Field label="Break (minutes)"><Input type="number" min="0" value={form.breakMinutes} onChange={set('breakMinutes')} /></Field>
        <Field label="Colour"><input type="color" value={form.color} onChange={set('color')} className="h-9 w-14 rounded-md border border-border bg-card" /></Field>
        <div className="pt-5"><Toggle checked={form.isDefault} onChange={set('isDefault')} label="Default shift" /></div>
        {initial?.id && <p className="col-span-2 text-xs text-muted-foreground">Changing times updates everyone on this shift.</p>}
      </div>
    </Modal>
  );
};

const AssignModal = ({ shift, onClose, onSaved }) => {
  const [ids, setIds] = useState([]);
  const [busy, run] = useAction();
  if (!shift) return null;
  const save = async () => {
    const r = await run('a', () => hr.attendance.assignShift(shift.id, ids));
    if (r) { toast.success(`${r.updated} employee(s) moved to ${shift.name}`); onSaved(); onClose(); }
  };
  return (
    <Modal open onClose={onClose} title={`Assign people to ${shift.name}`} subtitle={`${shift.startTime}–${shift.endTime}. Their check-in late rule follows this shift.`}
      footer={<><Btn onClick={onClose}>Cancel</Btn><Btn variant="primary" loading={busy === 'a'} onClick={save} disabled={!ids.length}>Assign {ids.length || ''}</Btn></>}>
      <div className="p-5"><EmployeeMultiSelect value={ids} onChange={setIds} /></div>
    </Modal>
  );
};

const Roster = () => {
  const [week, setWeek] = useState(() => mondayOf(new Date()));
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);
  const from = iso(days[0]);
  const to = iso(days[6]);
  const roster = useLoad(() => hr.attendance.roster(from, to), [from, to], null);
  const [draft, setDraft] = useState({});
  const [busy, run] = useAction();
  useEffect(() => setDraft({}), [from]);
  if (roster.loading && !roster.data) return <Loading />;
  const data = roster.data || { shifts: [], employees: [], entries: [] };
  const entryOf = (eid, date) => {
    const k = `${eid}|${date}`;
    if (k in draft) return draft[k];
    const e = data.entries.find((x) => x.employeeId === eid && x.date === date);
    return e ? (e.shiftId || 'off') : '';
  };
  const shiftById = (sid) => data.shifts.find((s) => s.id === sid);
  const changed = Object.keys(draft).length;
  const save = async () => {
    const cells = Object.entries(draft).map(([k, v]) => { const [employeeId, date] = k.split('|'); return { employeeId, date, shiftId: v || null }; });
    const ok = await run('save', () => hr.attendance.saveRoster(cells), 'Roster saved');
    if (ok) { setDraft({}); roster.reload(); }
  };
  return (
    <Card
      bodyClassName="p-0"
      title="Weekly roster"
      subtitle="Blank cells follow the person's regular shift. Pick another shift or a day off to override one day."
      actions={(
        <>
          <Btn variant="ghost" icon="ChevronLeft" aria-label="Previous week" onClick={() => setWeek(addDays(week, -7))} />
          <span className="text-sm font-medium">{days[0].toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – {days[6].toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          <Btn variant="ghost" icon="ChevronRight" aria-label="Next week" onClick={() => setWeek(addDays(week, 7))} />
          <Btn variant="primary" icon="Save" loading={busy === 'save'} disabled={!changed} onClick={save}>Save{changed ? ` (${changed})` : ''}</Btn>
        </>
      )}
    >
      {!data.shifts.length ? <Empty icon="Clock" title="Create a shift first" /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground border-b border-border">
                <th className="text-left px-4 py-2 font-medium sticky left-0 bg-card">Employee</th>
                {days.map((d) => <th key={iso(d)} className={`px-2 py-2 font-medium text-center ${[0, 6].includes(d.getDay()) ? 'bg-muted/40' : ''}`}>{d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.employees.map((e) => {
                const regular = shiftById(e.shiftId);
                return (
                  <tr key={e.id}>
                    <td className="px-4 py-2 sticky left-0 bg-card">
                      <div className="font-medium truncate max-w-[180px]">{e.name}</div>
                      <div className="text-[11px] text-muted-foreground">{regular ? `${regular.name} ${regular.startTime}` : 'No regular shift'}</div>
                    </td>
                    {days.map((d) => {
                      const date = iso(d);
                      const v = entryOf(e.id, date);
                      const s = v && v !== 'off' ? shiftById(v) : null;
                      const dirty = `${e.id}|${date}` in draft;
                      return (
                        <td key={date} className={`px-1 py-1.5 text-center ${[0, 6].includes(d.getDay()) ? 'bg-muted/40' : ''}`}>
                          <select
                            aria-label={`${e.name} ${date}`}
                            value={v}
                            onChange={(ev) => setDraft((x) => ({ ...x, [`${e.id}|${date}`]: ev.target.value }))}
                            className={`w-full min-w-[84px] h-8 px-1 rounded-md border text-xs bg-card ${dirty ? 'border-primary' : 'border-border'} ${v === 'off' ? 'text-muted-foreground' : ''}`}
                            style={s ? { borderLeft: `4px solid ${s.color}` } : undefined}
                          >
                            <option value="">{regular ? `· ${regular.name}` : '—'}</option>
                            {data.shifts.map((sh) => <option key={sh.id} value={sh.id}>{sh.name}</option>)}
                            <option value="off">Day off</option>
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
};

const ShiftsPage = () => {
  const [tab, setTab] = useState('shifts');
  const shifts = useLoad(() => hr.attendance.shifts(), [], []);
  const [editing, setEditing] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, run] = useAction();
  return (
    <Page title="Shifts & roster" subtitle="Working hours per shift, who works which shift, and day-by-day overrides." actions={tab === 'shifts' && <Btn variant="primary" icon="Plus" onClick={() => setEditing({})}>New shift</Btn>}>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'shifts', label: 'Shifts', icon: 'Clock' }, { key: 'roster', label: 'Roster', icon: 'CalendarRange' }]} />
      {tab === 'shifts' && (
        <Card bodyClassName="p-0">
          {shifts.loading ? <Loading /> : (
            <Table rows={shifts.data} empty={<Empty icon="Clock" title="No shifts yet" hint="Create shifts such as General 09:30–18:30 or Night 21:00–06:00." action={<Btn variant="primary" icon="Plus" onClick={() => setEditing({})}>New shift</Btn>} />} columns={[
              { key: 'name', label: 'Shift', render: (s) => <span className="inline-flex items-center gap-2 font-medium"><span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />{s.name}{s.isDefault && <Badge tone="primary">Default</Badge>}</span> },
              { key: 'time', label: 'Hours', render: (s) => `${s.startTime} – ${s.endTime}` },
              { key: 'graceMinutes', label: 'Grace', render: (s) => `${s.graceMinutes} min` },
              { key: 'breakMinutes', label: 'Break', render: (s) => `${s.breakMinutes} min` },
              { key: 'employeeCount', label: 'People', align: 'right' },
              { key: 'act', label: '', align: 'right', render: (s) => (
                <div className="flex justify-end gap-1">
                  <Btn icon="UserPlus" onClick={() => setAssigning(s)}>Assign</Btn>
                  <Btn variant="ghost" icon="Pencil" aria-label="Edit" onClick={() => setEditing(s)} />
                  <Btn variant="ghost" icon="Trash2" aria-label="Delete" onClick={() => setDeleting(s)} />
                </div>
              ) },
            ]} />
          )}
        </Card>
      )}
      {tab === 'roster' && <Roster />}
      <ShiftModal open={Boolean(editing)} initial={editing} onClose={() => setEditing(null)} onSaved={shifts.reload} />
      <AssignModal shift={assigning} onClose={() => setAssigning(null)} onSaved={shifts.reload} />
      <ConfirmModal open={Boolean(deleting)} onClose={() => setDeleting(null)} title={`Delete ${deleting?.name}?`} message="People must be moved to another shift first." danger confirmLabel="Delete" busy={busy === 'd'}
        onConfirm={async () => { const ok = await run('d', () => hr.attendance.deleteShift(deleting.id), 'Shift deleted'); if (ok) { setDeleting(null); shifts.reload(); } }} />
    </Page>
  );
};

export default ShiftsPage;
