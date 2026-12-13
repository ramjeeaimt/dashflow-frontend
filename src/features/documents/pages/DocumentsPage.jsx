import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';
import documentsService, { apiErrorMessage } from '../../../services/documents.service';
import { CATEGORY_BY_VALUE, LIBRARY_TABS, categoryLabel, formatDate, formatDateTime } from '../constants';
import { companyVariables, normalizeDesign, usedVariables } from '../lib/design';
import { downloadDesignPdf } from '../lib/exportPdf';
import { STARTER_TEMPLATES } from '../lib/templates';
import { DocumentThumbnail } from '../components/PageView';
import NewDocumentModal from '../components/NewDocumentModal';
import SendDocumentModal from '../components/SendDocumentModal';
import PublishModal from '../components/PublishModal';
import DocumentBrandingPanel from '../components/DocumentBrandingPanel';
import { Btn } from '../components/Modal';

const COMPANY_KEYS = new Set(['company_name', 'company_address', 'company_email', 'company_phone', 'company_website', 'today']);

const Menu = ({ items, onClose }) => {
  const ref = useRef(null);
  useEffect(() => {
    const off = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('pointerdown', off);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', off);
      document.removeEventListener('keydown', esc);
    };
  }, [onClose]);
  return (
    <div ref={ref} role="menu" className="absolute right-2 top-10 z-20 w-52 rounded-lg border border-border bg-popover py-1 shadow-lg">
      {items.filter(Boolean).map((it) => (
        <button
          key={it.label}
          type="button"
          role="menuitem"
          onClick={() => {
            onClose();
            it.onClick();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-muted ${it.danger ? 'text-destructive' : 'text-foreground'}`}
        >
          <Icon name={it.icon} size={15} />
          {it.label}
        </button>
      ))}
    </div>
  );
};

const DocCard = ({ doc, onOpen, menuItems, vars }) => {
  const [menu, setMenu] = useState(false);
  const design = useMemo(() => normalizeDesign(doc.design), [doc.design]);
  return (
    <div className="group relative rounded-xl border border-border bg-card p-2 hover:border-primary/40 hover:shadow-md transition-all">
      <button type="button" onClick={onOpen} className="block w-full text-left" aria-label={`Open ${doc.title}`}>
        <div className="rounded-lg overflow-hidden bg-white border border-border/60">
          <DocumentThumbnail design={design} vars={vars} />
        </div>
      </button>
      <div className="mt-2 px-1 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className="block max-w-full text-sm font-medium text-foreground truncate hover:text-primary">
            {doc.title}
          </button>
          <p className="text-xs text-muted-foreground truncate">
            {categoryLabel(doc.category)} · {formatDate(doc.updatedAt)}
          </p>
        </div>
      </div>
      <div className="px-1 mt-1.5 flex flex-wrap gap-1 min-h-[20px]">
        {doc.isPublished && <span className="rounded bg-success/10 text-success text-[10px] font-medium px-1.5 py-0.5">Published</span>}
        {doc.isTemplate && <span className="rounded bg-primary/10 text-primary text-[10px] font-medium px-1.5 py-0.5">Template</span>}
        {doc.sentCount > 0 && <span className="rounded bg-muted text-muted-foreground text-[10px] font-medium px-1.5 py-0.5">Sent {doc.sentCount}</span>}
        {design.pages.length > 1 && <span className="rounded bg-muted text-muted-foreground text-[10px] px-1.5 py-0.5">{design.pages.length} pages</span>}
      </div>
      <button
        type="button"
        aria-label="More actions"
        onClick={() => setMenu((m) => !m)}
        className="absolute right-3 top-3 h-8 w-8 inline-flex items-center justify-center rounded-md bg-card/95 border border-border text-foreground shadow-sm opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
      >
        <Icon name="MoreHorizontal" size={16} />
      </button>
      {menu && <Menu items={menuItems} onClose={() => setMenu(false)} />}
    </div>
  );
};

const StatusPill = ({ d }) => {
  if (d.revokedAt) return <span className="text-xs text-muted-foreground">Revoked</span>;
  if (d.acknowledgedAt) return <span className="inline-flex items-center gap-1 text-xs text-success"><Icon name="CheckCircle2" size={13} /> Confirmed</span>;
  if (d.viewedAt) return <span className="inline-flex items-center gap-1 text-xs text-primary"><Icon name="Eye" size={13} /> Viewed</span>;
  if (d.emailError) return <span className="inline-flex items-center gap-1 text-xs text-destructive" title={d.emailError}><Icon name="AlertTriangle" size={13} /> Email failed</span>;
  return <span className="text-xs text-muted-foreground">{d.requireAcknowledgement ? 'Awaiting confirmation' : 'Not opened yet'}</span>;
};

const SentTable = ({ rows, loading, onRevoke }) => {
  const [q, setQ] = useState('');
  const shown = rows.filter((d) => !q || [d.recipientName, d.recipientEmail, d.title].some((v) => String(v || '').toLowerCase().includes(q.toLowerCase())));
  const copy = async (token) => {
    const url = `${window.location.origin}/d/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch {
      window.prompt('Copy this link', url);
    }
  };
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="p-3 border-b border-border">
        <div className="relative max-w-sm">
          <Icon name="Search" size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search recipient or document" className="w-full h-9 rounded-md border border-border bg-background pl-8 pr-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
      </div>
      {loading ? (
        <div className="py-16 flex justify-center text-muted-foreground"><Icon name="Loader2" size={22} className="animate-spin" /></div>
      ) : shown.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Nothing sent yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="text-left font-medium px-4 py-2.5">Recipient</th>
                <th className="text-left font-medium px-4 py-2.5">Document</th>
                <th className="text-left font-medium px-4 py-2.5">Sent</th>
                <th className="text-left font-medium px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((d) => (
                <tr key={d.id} className={d.revokedAt ? 'opacity-60' : ''}>
                  <td className="px-4 py-2.5">
                    <p className="text-foreground">{d.recipientName}</p>
                    <p className="text-xs text-muted-foreground">
                      {{ employee: 'Employee', client: 'Client', email: 'Email' }[d.recipientType] || 'Recipient'}
                      {d.recipientEmail ? ` · ${d.recipientEmail}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-2.5">
                    <p className="text-foreground">{d.title}</p>
                    <p className="text-xs text-muted-foreground">{categoryLabel(d.category)}</p>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <p className="text-foreground">{formatDateTime(d.sentAt)}</p>
                    <p className="text-xs text-muted-foreground">by {d.sentByName || '—'}</p>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap"><StatusPill d={d} /></td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    {!d.revokedAt && (
                      <>
                        <button type="button" onClick={() => window.open(`/d/${d.accessToken}`, '_blank', 'noopener')} className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted" title="Open their copy">
                          <Icon name="ExternalLink" size={15} />
                        </button>
                        <button type="button" onClick={() => copy(d.accessToken)} className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted" title="Copy link">
                          <Icon name="Link" size={15} />
                        </button>
                        <button type="button" onClick={() => onRevoke(d)} className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-muted" title="Revoke: remove from their app and disable the link">
                          <Icon name="Ban" size={15} />
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

const DocumentsPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [tab, setTab] = useState(searchParams.get('tab') || 'all');
  const [search, setSearch] = useState('');
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deliveries, setDeliveries] = useState([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [sendDoc, setSendDoc] = useState(null);
  const [downloadDoc, setDownloadDoc] = useState(null);
  const [publishDoc, setPublishDoc] = useState(null);
  const [company, setCompany] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDocs(await documentsService.getAll());
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not load documents'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDeliveries = useCallback(async () => {
    setDeliveriesLoading(true);
    try {
      setDeliveries(await documentsService.deliveries());
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not load sent documents'));
    } finally {
      setDeliveriesLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    documentsService.recipients().then((r) => setCompany(r?.company || null)).catch(() => {});
  }, [load]);

  useEffect(() => {
    if (tab === 'sent') loadDeliveries();
  }, [tab, loadDeliveries]);

  const create = useCallback(
    async ({ title, category, design }, forEmployeeId) => {
      setCreating(true);
      try {
        const doc = await documentsService.create({ title, category, design: normalizeDesign(JSON.parse(JSON.stringify(design))) });
        navigate(`/documents/${doc.id}/edit${forEmployeeId ? `?for=${forEmployeeId}` : ''}`);
      } catch (err) {
        toast.error(apiErrorMessage(err, 'Could not create the document'));
      } finally {
        setCreating(false);
      }
    },
    [navigate],
  );

  // Deep link: /documents?new=experience&for=<employeeId> (from an exit record)
  const deepLinked = useRef(false);
  useEffect(() => {
    const key = searchParams.get('new');
    if (!key || deepLinked.current) return;
    deepLinked.current = true;
    const tpl = STARTER_TEMPLATES.find((t) => t.key === key);
    const forId = searchParams.get('for') || undefined;
    setSearchParams({}, { replace: true });
    if (tpl) create({ title: tpl.title, category: tpl.category, design: tpl.build() }, forId);
    else setNewOpen(true);
  }, [searchParams, setSearchParams, create]);

  const filtered = useMemo(() => {
    if (tab === 'branding') return [];
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (tab === 'templates' && !d.isTemplate) return false;
      if (!['all', 'templates', 'sent', 'branding'].includes(tab) && CATEGORY_BY_VALUE[d.category]?.group !== tab) return false;
      return !q || d.title.toLowerCase().includes(q) || categoryLabel(d.category).toLowerCase().includes(q);
    });
  }, [docs, tab, search]);

  const counts = useMemo(() => {
    const c = { all: docs.length, templates: docs.filter((d) => d.isTemplate).length };
    docs.forEach((d) => {
      const g = CATEGORY_BY_VALUE[d.category]?.group;
      if (g) c[g] = (c[g] || 0) + 1;
    });
    return c;
  }, [docs]);

  const replaceDoc = (u) => setDocs((list) => list.map((d) => (d.id === u.id ? { ...d, ...u } : d)));

  const act = {
    duplicate: async (d) => {
      try {
        const copy = await documentsService.duplicate(d.id);
        setDocs((list) => [{ ...copy, sentCount: 0 }, ...list]);
        toast.success('Duplicated');
      } catch (err) {
        toast.error(apiErrorMessage(err, 'Could not duplicate'));
      }
    },
    toggleTemplate: async (d) => {
      try {
        replaceDoc(await documentsService.update(d.id, { isTemplate: !d.isTemplate }));
        toast.success(d.isTemplate ? 'Removed from your templates' : 'Saved as a template');
      } catch (err) {
        toast.error(apiErrorMessage(err, 'Could not update'));
      }
    },
    remove: async (d) => {
      const extra = d.sentCount ? ' Copies already sent stay with their recipients.' : '';
      if (!window.confirm(`Delete “${d.title}”?${extra}`)) return;
      try {
        await documentsService.remove(d.id);
        setDocs((list) => list.filter((x) => x.id !== d.id));
        toast.success('Deleted');
      } catch (err) {
        toast.error(apiErrorMessage(err, 'Could not delete'));
      }
    },
    download: async (d) => {
      const design = normalizeDesign(d.design);
      const needsPerson = [...usedVariables(design)].some((k) => !COMPANY_KEYS.has(k));
      if (needsPerson) {
        setDownloadDoc(d);
        return;
      }
      const t = toast.loading('Preparing PDF…');
      try {
        await downloadDesignPdf(design, companyVariables(company), d.title);
        toast.success('Downloaded', { id: t });
      } catch {
        toast.error('Could not create the PDF', { id: t });
      }
    },
  };

  const revoke = async (d) => {
    if (!window.confirm(`Revoke ${d.recipientName}'s copy of “${d.title}”? It disappears from their app and the link stops working.`)) return;
    try {
      const u = await documentsService.revoke(d.id);
      setDeliveries((list) => list.map((x) => (x.id === d.id ? { ...x, ...u } : x)));
      toast.success('Revoked');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not revoke'));
    }
  };

  const savedTemplates = docs.filter((d) => d.isTemplate);
  // Thumbnails show the real company details; person fields stay as {{fields}}
  const thumbVars = useMemo(() => {
    const v = companyVariables(company);
    delete v.__final;
    return v;
  }, [company]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header onToggleSidebar={() => setIsMobileSidebarOpen(true)} />
      <Sidebar isMobileOpen={isMobileSidebarOpen} onMobileClose={() => setIsMobileSidebarOpen(false)} />
      <main className="transition-all duration-300 lg:ml-60 pt-14 pb-10">
        <div className="px-4 sm:px-6 py-6 max-w-[1400px] mx-auto">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <h1 className="text-xl font-semibold text-foreground">Documents</h1>
              <p className="text-sm text-muted-foreground">Design letters, certificates, policies and proposals, then send them to employees or clients.</p>
            </div>
            <Btn variant="primary" icon="Plus" onClick={() => setNewOpen(true)}>New document</Btn>
          </div>

          <div className="flex flex-wrap items-center gap-3 mb-5">
            <div className="flex gap-1 overflow-x-auto rounded-lg bg-muted/60 p-1">
              {LIBRARY_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`h-8 px-3 rounded-md text-sm whitespace-nowrap transition-colors ${tab === t.key ? 'bg-card text-foreground shadow-sm font-medium' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {t.label}
                  {t.key !== 'sent' && counts[t.key] > 0 && <span className="ml-1.5 text-xs text-muted-foreground">{counts[t.key]}</span>}
                </button>
              ))}
            </div>
            {!['sent', 'branding'].includes(tab) && (
              <div className="relative ml-auto w-full sm:w-64">
                <Icon name="Search" size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search documents" className="w-full h-9 rounded-md border border-border bg-card pl-8 pr-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
            )}
          </div>

          {tab === 'branding' ? (
            <DocumentBrandingPanel
              onActiveChange={(active) => {
                if (!active) return;
                setCompany((c) => (c ? { ...c, logo: active.logo || null, signature: active.signature || null } : c));
              }}
            />
          ) : tab === 'sent' ? (
            <SentTable rows={deliveries} loading={deliveriesLoading} onRevoke={revoke} />
          ) : loading ? (
            <div className="py-24 flex justify-center text-muted-foreground"><Icon name="Loader2" size={26} className="animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card py-16 px-6 text-center">
              <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <Icon name={tab === 'policies' ? 'ShieldCheck' : 'FileText'} size={22} />
              </div>
              <h2 className="mt-3 text-base font-semibold text-foreground">{docs.length ? 'Nothing here yet' : 'Create your first document'}</h2>
              <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
                {tab === 'policies'
                  ? 'Start from the company policies handbook or privacy policy template, then publish so everyone can read it in their app.'
                  : 'Pick a ready-made experience letter, certificate, policy or proposal and make it yours.'}
              </p>
              <Btn variant="primary" icon="Plus" className="mt-4" onClick={() => setNewOpen(true)}>New document</Btn>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {filtered.map((d) => (
                <DocCard
                  key={d.id}
                  doc={d}
                  vars={thumbVars}
                  onOpen={() => navigate(`/documents/${d.id}/edit`)}
                  menuItems={[
                    { label: 'Edit', icon: 'PenLine', onClick: () => navigate(`/documents/${d.id}/edit`) },
                    { label: 'Send', icon: 'Send', onClick: () => setSendDoc(d) },
                    { label: 'Download PDF', icon: 'Download', onClick: () => act.download(d) },
                    { label: d.isPublished ? 'Published to employees' : 'Publish to employees', icon: 'Globe', onClick: () => setPublishDoc(d) },
                    { label: 'Duplicate', icon: 'Copy', onClick: () => act.duplicate(d) },
                    { label: d.isTemplate ? 'Remove from templates' : 'Save as template', icon: d.isTemplate ? 'BookmarkMinus' : 'BookmarkPlus', onClick: () => act.toggleTemplate(d) },
                    { label: 'Delete', icon: 'Trash2', danger: true, onClick: () => act.remove(d) },
                  ]}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      <NewDocumentModal open={newOpen} onClose={() => !creating && setNewOpen(false)} onCreate={create} savedTemplates={savedTemplates} creating={creating} />

      {(sendDoc || downloadDoc) && (
        <SendDocumentModal
          open
          mode={sendDoc ? 'send' : 'download'}
          onClose={() => {
            setSendDoc(null);
            setDownloadDoc(null);
          }}
          doc={sendDoc || downloadDoc}
          design={normalizeDesign((sendDoc || downloadDoc).design)}
          onSent={(res) => setDocs((list) => list.map((x) => (x.id === sendDoc?.id ? { ...x, sentCount: (x.sentCount || 0) + (res?.sent || 0) } : x)))}
        />
      )}

      <PublishModal open={!!publishDoc} onClose={() => setPublishDoc(null)} doc={publishDoc} onChanged={(u) => { replaceDoc(u); setPublishDoc((p) => (p ? { ...p, ...u } : p)); }} />
    </div>
  );
};

export default DocumentsPage;
