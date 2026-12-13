import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { toast } from 'react-hot-toast';
import apiClient from '../../../api/client';
import useAuthStore from '../../../store/useAuthStore';
import { isAdminUser } from '../../../config/roles';
import {
  Page, Card, Badge, Table, Loading, Empty, Modal, Btn, Field, Select, Textarea, errMsg,
} from '../../hr/ui';
import useSubscription, { refreshSubscription } from '../useSubscription';
import {
  PACKAGES, PACKAGE_POINTS, PACKAGE_LABELS, HISTORY_LABELS, formatEnds, rupees, priceLabel,
} from '../subscription';

const MONTH_OPTIONS = [1, 3, 6, 12].map((m) => ({ value: m, label: `${m} month${m === 1 ? '' : 's'}` }));

const SubscriptionPage = () => {
  const { user } = useAuthStore();
  const sub = useSubscription(user?.company?.id);
  const isAdmin = isAdminUser(user);
  const [requesting, setRequesting] = useState(null); // package id
  const [months, setMonths] = useState(12);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const plans = sub?.plans?.length ? sub.plans : PACKAGES;
  const openRequest = (id) => {
    setRequesting(id);
    setMonths(12);
    setMessage('');
  };

  const sendRequest = async () => {
    setBusy(true);
    try {
      await apiClient.post('/system-company/me/subscription/request', { plan: requesting, months, message });
      await refreshSubscription();
      toast.success('Request sent. We will activate it once payment is received.');
      setRequesting(null);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const cancelRequest = async () => {
    setBusy(true);
    try {
      await apiClient.delete('/system-company/me/subscription/request');
      await refreshSubscription();
      toast.success('Request cancelled');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (!sub) {
    return (
      <Page title="Subscription" wide={false}>
        <Loading />
      </Page>
    );
  }

  const onTrial = sub.plan === 'trial';
  const name = PACKAGE_LABELS[sub.plan] || sub.planName;
  const tone =
    sub.phase === 'expired' || sub.phase === 'grace'
      ? 'border-error/30 bg-error/5'
      : sub.phase === 'ending'
        ? 'border-warning/30 bg-warning/5'
        : 'border-border bg-card';
  const headline =
    sub.daysLeft == null
      ? 'No end date'
      : sub.phase === 'expired'
        ? 'Ended'
        : sub.phase === 'grace'
          ? `Ended · ${sub.graceDaysLeft} day${sub.graceDaysLeft === 1 ? '' : 's'} of grace left`
          : `${sub.daysLeft} day${sub.daysLeft === 1 ? '' : 's'} left`;
  const detail =
    sub.phase === 'expired'
      ? sub.locked
        ? `${name} ended on ${formatEnds(sub.endsAt)}. The workspace is read-only: everyone can still sign in and see their data, but nothing can be changed until a package is active.`
        : `${name} ended on ${formatEnds(sub.endsAt)}.`
      : sub.phase === 'grace'
        ? `${name} ended on ${formatEnds(sub.endsAt)}. Everything still works until ${formatEnds(sub.graceEndsAt)}, then the workspace becomes read-only.`
        : sub.endsAt
          ? `${name} ${onTrial ? 'ends' : 'is active until'} ${formatEnds(sub.endsAt)}.`
          : `${name} has no end date.`;
  const limit = sub.maxEmployees;
  const used = sub.activeEmployees ?? 0;
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const history = sub.history || [];
  const req = sub.request;

  return (
    <Page
      title="Subscription"
      subtitle={`Every workspace starts with a ${sub.trialDays}-day free trial. Billing is manual: pay us by bank transfer or UPI, and we turn your package on.`}
      wide={false}
    >
      <section className={`rounded-xl border px-4 py-4 ${tone}`}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{name}</p>
            <p className="text-2xl font-semibold tracking-tight mt-1 tabular-nums text-foreground">{headline}</p>
            <p className="text-sm mt-1 text-muted-foreground max-w-2xl">{detail}</p>
            {sub.note && <p className="text-xs mt-2 text-muted-foreground">Note from us: {sub.note}</p>}
          </div>
          <div className="text-right shrink-0">
            <p className="text-xs text-muted-foreground">Active employees</p>
            <p className="text-lg font-semibold text-foreground tabular-nums">
              {used}
              {limit != null && <span className="text-muted-foreground font-normal"> / {limit}</span>}
            </p>
            {limit != null && (
              <div className="w-40 h-1.5 rounded-full bg-muted overflow-hidden mt-1 ml-auto">
                <div className={`h-full ${pct >= 100 ? 'bg-error' : pct >= 80 ? 'bg-warning' : 'bg-success'}`} style={{ width: `${pct}%` }} />
              </div>
            )}
          </div>
        </div>
      </section>

      {req && (
        <Card
          title="Request waiting for payment"
          subtitle={`${PACKAGE_LABELS[req.plan]} for ${req.months} month${req.months === 1 ? '' : 's'} · asked by ${req.byName} on ${formatEnds(req.at)}`}
          actions={isAdmin && <Btn variant="ghost" loading={busy} onClick={cancelRequest}>Cancel request</Btn>}
        >
          <p className="text-sm text-muted-foreground">
            We have been told about it. Pay the amount below and share the payment reference with us; we will activate the package and you will see it here.
            {(() => {
              const p = plans.find((x) => x.id === req.plan);
              return p?.monthlyPrice ? ` Amount: ${rupees(p.monthlyPrice * req.months)}.` : ' We will send you a quote.';
            })()}
          </p>
          {req.message && <p className="text-xs text-muted-foreground mt-2">Your message: {req.message}</p>}
        </Card>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-foreground">Packages</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {plans.map((pack) => {
            const current = sub.plan === pack.id;
            const tooSmall = pack.maxEmployees != null && used > pack.maxEmployees;
            return (
              <div key={pack.id} className={`bg-card border rounded-xl p-4 flex flex-col ${current ? 'border-primary' : 'border-border'}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{pack.name}</h3>
                  {current && <Badge tone="primary">Current</Badge>}
                </div>
                <p className="text-xl font-semibold text-foreground mt-2 tabular-nums">{priceLabel(pack.monthlyPrice)}</p>
                <p className="text-xs text-muted-foreground">{pack.monthlyPrice == null ? 'Quoted for your setup' : 'per month, billed for the months you choose'}</p>
                <ul className="mt-3 space-y-1.5 flex-1">
                  {(PACKAGE_POINTS[pack.id] || []).map((point) => (
                    <li key={point} className="flex items-start gap-1.5 text-xs text-foreground">
                      <Check size={13} className="text-primary mt-0.5 shrink-0" />
                      {point}
                    </li>
                  ))}
                </ul>
                {isAdmin && (
                  <div className="mt-4">
                    <Btn
                      className="w-full"
                      variant={current ? 'outline' : 'primary'}
                      disabled={tooSmall || Boolean(req)}
                      onClick={() => openRequest(pack.id)}
                    >
                      {current ? 'Renew' : pack.monthlyPrice == null ? 'Ask for a quote' : `Choose ${pack.name}`}
                    </Btn>
                    {tooSmall && <p className="text-[11px] text-muted-foreground mt-1.5">You have {used} active employees; this package allows {pack.maxEmployees}.</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {!isAdmin && <p className="text-xs text-muted-foreground">Only your company admin can change the package.</p>}
      </section>

      <Card title="History" subtitle="Trials, payments and requests for this workspace" bodyClassName="">
        <Table
          rowKey="id"
          rows={history}
          empty={<Empty icon="Receipt" title="Nothing yet" hint="Payments and package changes will be listed here." />}
          columns={[
            { key: 'at', label: 'Date', render: (r) => formatEnds(r.at) },
            { key: 'action', label: 'What', render: (r) => HISTORY_LABELS[r.action] || r.action },
            {
              key: 'plan', label: 'Package', render: (r) => (
                <span>
                  {PACKAGE_LABELS[r.plan] || r.plan || '—'}
                  {r.months ? ` · ${r.months} mo` : r.days ? ` · +${r.days} days` : ''}
                </span>
              ),
            },
            { key: 'amount', label: 'Amount', align: 'right', render: (r) => (r.amount != null ? rupees(r.amount) : '—') },
            { key: 'reference', label: 'Reference', render: (r) => r.reference || '—' },
            { key: 'endsAt', label: 'Runs until', render: (r) => (r.endsAt ? formatEnds(r.endsAt) : '—') },
          ]}
        />
      </Card>

      <Modal
        open={Boolean(requesting)}
        onClose={() => setRequesting(null)}
        title={`Request ${PACKAGE_LABELS[requesting] || ''}`}
        subtitle="We will email you payment details and activate the package once it is paid."
        footer={(
          <>
            <Btn onClick={() => setRequesting(null)}>Cancel</Btn>
            <Btn variant="primary" loading={busy} onClick={sendRequest}>Send request</Btn>
          </>
        )}
      >
        <div className="p-5 space-y-3">
          <Field label="For how long">
            <Select value={months} onChange={(e) => setMonths(Number(e.target.value))} options={MONTH_OPTIONS} />
          </Field>
          {(() => {
            const p = plans.find((x) => x.id === requesting);
            return (
              <p className="text-sm text-foreground">
                {p?.monthlyPrice != null
                  ? <>Total: <span className="font-semibold">{rupees(p.monthlyPrice * months)}</span> for {months} month{months === 1 ? '' : 's'}.</>
                  : 'We will send a quote for Enterprise.'}
              </p>
            );
          })()}
          <Field label="Message (optional)">
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Billing name, GST number, anything we should know…" />
          </Field>
        </div>
      </Modal>
    </Page>
  );
};

export default SubscriptionPage;
