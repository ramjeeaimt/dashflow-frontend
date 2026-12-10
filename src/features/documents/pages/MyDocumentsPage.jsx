import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';
import documentsService, { apiErrorMessage } from '../../../services/documents.service';
import { categoryIcon, categoryLabel, formatDate, formatDateTime, longDate } from '../constants';
import { companyVariables, ensureFonts, normalizeDesign } from '../lib/design';
import { downloadDesignPdf } from '../lib/exportPdf';
import Modal, { Btn } from '../components/Modal';
import { DocumentViewer } from '../components/PageView';

/** Opens a policy or a received document, with download and "I have read it". */
const Reader = ({ target, onClose, onAcknowledged }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [acking, setAcking] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!target) return;
    ensureFonts();
    setData(null);
    setError(null);
    const req = target.kind === 'policy' ? documentsService.myPolicy(target.id) : documentsService.myReceived(target.id);
    req.then(setData).catch((err) => setError(apiErrorMessage(err, 'Could not open this document')));
  }, [target]);

  const design = data ? normalizeDesign(data.design) : null;
  // A sent copy carries the values captured when it was sent; a published
  // policy is the same for everyone, so it uses the company's details and
  // shows its publish date as the date.
  const vars =
    target?.kind === 'policy'
      ? { ...companyVariables(data?.company), today: longDate(data?.publishedAt || data?.updatedAt) }
      : { ...(data?.variables || {}), __final: true };

  const acknowledge = async () => {
    setAcking(true);
    try {
      const res =
        target.kind === 'policy'
          ? await documentsService.acknowledgePolicy(target.id)
          : await documentsService.acknowledgeReceived(target.id);
      setData((d) => ({ ...d, acknowledgedAt: res?.acknowledgedAt || new Date().toISOString() }));
      onAcknowledged?.(target, res?.acknowledgedAt);
      toast.success('Thanks for confirming');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not confirm'));
    } finally {
      setAcking(false);
    }
  };

  const download = async () => {
    setDownloading(true);
    try {
      await downloadDesignPdf(design, vars, data.title);
    } catch {
      toast.error('Could not create the PDF');
    } finally {
      setDownloading(false);
    }
  };

  const needsAck = data?.requireAcknowledgement && !data?.acknowledgedAt;

  if (!target) return null;

  return (
    <Modal
      open={!!target}
      onClose={onClose}
      title={data?.title || target?.title || 'Document'}
      subtitle={
        data
          ? target.kind === 'policy'
            ? `${data.companyName || 'Company'} policy · updated ${formatDate(data.updatedAt)}`
            : `From ${data.sentByName || data.companyName || 'HR'} · ${formatDate(data.sentAt)}`
          : null
      }
      size="xl"
      bodyClassName="bg-muted/40 p-3 sm:p-6"
      footer={
        data && (
          <>
            {data.acknowledgedAt && (
              <span className="mr-auto inline-flex items-center gap-1.5 text-xs text-success">
                <Icon name="CheckCircle2" size={15} /> You confirmed on {formatDateTime(data.acknowledgedAt)}
              </span>
            )}
            <Btn icon="Download" onClick={download} loading={downloading}>Download PDF</Btn>
            {needsAck ? (
              <Btn variant="primary" icon="Check" onClick={acknowledge} loading={acking}>I have read and understood</Btn>
            ) : (
              <Btn variant="primary" onClick={onClose}>Close</Btn>
            )}
          </>
        )
      }
    >
      {error ? (
        <p className="py-16 text-center text-sm text-muted-foreground">{error}</p>
      ) : !data ? (
        <div className="py-24 flex justify-center text-muted-foreground"><Icon name="Loader2" size={24} className="animate-spin" /></div>
      ) : (
        <>
          {data.message && target.kind !== 'policy' && (
            <div className="mx-auto mb-4 max-w-[860px] rounded-lg border border-border bg-card px-4 py-3 text-sm text-foreground whitespace-pre-line">{data.message}</div>
          )}
          <DocumentViewer design={design} vars={vars} maxWidth={860} />
        </>
      )}
    </Modal>
  );
};

const Row = ({ icon, title, sub, badge, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/50 transition-colors"
  >
    <span className="h-10 w-10 shrink-0 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
      <Icon name={icon} size={18} />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-medium text-foreground truncate">{title}</span>
      <span className="block text-xs text-muted-foreground truncate">{sub}</span>
    </span>
    {badge}
    <Icon name="ChevronRight" size={16} className="text-muted-foreground shrink-0" />
  </button>
);

const MyDocumentsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null); // { kind, id, title }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await documentsService.mine());
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not load your documents'));
      setData({ policies: [], received: [] });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Deep links from notifications: ?policy=<id> or ?doc=<id>
  useEffect(() => {
    const policy = searchParams.get('policy');
    const docId = searchParams.get('doc');
    if (policy) setOpen({ kind: 'policy', id: policy });
    else if (docId) setOpen({ kind: 'received', id: docId });
  }, [searchParams]);

  const close = () => {
    setOpen(null);
    if (searchParams.get('policy') || searchParams.get('doc')) setSearchParams({}, { replace: true });
    // Refresh "new" / acknowledged badges
    load();
  };

  const policies = data?.policies || [];
  const received = data?.received || [];
  const pendingPolicies = policies.filter((p) => p.requireAcknowledgement && !p.acknowledgedAt).length;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header onToggleSidebar={() => setIsMobileSidebarOpen(true)} />
      <Sidebar isMobileOpen={isMobileSidebarOpen} onMobileClose={() => setIsMobileSidebarOpen(false)} />
      <main className="transition-all duration-300 lg:ml-60 pt-14 pb-10">
        <div className="px-4 sm:px-6 py-6 max-w-4xl mx-auto space-y-6">
          <div>
            <h1 className="text-xl font-semibold text-foreground">My documents</h1>
            <p className="text-sm text-muted-foreground">Company policies, and the letters and certificates HR has shared with you.</p>
          </div>

          {pendingPolicies > 0 && (
            <div className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-foreground flex items-center gap-3">
              <Icon name="AlertTriangle" size={18} className="text-warning shrink-0" />
              <span>
                {pendingPolicies === 1 ? 'One policy needs' : `${pendingPolicies} policies need`} your confirmation. Open {pendingPolicies === 1 ? 'it' : 'each one'} and press “I have read and understood”.
              </span>
            </div>
          )}

          <section id="policies" className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center gap-2">
              <Icon name="ShieldCheck" size={18} className="text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Company policies</h2>
            </div>
            {loading && !data ? (
              <div className="py-12 flex justify-center text-muted-foreground"><Icon name="Loader2" size={22} className="animate-spin" /></div>
            ) : policies.length === 0 ? (
              <p className="py-10 px-4 text-center text-sm text-muted-foreground">Your company hasn't published any policies yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {policies.map((p) => (
                  <Row
                    key={p.id}
                    icon={/privacy/i.test(p.title) ? 'Lock' : 'ShieldCheck'}
                    title={p.title}
                    sub={`${categoryLabel(p.category)} · updated ${formatDate(p.updatedAt)}`}
                    onClick={() => setOpen({ kind: 'policy', id: p.id, title: p.title })}
                    badge={
                      p.acknowledgedAt ? (
                        <span className="hidden sm:inline-flex items-center gap-1 text-xs text-success shrink-0"><Icon name="CheckCircle2" size={14} /> Read</span>
                      ) : p.requireAcknowledgement ? (
                        <span className="rounded-full bg-warning/15 text-warning text-[11px] font-medium px-2 py-0.5 shrink-0">Please confirm</span>
                      ) : null
                    }
                  />
                ))}
              </div>
            )}
          </section>

          <section className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center gap-2">
              <Icon name="Inbox" size={18} className="text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Shared with you</h2>
            </div>
            {loading && !data ? (
              <div className="py-12 flex justify-center text-muted-foreground"><Icon name="Loader2" size={22} className="animate-spin" /></div>
            ) : received.length === 0 ? (
              <p className="py-10 px-4 text-center text-sm text-muted-foreground">Letters and certificates sent to you will appear here.</p>
            ) : (
              <div className="divide-y divide-border">
                {received.map((d) => (
                  <Row
                    key={d.id}
                    icon={categoryIcon(d.category)}
                    title={d.title}
                    sub={`From ${d.sentByName || 'HR'} · ${formatDate(d.sentAt)}`}
                    onClick={() => setOpen({ kind: 'received', id: d.id, title: d.title })}
                    badge={
                      !d.viewedAt ? (
                        <span className="rounded-full bg-primary text-primary-foreground text-[10px] font-semibold px-2 py-0.5 shrink-0">New</span>
                      ) : d.requireAcknowledgement && !d.acknowledgedAt ? (
                        <span className="rounded-full bg-warning/15 text-warning text-[11px] font-medium px-2 py-0.5 shrink-0">Please confirm</span>
                      ) : null
                    }
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <Reader target={open} onClose={close} />
    </div>
  );
};

export default MyDocumentsPage;
