import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import hr from '../../../services/hr.service';
import {
  Badge, Btn, Card, Empty, Field, Input, Loading, Page, Stat, Table, downloadText, fmtDate, label, money, useLoad,
} from '../ui';

const PRIMARY = 'var(--color-primary)';
const SECOND = '#f43f5e';
const axis = { fontSize: 11, fill: 'var(--color-muted-foreground)' };
const tooltipStyle = { contentStyle: { background: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 8, fontSize: 12 } };
const monthLabel = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
const iso = (d) => d.toISOString().slice(0, 10);

const Breakdown = ({ title, rows, total }) => (
  <Card title={title}>
    {!rows?.length ? <p className="text-sm text-muted-foreground">No data</p> : (
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.label} className="text-sm">
            <div className="flex justify-between gap-2"><span className="truncate">{label(r.label)}</span><span className="tabular-nums text-muted-foreground">{r.count}{total ? ` · ${Math.round((r.count / total) * 100)}%` : ''}</span></div>
            <div className="h-1.5 mt-1 bg-muted rounded-full overflow-hidden"><div className="h-full rounded-full bg-primary" style={{ width: `${total ? (r.count / total) * 100 : 0}%` }} /></div>
          </li>
        ))}
      </ul>
    )}
  </Card>
);

const toCsv = (rows) => rows.map((r) => r.map((v) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(',')).join('\n');

const ReportsPage = () => {
  const today = new Date();
  const [range, setRange] = useState({ from: iso(new Date(today.getFullYear(), today.getMonth() - 11, 1)), to: iso(today) });
  const r = useLoad(() => hr.reports.summary(range.from, range.to), [range.from, range.to], null);
  const d = r.data;

  const exportCsv = () => {
    const lines = [
      ['Period', `${d.period.from} to ${d.period.to}`],
      ['Active headcount', d.headcount.active], ['Joiners', d.joiners], ['Leavers', d.leavers], ['Attrition %', d.attritionRate],
      [],
      ['Month', 'Headcount', 'Joiners', 'Leavers'], ...d.trend.map((t) => [t.month, t.headcount, t.joiners, t.leavers]),
      [],
      ['Department', 'Headcount'], ...d.byDepartment.map((x) => [x.label, x.count]),
    ];
    if (d.payrollCost) lines.push([], [`Payroll ${d.payrollCost.month}/${d.payrollCost.year}`, 'People', 'Gross', 'Net', 'Employer PF+ESI'], ...d.payrollCost.byDepartment.map((x) => [x.label, x.count, x.gross, x.net, x.employerContribution]));
    downloadText(toCsv(lines), `hr-report-${d.period.from}-to-${d.period.to}.csv`);
  };

  return (
    <Page title="HR reports" subtitle="Headcount, hiring and attrition, workforce mix, payroll cost and leave liability."
      actions={(
        <>
          <Field label="From"><Input type="date" value={range.from} max={range.to} onChange={(e) => setRange((prev) => ({ ...prev, from: e.target.value }))} /></Field>
          <Field label="To"><Input type="date" value={range.to} min={range.from} onChange={(e) => setRange((prev) => ({ ...prev, to: e.target.value }))} /></Field>
          <div className="self-end"><Btn icon="Download" disabled={!d} onClick={exportCsv}>Export</Btn></div>
        </>
      )}>
      {r.loading && !d ? <Loading /> : r.error ? <Card><Empty icon="AlertTriangle" title="Could not load the report" hint={r.error} /></Card> : d && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat icon="Users" label="Active employees" value={d.headcount.active} hint={`${d.headcount.start} → ${d.headcount.end} in period`} />
            <Stat icon="UserPlus" label="Joiners" value={d.joiners} tone="green" />
            <Stat icon="UserMinus" label="Leavers" value={d.leavers} tone="red" />
            <Stat icon="TrendingDown" label="Attrition" value={`${d.attritionRate}%`} hint="Leavers ÷ average headcount" tone="amber" />
            <Stat icon="CalendarClock" label="Leave liability" value={money(d.leaveLiability.amount)} hint={`${d.leaveLiability.days} encashable days`} tone="violet" />
          </div>

          <div className="grid lg:grid-cols-2 gap-4">
            <Card title="Headcount">
              <div className="h-60">
                <ResponsiveContainer>
                  <LineChart data={d.trend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tickFormatter={monthLabel} tick={axis} />
                    <YAxis allowDecimals={false} tick={axis} />
                    <Tooltip labelFormatter={monthLabel} {...tooltipStyle} />
                    <Line type="monotone" dataKey="headcount" name="Headcount" stroke={PRIMARY} strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card title="Joiners and leavers">
              <div className="h-60">
                <ResponsiveContainer>
                  <BarChart data={d.trend} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="month" tickFormatter={monthLabel} tick={axis} />
                    <YAxis allowDecimals={false} tick={axis} />
                    <Tooltip labelFormatter={monthLabel} {...tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="joiners" name="Joiners" fill={PRIMARY} radius={[3, 3, 0, 0]} />
                    <Bar dataKey="leavers" name="Leavers" fill={SECOND} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Breakdown title="By department" rows={d.byDepartment} total={d.headcount.active} />
            <Breakdown title="By tenure" rows={d.byTenure} total={d.headcount.active} />
            <Breakdown title="By gender" rows={d.byGender} total={d.headcount.active} />
            <Breakdown title="By employment type" rows={d.byEmploymentType} total={d.headcount.active} />
            <Breakdown title="By work mode" rows={d.byWorkMode} total={d.headcount.active} />
            <Breakdown title="Why people left" rows={d.exitReasons} total={d.leavers} />
          </div>

          <Card bodyClassName="p-0" title={d.payrollCost ? `Payroll cost: ${new Date(d.payrollCost.year, d.payrollCost.month - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}` : 'Payroll cost'} subtitle={d.payrollCost ? `${money(d.payrollCost.total)} net paid` : undefined}>
            <Table rows={d.payrollCost?.byDepartment} rowKey="label" empty={<Empty icon="Wallet" title="No payroll generated yet" />} columns={[
              { key: 'label', label: 'Department' },
              { key: 'count', label: 'People', align: 'right' },
              { key: 'gross', label: 'Gross', align: 'right', render: (x) => money(x.gross) },
              { key: 'employerContribution', label: 'Employer PF + ESI', align: 'right', render: (x) => money(x.employerContribution) },
              { key: 'net', label: 'Net paid', align: 'right', render: (x) => money(x.net) },
            ]} />
          </Card>

          <div className="grid lg:grid-cols-2 gap-4">
            <Card bodyClassName="p-0" title="Confirmations due" subtitle="Probation ending in the next 30 days or overdue">
              <Table rows={d.confirmationsDue} empty={<Empty icon="BadgeCheck" title="None due" />} columns={[
                { key: 'name', label: 'Employee', render: (x) => <Link className="text-primary hover:underline" to={`/hr/people/${x.id}?tab=employment`}>{x.name}</Link> },
                { key: 'probationEndDate', label: 'Probation ends', render: (x) => <span>{fmtDate(x.probationEndDate)} {x.overdue && <Badge tone="red">Overdue</Badge>}</span> },
              ]} />
            </Card>
            <Card bodyClassName="p-0" title="Work anniversaries" subtitle="Next 30 days">
              <Table rows={d.anniversaries} empty={<Empty icon="Cake" title="None coming up" />} columns={[
                { key: 'name', label: 'Employee' },
                { key: 'date', label: 'Date', render: (x) => fmtDate(x.date) },
                { key: 'years', label: 'Years', align: 'right' },
              ]} />
            </Card>
          </div>
        </>
      )}
    </Page>
  );
};

export default ReportsPage;
