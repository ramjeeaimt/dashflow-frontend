import React, { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import apiClient from '../../../api/client';
import useAuthStore from '../../../store/useAuthStore';
import {
  Page, Card, Tabs, Stat, Badge, Table, Empty, Loading, Modal, Btn, Field, Input, Select,
  ConfirmModal, Icon, useLoad, errMsg,
} from '../../hr/ui';
import {
  PACKAGES, PACKAGE_LABELS, HISTORY_LABELS, formatEnds, rupees, priceLabel,
} from '../../subscription/subscription';

const today = () => new Date().toISOString().slice(0, 10);

/** Bucket a company for the filter tabs and stats. */
const bucketOf = (c) => {
  if (c.isDeleted) return 'deleted';
  if (c.status === 'blocked') return 'blocked';
  const ph = c.subscription?.phase;
  if (ph === 'expired') return 'ended';
  if (ph === 'grace' || ph === 'ending') return 'ending';
  return c.plan === 'trial' ? 'trial' : 'paying';
};

const PlanCell = ({ c }) => {
  const s = c.subscription || {};
  const tone = s.phase === 'expired' || s.phase === 'grace' ? 'red' : s.phase === 'ending' ? 'amber' : c.plan === 'trial' ? 'gray' : 'green';
  const when =
    s.daysLeft == null ? 'no end date'
      : s.phase === 'expired' ? `ended ${formatEnds(s.endsAt)}`
        : s.phase === 'grace' ? `ended · ${s.graceDaysLeft}d grace`
          : `${s.daysLeft}d left · ${formatEnds(s.endsAt)}`;
  return (
    <div className="flex flex-col gap-0.5">
      <Badge tone={tone}>{PACKAGE_LABELS[c.plan] || c.plan}{s.locked ? ' · read-only' : ''}</Badge>
      <span className="text-[11px] text-muted-foreground">{when}</span>
    </div>
  );
};

const CompanyManagementPage = () => {
  const companies = useLoad(async () => {
    const res = await apiClient.get('/system-company');
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  }, [], []);
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);

  const rows = companies.data || [];
  const counts = useMemo(() => {
    const c = { all: rows.filter((r) => !r.isDeleted).length, requests: 0, trial: 0, paying: 0, ending: 0, ended: 0, blocked: 0, deleted: 0 };
    for (const r of rows) {
      c[bucketOf(r)] += 1;
      if (r.planRequest && !r.isDeleted) c.requests += 1;
    }
    return c;
  }, [rows]);

  const shown = rows.filter((r) => {
    if (tab === 'all' && r.isDeleted) return false;
    if (tab === 'requests' && !(r.planRequest && !r.isDeleted)) return false;
    if (!['all', 'requests'].includes(tab) && bucketOf(r) !== tab) return false;
    const hay = `${r.name} ${r.email} ${(r.admins || []).map((a) => `${a.name} ${a.email}`).join(' ')}`.toLowerCase();
    return !q || hay.includes(q.toLowerCase());
  });
  const open = rows.find((r) => r.id === openId) || null;

  if (companies.error) {
    return (
      <Page title="Companies">
        <Card><Empty icon="ShieldAlert" title="Platform admin access required" hint={companies.error} /></Card>
      </Page>
    );
  }

  return (
    <Page title="Companies" subtitle="Every workspace on the platform: trials, packages, payments and access.">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Stat icon="Building2" label="Workspaces" value={counts.all} />
        <Stat icon="Hourglass" label="On trial" value={counts.trial} tone="blue" />
        <Stat icon="BadgeCheck" label="Paying" value={counts.paying} tone="green" />
        <Stat icon="AlarmClock" label="Ending soon" value={counts.ending} tone="amber" hint="within 5 days or in grace" />
        <Stat icon="Lock" label="Ended" value={counts.ended} tone="red" hint="read-only" />
        <Stat icon="Inbox" label="Requests" value={counts.requests} tone="violet" hint="waiting for payment" />
      </div>

      <Card bodyClassName="">
        <div className="px-4 pt-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { key: 'all', label: 'All' },
              { key: 'requests', label: 'Requests', count: counts.requests },
              { key: 'trial', label: 'Trial' },
              { key: 'paying', label: 'Paying' },
              { key: 'ending', label: 'Ending soon', count: counts.ending },
              { key: 'ended', label: 'Ended' },
              { key: 'blocked', label: 'Blocked' },
              { key: 'deleted', label: 'Deleted' },
            ]}
          />
          <div className="relative w-full lg:w-72 pb-2 lg:pb-0">
            <Icon name="Search" size={14} className="absolute left-2.5 top-[11px] text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or admin…" className="pl-8" />
          </div>
        </div>
        {companies.loading ? <Loading /> : (
          <Table
            rows={shown}
            onRowClick={(r) => setOpenId(r.id)}
            empty={<Empty icon="Building2" title="No companies here" hint="Try another tab or search." />}
            columns={[
              {
                key: 'name', label: 'Company', render: (c) => (
                  <div className="min-w-0">
                    <div className="font-medium text-foreground flex items-center gap-2">
                      {c.name}
                      {c.planRequest && !c.isDeleted && <Badge tone="violet">Wants {PACKAGE_LABELS[c.planRequest.plan]}</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground">{c.email}</div>
                  </div>
                ),
              },
              { key: 'plan', label: 'Package', render: (c) => <PlanCell c={c} /> },
              {
                key: 'emp', label: 'Employees', align: 'right', render: (c) => (
                  <span>{c.activeEmployees}{c.subscription?.maxEmployees != null && <span className="text-muted-foreground"> / {c.subscription.maxEmployees}</span>}</span>
                ),
              },
              { key: 'admins', label: 'Admin', render: (c) => c.admins?.[0] ? <span className="text-xs">{c.admins[0].name || c.admins[0].email}<br /><span className="text-muted-foreground">{c.admins[0].email}</span></span> : '—' },
              {
                key: 'status', label: 'Access', render: (c) => (
                  c.isDeleted ? <Badge>Deleted</Badge> : c.status === 'blocked' ? <Badge tone="red">Blocked</Badge> : <Badge tone="green">Active</Badge>
                ),
              },
              { key: 'createdAt', label: 'Joined', render: (c) => formatEnds(c.createdAt) },
            ]}
          />
        )}
      </Card>

      {open && <CompanyPanel company={open} onClose={() => setOpenId(null)} onChanged={companies.reload} />}
    </Page>
  );
};

const CompanyPanel = ({ company: c, onClose, onChanged }) => {
  const { impersonate } = useAuthStore();
  const s = c.subscription || {};
  const req = c.planRequest;
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(null); // 'block' | 'unblock' | 'delete' | 'restore' | 'end_now' | {impersonate}
  const priceFor = (plan, months) => {
    const p = PACKAGES.find((x) => x.id === plan);
    return p?.monthlyPrice != null ? String(p.monthlyPrice * months) : '';
  };
  const [act, setAct] = useState(() => {
    const plan = req?.plan || (c.plan !== 'trial' ? c.plan : 'business');
    const months = req?.months || 12;
    return { plan, months, amount: priceFor(plan, months), reference: '', paidOn: today(), note: '' };
  });
  const [trialDays, setTrialDays] = useState(15);
  const [endsAt, setEndsAt] = useState((s.endsAt || '').slice(0, 10));
  const setA = (patch) => setAct((prev) => {
    const next = { ...prev, ...patch };
    if (('plan' in patch || 'months' in patch) && !('amount' in patch)) next.amount = priceFor(next.plan, next.months);
    return next;
  });

  const run = async (key, fn, ok) => {
    setBusy(key);
    try {
      await fn();
      toast.success(ok);
      await onChanged();
      setConfirm(null);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(null);
    }
  };
  const sub = (body, ok) => run(body.action, () => apiClient.patch(`/system-company/${c.id}/subscription`, body), ok);

  return (
    <Modal open onClose={onClose} size="2xl" title={c.name} subtitle={`${c.email} · joined ${formatEnds(c.createdAt)} · ${c.userCount} user accounts`}>
      <div className="p-5 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <PlanCell c={c} />
          {c.isDeleted ? <Badge>Deleted</Badge> : c.status === 'blocked' ? <Badge tone="red">Blocked</Badge> : <Badge tone="green">Active</Badge>}
          <span className="text-xs text-muted-foreground">
            {c.activeEmployees} active employees{s.maxEmployees != null ? ` (limit ${s.maxEmployees})` : ''}
          </span>
        </div>

        {req && (
          <div className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-3 text-sm">
            <p className="font-medium text-foreground">
              {req.byName} asked for {PACKAGE_LABELS[req.plan]} · {req.months} month{req.months === 1 ? '' : 's'}
              {priceFor(req.plan, req.months) && ` · ${rupees(priceFor(req.plan, req.months))}`}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">{req.byEmail} · {formatEnds(req.at)}{req.message ? ` · “${req.message}”` : ''}</p>
            <p className="text-xs text-muted-foreground mt-1">The form below is filled in from this request. Activate it once the payment arrives.</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Record payment & activate" subtitle="Renewing the same package adds on from its end date.">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Package">
                <Select value={act.plan} onChange={(e) => setA({ plan: e.target.value })} options={PACKAGES.map((p) => ({ value: p.id, label: `${p.name} · ${priceLabel(p.monthlyPrice)}${p.monthlyPrice != null ? '/mo' : ''}` }))} />
              </Field>
              <Field label="Months">
                <Select value={act.months} onChange={(e) => setA({ months: Number(e.target.value) })} options={[1, 3, 6, 12, 24].map((m) => ({ value: m, label: `${m}` }))} />
              </Field>
              <Field label="Amount received (₹)">
                <Input type="number" min="0" value={act.amount} onChange={(e) => setA({ amount: e.target.value })} />
              </Field>
              <Field label="Paid on">
                <Input type="date" value={act.paidOn} onChange={(e) => setA({ paidOn: e.target.value })} />
              </Field>
              <Field label="Payment reference" className="col-span-2">
                <Input value={act.reference} onChange={(e) => setA({ reference: e.target.value })} placeholder="UTR / UPI ref / invoice no." />
              </Field>
              <Field label="Note (shown to the company)" className="col-span-2">
                <Input value={act.note} onChange={(e) => setA({ note: e.target.value })} placeholder="e.g. Paid by bank transfer" />
              </Field>
            </div>
            <Btn
              variant="primary"
              className="mt-3"
              loading={busy === 'activate'}
              onClick={() => sub({ action: 'activate', ...act, amount: act.amount === '' ? null : Number(act.amount), note: act.note || undefined }, `${PACKAGE_LABELS[act.plan]} activated`)}
            >
              Activate {PACKAGE_LABELS[act.plan]}
            </Btn>
          </Card>

          <div className="space-y-4">
            <Card title="Trial">
              <div className="flex items-end gap-2">
                <Field label="Add days" className="w-28">
                  <Input type="number" min="1" max="365" value={trialDays} onChange={(e) => setTrialDays(e.target.value)} />
                </Field>
                <Btn loading={busy === 'extend_trial'} disabled={c.plan !== 'trial' && s.phase !== 'expired'} onClick={() => sub({ action: 'extend_trial', days: Number(trialDays) }, 'Trial extended')}>
                  Extend trial
                </Btn>
              </div>
              {c.plan !== 'trial' && s.phase !== 'expired' && <p className="text-[11px] text-muted-foreground mt-1.5">On a paid package: extend the package instead.</p>}
            </Card>
            <Card title="End date">
              <div className="flex flex-wrap items-end gap-2">
                <Field label={`Current ${PACKAGE_LABELS[c.plan] || c.plan} ends`} className="w-44">
                  <Input type="date" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
                </Field>
                <Btn loading={busy === 'set_end'} disabled={!endsAt} onClick={() => sub({ action: 'set_end', endsAt: `${endsAt}T23:59:59` }, 'End date changed')}>Save date</Btn>
                <Btn variant="ghost" onClick={() => setConfirm('end_now')}>End today</Btn>
              </div>
            </Card>
          </div>
        </div>

        <Card title="Admins" subtitle="Sign in as an admin to help with setup. It is recorded in the audit log." bodyClassName="">
          <Table
            rows={c.admins || []}
            empty={<Empty icon="UserX" title="No admin account found" />}
            columns={[
              { key: 'name', label: 'Name', render: (a) => a.name || '—' },
              { key: 'email', label: 'Email' },
              { key: 'isActive', label: 'Status', render: (a) => (a.isActive === false ? <Badge tone="red">Deactivated</Badge> : <Badge tone="green">Active</Badge>) },
              {
                key: 'go', label: '', align: 'right', render: (a) => (
                  <Btn icon="LogIn" disabled={a.isActive === false || c.isDeleted || c.status === 'blocked'} onClick={() => setConfirm({ impersonate: a })}>Sign in as</Btn>
                ),
              },
            ]}
          />
        </Card>

        <Card title="History" bodyClassName="">
          <Table
            rows={c.planHistory || []}
            empty={<Empty icon="Receipt" title="No changes yet" />}
            columns={[
              { key: 'at', label: 'Date', render: (r) => formatEnds(r.at) },
              { key: 'action', label: 'What', render: (r) => HISTORY_LABELS[r.action] || r.action },
              { key: 'plan', label: 'Package', render: (r) => `${PACKAGE_LABELS[r.plan] || r.plan || '—'}${r.months ? ` · ${r.months} mo` : r.days ? ` · +${r.days}d` : ''}` },
              { key: 'amount', label: 'Amount', align: 'right', render: (r) => (r.amount != null ? rupees(r.amount) : '—') },
              { key: 'reference', label: 'Reference', render: (r) => r.reference || '—' },
              { key: 'endsAt', label: 'Runs until', render: (r) => (r.endsAt ? formatEnds(r.endsAt) : '—') },
              { key: 'by', label: 'By', render: (r) => <span className="text-xs text-muted-foreground">{r.by}</span> },
            ]}
          />
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
          <p className="text-xs text-muted-foreground">Blocking signs everyone in this company out. Deleting hides it; it can be restored.</p>
          <div className="flex gap-2">
            {c.status === 'blocked'
              ? <Btn icon="CheckCircle" onClick={() => setConfirm('unblock')}>Unblock</Btn>
              : <Btn icon="Ban" variant="danger" onClick={() => setConfirm('block')}>Block</Btn>}
            {c.isDeleted
              ? <Btn icon="RotateCcw" onClick={() => setConfirm('restore')}>Restore</Btn>
              : <Btn icon="Trash2" variant="danger" onClick={() => setConfirm('delete')}>Delete</Btn>}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        busy={Boolean(busy)}
        danger={['block', 'delete', 'end_now'].includes(confirm)}
        title={
          confirm?.impersonate ? `Sign in as ${confirm.impersonate.name || confirm.impersonate.email}?`
            : { block: `Block ${c.name}?`, unblock: `Unblock ${c.name}?`, delete: `Delete ${c.name}?`, restore: `Restore ${c.name}?`, end_now: 'End the package today?' }[confirm] || ''
        }
        message={
          confirm?.impersonate ? 'You will see the app exactly as they do. Use "Return to admin" in the header to come back.'
            : {
              block: 'Everyone in this company will be signed out and cannot sign in until you unblock it.',
              unblock: 'People in this company can sign in again.',
              delete: 'The company is hidden and nobody can sign in. You can restore it from the Deleted tab.',
              restore: 'The company comes back with all its data.',
              end_now: `The ${PACKAGE_LABELS[c.plan] || c.plan} ends today. After the grace days the workspace becomes read-only.`,
            }[confirm] || ''
        }
        confirmLabel={confirm?.impersonate ? 'Sign in' : { block: 'Block', unblock: 'Unblock', delete: 'Delete', restore: 'Restore', end_now: 'End today' }[confirm]}
        onConfirm={() => {
          if (confirm?.impersonate) {
            setBusy('imp');
            impersonate(confirm.impersonate.id).catch((err) => {
              toast.error(errMsg(err));
              setBusy(null);
            });
            return;
          }
          if (confirm === 'end_now') return sub({ action: 'end_now' }, 'Ended today');
          const path = { block: 'block', unblock: 'unblock', restore: 'restore' }[confirm];
          if (path) return run(confirm, () => apiClient.patch(`/system-company/${c.id}/${path}`), `${c.name}: ${confirm === 'block' ? 'blocked' : confirm === 'unblock' ? 'unblocked' : 'restored'}`);
          return run('delete', () => apiClient.delete(`/system-company/${c.id}`), `${c.name} deleted`);
        }}
      />
    </Modal>
  );
};

export default CompanyManagementPage;
