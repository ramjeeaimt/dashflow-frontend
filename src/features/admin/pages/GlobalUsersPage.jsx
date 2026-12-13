import React, { useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import apiClient from '../../../api/client';
import useAuthStore from '../../../store/useAuthStore';
import { Page, Card, Table, Badge, Empty, Loading, Input, Btn, Icon, ConfirmModal, useLoad, errMsg } from '../../hr/ui';
import { PACKAGE_LABELS } from '../../subscription/subscription';

/** Platform view: every company admin (the people who signed up), with their company. */
const GlobalUsersPage = () => {
  const { impersonate } = useAuthStore();
  const list = useLoad(async () => {
    const res = await apiClient.get('/system-company');
    const data = res.data?.data || res.data;
    return Array.isArray(data) ? data : [];
  }, [], []);
  const [q, setQ] = useState('');
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(
    () => (list.data || []).flatMap((c) => (c.admins || []).map((a) => ({ ...a, key: `${c.id}-${a.id}`, company: c }))),
    [list.data],
  );
  const shown = rows.filter((r) => !q || `${r.name} ${r.email} ${r.company.name}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Page title="All admins" subtitle="Company owners and admins across the platform.">
      <Card
        bodyClassName=""
        actions={(
          <div className="relative w-72">
            <Icon name="Search" size={14} className="absolute left-2.5 top-[11px] text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or company…" className="pl-8" />
          </div>
        )}
        title={`${shown.length} admin${shown.length === 1 ? '' : 's'}`}
      >
        {list.loading ? <Loading /> : list.error ? <Empty icon="ShieldAlert" title="Platform admin access required" hint={list.error} /> : (
          <Table
            rowKey="key"
            rows={shown}
            empty={<Empty icon="Users" title="No admins found" />}
            columns={[
              { key: 'name', label: 'Name', render: (r) => <span className="font-medium text-foreground">{r.name || '—'}</span> },
              { key: 'email', label: 'Email' },
              { key: 'company', label: 'Company', render: (r) => r.company.name },
              { key: 'plan', label: 'Package', render: (r) => PACKAGE_LABELS[r.company.plan] || r.company.plan },
              {
                key: 'status', label: 'Status', render: (r) => (
                  r.company.isDeleted ? <Badge>Company deleted</Badge>
                    : r.company.status === 'blocked' ? <Badge tone="red">Company blocked</Badge>
                      : r.isActive === false ? <Badge tone="red">Deactivated</Badge> : <Badge tone="green">Active</Badge>
                ),
              },
              {
                key: 'go', label: '', align: 'right', render: (r) => (
                  <Btn icon="LogIn" disabled={r.isActive === false || r.company.isDeleted || r.company.status === 'blocked'} onClick={() => setTarget(r)}>Sign in as</Btn>
                ),
              },
            ]}
          />
        )}
      </Card>
      <ConfirmModal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        busy={busy}
        title={`Sign in as ${target?.name || target?.email}?`}
        message={`You will see ${target?.company?.name}'s workspace as this admin. Use "Return to admin" in the header to come back. This is recorded in the audit log.`}
        confirmLabel="Sign in"
        onConfirm={() => {
          setBusy(true);
          impersonate(target.id).catch((err) => {
            toast.error(errMsg(err));
            setBusy(false);
          });
        }}
      />
    </Page>
  );
};

export default GlobalUsersPage;
