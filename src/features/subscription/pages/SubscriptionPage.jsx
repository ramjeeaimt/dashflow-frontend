import React, { useEffect, useState } from 'react';
import { Check, Clock } from 'lucide-react';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import apiClient from '../../../api/client';
import { PACKAGES, PACKAGE_LABELS, formatEnds, TRIAL_DAYS } from '../subscription';

const SubscriptionPage = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [sub, setSub] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    apiClient.get('/system-company/me/subscription')
      .then((res) => {
        if (!cancelled) setSub(res.data?.data || res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.message || 'Could not load the subscription.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const phase = sub?.phase;
  const onTrial = sub?.plan === 'trial';
  const tone = phase === 'expired'
    ? 'border-rose-200 bg-rose-50 text-rose-800'
    : phase === 'ending'
      ? 'border-amber-200 bg-amber-50 text-amber-900'
      : 'border-border bg-card text-foreground';

  return (
    <div className="min-h-screen bg-background">
      <Header onToggleSidebar={() => setIsMobileSidebarOpen((v) => !v)} />
      <Sidebar
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />
      <main className={`pt-14 pb-6 transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'}`}>
        <div className="p-3 sm:p-4 md:p-5 max-w-[960px] mx-auto space-y-3">
          <div>
            <h1 className="text-xl font-semibold text-foreground tracking-tight">Subscription</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Every workspace starts with a {TRIAL_DAYS}-day free trial. We collect payment directly, then turn a package on.
            </p>
          </div>

          {loading && (
            <div className="bg-card border border-border rounded-lg h-28 animate-pulse" />
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {sub && (
            <section className={`rounded-lg border px-4 py-4 ${tone}`}>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wide opacity-70">
                    {PACKAGE_LABELS[sub.plan] || sub.plan}
                  </p>
                  <p className="text-2xl font-semibold tracking-tight mt-1 tabular-nums">
                    {phase === 'expired' ? 'Ended' : `${sub.daysLeft} day${sub.daysLeft === 1 ? '' : 's'} left`}
                  </p>
                  <p className="text-xs mt-1 opacity-80">
                    {onTrial
                      ? phase === 'expired'
                        ? `The free trial ended on ${formatEnds(sub.endsAt)}.`
                        : phase === 'ending'
                          ? `The free trial is ending. It stops on ${formatEnds(sub.endsAt)}.`
                          : `Free trial ends on ${formatEnds(sub.endsAt)}.`
                      : phase === 'expired'
                        ? `${PACKAGE_LABELS[sub.plan]} ended on ${formatEnds(sub.endsAt)}.`
                        : `${PACKAGE_LABELS[sub.plan]} is active until ${formatEnds(sub.endsAt)}.`}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium">
                  <Clock size={14} />
                  {onTrial ? `${TRIAL_DAYS}-day trial` : 'Manual package'}
                </div>
              </div>
              {sub.note && (
                <p className="text-xs mt-3 opacity-80">Note: {sub.note}</p>
              )}
            </section>
          )}

          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">Packages</h2>
            <p className="text-xs text-muted-foreground">
              There is no card checkout or autopay. Pay us, and an admin activates the package for this workspace.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {PACKAGES.map((pack) => {
                const current = sub?.plan === pack.id;
                return (
                  <div key={pack.id} className={`bg-card border rounded-lg p-3.5 ${current ? 'border-primary' : 'border-border'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-foreground">{pack.name}</h3>
                      {current && (
                        <span className="text-[10px] font-medium text-primary bg-[color-mix(in_srgb,#6d5efc_12%,white)] px-1.5 py-0.5 rounded">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-lg font-semibold text-foreground mt-2 tabular-nums">{pack.price}</p>
                    <p className="text-[11px] text-muted-foreground">{pack.note}</p>
                    <ul className="mt-3 space-y-1.5">
                      {pack.points.map((point) => (
                        <li key={point} className="flex items-start gap-1.5 text-xs text-foreground">
                          <Check size={13} className="text-primary mt-0.5 shrink-0" />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default SubscriptionPage;
