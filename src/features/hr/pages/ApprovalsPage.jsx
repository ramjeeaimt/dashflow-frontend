import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import apiClient from '../../../api/client';
import { API_ENDPOINTS } from '../../../api/endpoints';
import hr from '../../../services/hr.service';
import OrgChart from '../components/OrgChart';
import {
  Badge, Btn, Card, DecisionModal, Empty, Loading, Page, Person, Stat, Table, Tabs,
  fmtDateTime, label, useAction, useHrRole, useLoad,
} from '../ui';

const KIND = {
  leave: { label: 'Leave', icon: 'CalendarDays', tone: 'blue' },
  regularization: { label: 'Attendance fix', icon: 'Clock3', tone: 'violet' },
  comp_off: { label: 'Comp-off', icon: 'CalendarPlus', tone: 'green' },
  overtime: { label: 'Overtime', icon: 'Timer', tone: 'amber' },
  claim: { label: 'Expense claim', icon: 'Receipt', tone: 'primary' },
  loan: { label: 'Loan / advance', icon: 'HandCoins', tone: 'red' },
};

const TODAY_LABEL = { on_leave: ['On leave', 'blue'], not_in: ['Not in yet', 'gray'], checked_out: ['Checked out', 'gray'], present: ['In', 'green'], late: ['Late', 'amber'], wfh: ['WFH', 'violet'] };

/** Approvals inbox for HR (whole company) and managers (their reports). */
const ApprovalsPage = () => {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'inbox';
  const setTab = (t) => setParams(t === 'inbox' ? {} : { tab: t }, { replace: true });
  const role = useHrRole();
  const inbox = useLoad(() => hr.team.approvals(), [], { items: [] });
  const team = useLoad(() => (tab === 'team' ? hr.team.mine() : Promise.resolve(null)), [tab], null);
  const org = useLoad(() => (tab === 'org' ? hr.team.orgChart() : Promise.resolve([])), [tab], []);
  const [kind, setKind] = useState('');
  const [deciding, setDeciding] = useState(null);
  const [busy, run] = useAction();
  const items = inbox.data?.items || [];
  const shown = kind ? items.filter((i) => i.kind === kind) : items;
  const counts = useMemo(() => items.reduce((m, i) => ({ ...m, [i.kind]: (m[i.kind] || 0) + 1 }), {}), [items]);

  const decide = async (note) => {
    const { item, decision } = deciding;
    // HR gives the final word on leave through the leave endpoint
    const fn = item.kind === 'leave' && inbox.data?.isHr
      ? () => apiClient.patch(API_ENDPOINTS.LEAVES.UPDATE_STATUS(item.id), { status: decision === 'approve' ? 'APPROVED' : 'REJECTED', adminComment: note || undefined })
      : () => hr.team.decide(item.kind, item.id, { decision, note: note || undefined });
    const ok = await run('decide', fn, decision === 'approve' ? 'Approved' : 'Rejected');
    if (ok) { setDeciding(null); inbox.reload(); }
  };

  return (
    <Page title="Approvals" subtitle={inbox.data?.isHr ? 'Everything waiting for a decision across the company.' : 'Requests from the people who report to you.'}>
      <Tabs value={tab} onChange={setTab} tabs={[
        { key: 'inbox', label: 'Waiting for me', icon: 'Inbox', count: items.length },
        (role?.isManager || role?.isHr) && { key: 'team', label: 'My team', icon: 'Users' },
        { key: 'org', label: 'Org chart', icon: 'Network' },
      ]} />

      {tab === 'inbox' && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {Object.entries(KIND).map(([k, v]) => (
              <button key={k} type="button" onClick={() => setKind(kind === k ? '' : k)} className={`text-left rounded-xl ${kind === k ? 'ring-2 ring-primary' : ''}`}>
                <Stat icon={v.icon} label={v.label} value={counts[k] || 0} tone={v.tone} />
              </button>
            ))}
          </div>
          <Card bodyClassName="p-0" title={kind ? KIND[kind].label : 'All requests'} actions={kind && <Btn variant="ghost" onClick={() => setKind('')}>Show all</Btn>}>
            {inbox.loading ? <Loading /> : (
              <Table
                rows={shown}
                rowKey="id"
                empty={<Empty icon="CheckCheck" title="All caught up" hint={inbox.data?.isHr ? 'Nothing is waiting for HR.' : 'Nothing from your team needs a decision.'} />}
                columns={[
                  { key: 'who', label: 'Employee', render: (i) => <Person name={i.employeeName} sub={i.employeeCode} /> },
                  { key: 'kind', label: 'Type', render: (i) => <Badge tone={KIND[i.kind]?.tone}>{KIND[i.kind]?.label || label(i.kind)}</Badge> },
                  { key: 'title', label: 'Request', render: (i) => (
                    <div className="min-w-[220px]">
                      <div className="text-sm font-medium">{i.title}</div>
                      <div className="text-xs text-muted-foreground line-clamp-2">{i.detail}</div>
                      {i.kind === 'leave' && i.managerStatus && (
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          Manager: <Badge tone={i.managerStatus === 'approved' ? 'green' : 'amber'}>{i.managerStatus === 'approved' ? `approved by ${i.managerName}` : 'waiting'}</Badge>
                        </div>
                      )}
                      {i.attachmentUrl && <a href={i.attachmentUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">View receipt</a>}
                    </div>
                  ) },
                  { key: 'createdAt', label: 'Asked', render: (i) => <span className="text-xs text-muted-foreground whitespace-nowrap">{fmtDateTime(i.createdAt)}</span> },
                  { key: 'act', label: '', align: 'right', render: (i) => (
                    <div className="flex justify-end gap-1.5">
                      <Btn variant="outline" icon="X" onClick={() => setDeciding({ item: i, decision: 'reject' })}>Reject</Btn>
                      <Btn variant="primary" icon="Check" onClick={() => setDeciding({ item: i, decision: 'approve' })}>Approve</Btn>
                    </div>
                  ) },
                ]}
              />
            )}
          </Card>
        </>
      )}

      {tab === 'team' && (
        <Card title="My team today" bodyClassName="p-0">
          {team.loading ? <Loading /> : (
            <>
              {team.data?.manager && (
                <div className="px-4 py-3 border-b border-border text-sm text-muted-foreground flex items-center gap-2">
                  You report to <Person name={team.data.manager.name} sub={team.data.manager.designation} />
                </div>
              )}
              <Table
                rows={team.data?.reports || []}
                empty={<Empty icon="Users" title="No direct reports" hint="When HR sets you as someone's reporting manager, they show up here." />}
                columns={[
                  { key: 'name', label: 'Name', render: (p) => <Person name={p.name} sub={[p.designation, p.department].filter(Boolean).join(' · ')} /> },
                  { key: 'today', label: 'Today', render: (p) => { const [t, tone] = TODAY_LABEL[p.today] || [label(p.today), 'gray']; return <Badge tone={tone}>{t}</Badge>; } },
                  { key: 'checkInTime', label: 'Checked in', render: (p) => (p.checkInTime ? String(p.checkInTime).slice(0, 5) : '—') },
                ]}
              />
            </>
          )}
        </Card>
      )}

      {tab === 'org' && <Card><OrgChart people={org.data} loading={org.loading} /></Card>}

      <DecisionModal
        open={Boolean(deciding)}
        decision={deciding?.decision}
        title={deciding ? `${deciding.decision === 'approve' ? 'Approve' : 'Reject'}: ${deciding.item.title}` : ''}
        extra={deciding && (
          <div className="text-sm rounded-md bg-muted/50 px-3 py-2">
            <div className="font-medium">{deciding.item.employeeName}</div>
            <div className="text-muted-foreground">{deciding.item.detail}</div>
            {deciding.item.kind === 'leave' && !inbox.data?.isHr && <div className="mt-1 text-xs">After you approve, HR gives the final approval.</div>}
          </div>
        )}
        busy={busy === 'decide'}
        onClose={() => setDeciding(null)}
        onConfirm={decide}
      />
    </Page>
  );
};

export const OrgChartPage = () => {
  const org = useLoad(() => hr.team.orgChart(), [], []);
  return (
    <Page title="Org chart" subtitle="Who reports to whom.">
      <Card><OrgChart people={org.data} loading={org.loading} /></Card>
    </Page>
  );
};

export default ApprovalsPage;
