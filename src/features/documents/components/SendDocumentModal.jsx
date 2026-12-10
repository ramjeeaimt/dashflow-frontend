import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import Icon from '../../../components/AppIcon';
import documentsService, { apiErrorMessage } from '../../../services/documents.service';
import Modal, { Btn } from './Modal';
import { DocumentViewer } from './PageView';
import { CATEGORY_BY_VALUE } from '../constants';
import {
  clientVariables,
  emailVariables,
  employeeVariables,
  missingVariables,
  variableLabel,
} from '../lib/design';
import { designToPdf, downloadBlob } from '../lib/exportPdf';

const EXITED = ['inactive', 'terminated'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const initials = (name) =>
  String(name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || '?';

const defaultMessage = (category, companyName) => {
  const c = companyName || 'our team';
  switch (category) {
    case 'experience_letter':
    case 'relieving_letter':
      return `Please find your letter attached. Thank you for your time with ${c}, and best wishes for the future.`;
    case 'certificate':
      return `Congratulations! Please find your certificate attached.`;
    case 'policy':
      return `Please read the attached policy carefully. It applies to everyone at ${c}.`;
    case 'proposal':
      return `Thank you for the opportunity. Please find our proposal attached. We'd be happy to walk you through it.`;
    case 'offer_letter':
      return `We're delighted to offer you a role at ${c}. Please find your offer letter attached.`;
    default:
      return `Please find the attached document from ${c}.`;
  }
};

const TabButton = ({ active, onClick, icon, children, count }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-md text-sm transition-colors ${
      active ? 'bg-card text-foreground shadow-sm font-medium' : 'text-muted-foreground hover:text-foreground'
    }`}
  >
    <Icon name={icon} size={15} />
    {children}
    {count > 0 && <span className="ml-0.5 rounded-full bg-primary/15 text-primary text-[10px] px-1.5 py-px font-semibold">{count}</span>}
  </button>
);

const PersonRow = ({ checked, onToggle, name, sub, badge, warn }) => (
  <label className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${checked ? 'bg-primary/5' : 'hover:bg-muted/60'}`}>
    <input type="checkbox" checked={checked} onChange={onToggle} className="h-4 w-4 rounded border-border text-primary focus:ring-primary/30" />
    <span className="h-8 w-8 shrink-0 rounded-full bg-muted text-foreground text-xs font-semibold flex items-center justify-center">{initials(name)}</span>
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-1.5">
        <span className="text-sm text-foreground truncate">{name}</span>
        {badge}
      </span>
      <span className="block text-xs text-muted-foreground truncate">{sub}</span>
    </span>
    {warn && (
      <span title={warn} className="shrink-0 text-warning">
        <Icon name="AlertTriangle" size={15} />
      </span>
    )}
  </label>
);

/**
 * Pick recipients and send (or download) a personalised copy for each.
 * mode: 'send' | 'download'
 */
const SendDocumentModal = ({ open, onClose, doc, design, mode = 'send', initialEmployeeIds = [], beforeSend, onSent }) => {
  const audience = CATEGORY_BY_VALUE[doc?.category]?.audience || 'employee';
  const isLetterForLeavers = ['experience_letter', 'relieving_letter', 'recommendation_letter'].includes(doc?.category);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState(audience);
  const [search, setSearch] = useState('');
  const [showFormer, setShowFormer] = useState(isLetterForLeavers);
  const [selected, setSelected] = useState({}); // key -> recipient
  const [manual, setManual] = useState({ name: '', email: '' });
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [requireAck, setRequireAck] = useState(doc?.category === 'policy');
  const [busy, setBusy] = useState(null); // progress text
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return;
    setTab(audience);
    setSearch('');
    setResult(null);
    setRequireAck(doc?.category === 'policy');
    setShowFormer(isLetterForLeavers);
    setLoading(true);
    documentsService
      .recipients()
      .then((d) => {
        setData(d);
        setSubject(`${doc?.title || 'Document'}${d?.company?.name ? ` from ${d.company.name}` : ''}`);
        setMessage(defaultMessage(doc?.category, d?.company?.name));
        const pre = {};
        (d?.employees || [])
          .filter((e) => initialEmployeeIds.includes(e.id))
          .forEach((e) => {
            pre[`employee:${e.id}`] = { key: `employee:${e.id}`, type: 'employee', employeeId: e.id, name: e.name, email: e.email, vars: employeeVariables(d.company, e) };
          });
        setSelected(pre);
      })
      .catch((err) => toast.error(apiErrorMessage(err, 'Could not load people')))
      .finally(() => setLoading(false));
    // reset when the dialog opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const company = data?.company || null;
  const q = search.trim().toLowerCase();

  const employees = useMemo(
    () =>
      (data?.employees || []).filter(
        (e) =>
          (showFormer || !EXITED.includes(e.status)) &&
          (!q || [e.name, e.email, e.designation, e.employeeCode].some((v) => String(v || '').toLowerCase().includes(q))),
      ),
    [data, showFormer, q],
  );
  const clients = useMemo(
    () => (data?.clients || []).filter((c) => !q || [c.name, c.email, c.company].some((v) => String(v || '').toLowerCase().includes(q))),
    [data, q],
  );

  const list = Object.values(selected);
  const counts = list.reduce((acc, r) => ({ ...acc, [r.type]: (acc[r.type] || 0) + 1 }), {});
  const hasExternal = list.some((r) => r.type !== 'employee');
  const emailOn = sendEmail || hasExternal;

  const toggle = (rec) =>
    setSelected((s) => {
      const next = { ...s };
      if (next[rec.key]) delete next[rec.key];
      else next[rec.key] = rec;
      return next;
    });

  const empRecipient = (e) => ({ key: `employee:${e.id}`, type: 'employee', employeeId: e.id, name: e.name, email: e.email, vars: employeeVariables(company, e) });
  const clientRecipient = (c) => ({ key: `client:${c.id}`, type: 'client', clientId: c.id, name: c.name, email: c.email, vars: clientVariables(company, c) });

  // Missing person details vs missing company details (fixed in Company Profile)
  const missingFor = (rec) => missingVariables(design, rec.vars).filter((k) => !k.startsWith('company_')).map(variableLabel);
  const companyMissing = useMemo(
    () => (data ? missingVariables(design, employeeVariables(company, null)).filter((k) => k.startsWith('company_')).map(variableLabel) : []),
    [data, design, company],
  );

  const addManual = () => {
    const email = manual.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      toast.error('Enter a valid email address');
      return;
    }
    const name = manual.name.trim() || email;
    const rec = { key: `email:${email}`, type: 'email', email, name, vars: emailVariables(company, { name, email }) };
    setSelected((s) => ({ ...s, [rec.key]: rec }));
    setManual({ name: '', email: '' });
  };

  const selectAllVisible = () => {
    const recs = tab === 'employee' ? employees.map(empRecipient) : tab === 'client' ? clients.map(clientRecipient) : [];
    const allOn = recs.length > 0 && recs.every((r) => selected[r.key]);
    setSelected((s) => {
      const next = { ...s };
      recs.forEach((r) => {
        if (allOn) delete next[r.key];
        else next[r.key] = r;
      });
      return next;
    });
  };

  const downloadOne = async (rec) => {
    setBusy(`Preparing PDF for ${rec.name}…`);
    try {
      const blob = await designToPdf(design, rec.vars);
      downloadBlob(blob, `${doc.title} - ${rec.name}`);
    } catch (err) {
      toast.error('Could not create the PDF');
    } finally {
      setBusy(null);
    }
  };

  const downloadAll = async () => {
    for (let i = 0; i < list.length; i++) {
      setBusy(`Preparing PDF ${i + 1} of ${list.length}…`);
      try {
        // eslint-disable-next-line no-await-in-loop
        const blob = await designToPdf(design, list[i].vars);
        downloadBlob(blob, `${doc.title} - ${list[i].name}`);
      } catch {
        toast.error(`Could not create the PDF for ${list[i].name}`);
      }
    }
    setBusy(null);
  };

  const send = async () => {
    if (!list.length) return;
    try {
      if (beforeSend) {
        setBusy('Saving your latest changes…');
        await beforeSend();
      }
      const pdfs = {};
      const recipients = [];
      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        let pdfField;
        if (emailOn && r.email) {
          setBusy(`Preparing PDF ${i + 1} of ${list.length}…`);
          // eslint-disable-next-line no-await-in-loop
          pdfs[`pdf_${i}`] = await designToPdf(design, r.vars);
          pdfField = `pdf_${i}`;
        }
        recipients.push({
          type: r.type,
          employeeId: r.employeeId,
          clientId: r.clientId,
          email: r.type === 'email' ? r.email : undefined,
          name: r.name,
          variables: r.vars,
          pdfField,
        });
      }
      setBusy(emailOn ? 'Sending emails…' : 'Sharing…');
      const res = await documentsService.send(
        doc.id,
        { recipients, subject, message, sendEmail: emailOn, requireAcknowledgement: requireAck },
        pdfs,
      );
      setResult(res);
      onSent?.(res);
      if (res?.failed?.length) toast.error(`${res.failed.length} email${res.failed.length === 1 ? '' : 's'} could not be sent`);
      else toast.success(`Sent to ${res?.sent ?? list.length} ${res?.sent === 1 ? 'person' : 'people'}`);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not send the document'));
    } finally {
      setBusy(null);
    }
  };

  const copyLink = async (token) => {
    const url = `${window.location.origin}/d/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch {
      window.prompt('Copy this link', url);
    }
  };

  const title = mode === 'download' ? `Download “${doc?.title}”` : `Send “${doc?.title}”`;

  // ── result screen ──
  if (open && result) {
    return (
      <Modal
        open
        onClose={onClose}
        title="Sent"
        subtitle={`${result.sent} ${result.sent === 1 ? 'copy' : 'copies'} shared${result.emailed ? `, ${result.emailed} emailed` : ''}.`}
        size="lg"
        footer={<Btn variant="primary" onClick={onClose}>Done</Btn>}
      >
        <div className="p-5 space-y-2">
          {(result.deliveries || []).map((d) => (
            <div key={d.id} className="flex items-center gap-3 rounded-lg border border-border px-3 py-2">
              <Icon name={d.emailError ? 'AlertTriangle' : 'CheckCircle2'} size={18} className={d.emailError ? 'text-warning' : 'text-success'} />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground truncate">{d.recipientName}</p>
                <p className="text-xs text-muted-foreground truncate">
                  {d.emailError ? `Email failed: ${d.emailError}` : d.emailed ? `Emailed to ${d.recipientEmail}` : d.userId ? 'In their Dashflow app' : 'Link only'}
                </p>
              </div>
              <Btn variant="ghost" icon="Link" onClick={() => copyLink(d.accessToken)} className="h-8 px-2 text-xs">
                Copy link
              </Btn>
            </div>
          ))}
          <p className="pt-2 text-xs text-muted-foreground">
            Employees also find it under <b>My documents</b>. Anyone with the link can view and download their copy; you can revoke a copy from the Sent tab.
          </p>
        </div>
      </Modal>
    );
  }

  return (
    <>
      <Modal
        open={open}
        onClose={busy ? () => {} : onClose}
        title={title}
        subtitle={mode === 'download' ? 'Each person gets a PDF with their own details filled in.' : 'Each person gets a copy with their own details filled in.'}
        size="2xl"
        bodyClassName="p-0"
        footer={
          <>
            {busy && (
              <span className="mr-auto inline-flex items-center gap-2 text-xs text-muted-foreground">
                <Icon name="Loader2" size={14} className="animate-spin" /> {busy}
              </span>
            )}
            <Btn onClick={onClose} disabled={!!busy}>Cancel</Btn>
            {mode === 'download' ? (
              <Btn variant="primary" icon="Download" onClick={downloadAll} disabled={!list.length} loading={!!busy}>
                Download {list.length > 1 ? `${list.length} PDFs` : 'PDF'}
              </Btn>
            ) : (
              <Btn variant="primary" icon="Send" onClick={send} disabled={!list.length} loading={!!busy}>
                Send{list.length ? ` to ${list.length}` : ''}
              </Btn>
            )}
          </>
        }
      >
        <div className="grid lg:grid-cols-[1fr,340px] min-h-[420px]">
          {/* people picker */}
          <div className="p-4 border-b lg:border-b-0 lg:border-r border-border flex flex-col min-h-0">
            <div className="flex gap-1 rounded-lg bg-muted/60 p-1">
              <TabButton active={tab === 'employee'} onClick={() => setTab('employee')} icon="Users" count={counts.employee}>Employees</TabButton>
              <TabButton active={tab === 'client'} onClick={() => setTab('client')} icon="Building2" count={counts.client}>Clients</TabButton>
              <TabButton active={tab === 'email'} onClick={() => setTab('email')} icon="AtSign" count={counts.email}>Email</TabButton>
            </div>

            {tab !== 'email' && (
              <div className="mt-3 flex items-center gap-2">
                <div className="relative flex-1">
                  <Icon name="Search" size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={tab === 'employee' ? 'Search name, email, code…' : 'Search clients…'}
                    className="w-full h-9 rounded-md border border-border bg-background pl-8 pr-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <Btn onClick={selectAllVisible} className="h-9 text-xs">Select all</Btn>
              </div>
            )}
            {tab === 'employee' && (
              <label className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={showFormer} onChange={(e) => setShowFormer(e.target.checked)} className="h-3.5 w-3.5 rounded border-border" />
                Include people who have left
              </label>
            )}

            <div className="mt-2 flex-1 min-h-[240px] max-h-[46vh] overflow-y-auto -mx-1 px-1 space-y-0.5">
              {loading && (
                <div className="py-10 flex justify-center text-muted-foreground">
                  <Icon name="Loader2" size={20} className="animate-spin" />
                </div>
              )}
              {!loading && tab === 'employee' &&
                (employees.length ? (
                  employees.map((e) => {
                    const rec = empRecipient(e);
                    const missing = missingFor(rec);
                    return (
                      <PersonRow
                        key={e.id}
                        checked={!!selected[rec.key]}
                        onToggle={() => toggle(rec)}
                        name={e.name || e.email}
                        sub={[e.designation, e.email].filter(Boolean).join(' · ') || 'No email'}
                        badge={EXITED.includes(e.status) && <span className="rounded bg-muted px-1.5 py-px text-[10px] text-muted-foreground">Left</span>}
                        warn={missing.length ? `Missing: ${missing.join(', ')}` : null}
                      />
                    );
                  })
                ) : (
                  <p className="py-10 text-center text-sm text-muted-foreground">No employees match.</p>
                ))}
              {!loading && tab === 'client' &&
                (clients.length ? (
                  clients.map((c) => {
                    const rec = clientRecipient(c);
                    return (
                      <PersonRow
                        key={c.id}
                        checked={!!selected[rec.key]}
                        onToggle={() => toggle(rec)}
                        name={c.name}
                        sub={[c.company, c.email].filter(Boolean).join(' · ') || 'No email'}
                        warn={!c.email ? 'No email address' : null}
                      />
                    );
                  })
                ) : (
                  <p className="py-10 text-center text-sm text-muted-foreground">No clients yet. Add them under Clients, or use the Email tab.</p>
                ))}
              {tab === 'email' && (
                <form
                  className="pt-3 space-y-2.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addManual();
                  }}
                >
                  <p className="text-xs text-muted-foreground">Send to anyone, such as a candidate or a client who isn't in Dashflow yet.</p>
                  <input
                    value={manual.name}
                    onChange={(e) => setManual((m) => ({ ...m, name: e.target.value }))}
                    placeholder="Full name"
                    className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <input
                    value={manual.email}
                    onChange={(e) => setManual((m) => ({ ...m, email: e.target.value }))}
                    placeholder="name@example.com"
                    type="email"
                    className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <Btn type="submit" icon="Plus" className="w-full">Add recipient</Btn>
                </form>
              )}
            </div>
          </div>

          {/* selected + message */}
          <div className="p-4 flex flex-col gap-3 bg-muted/20 min-h-0">
            {companyMissing.length > 0 && (
              <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-[11px] leading-snug text-foreground">
                Company Profile is missing: {companyMissing.join(', ')}. Those parts of the document will be blank.
              </p>
            )}
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Selected ({list.length})</h3>
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground py-3">Pick people on the left.</p>
              ) : (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {list.map((r) => {
                    const missing = missingFor(r);
                    return (
                      <div key={r.key} className="rounded-lg border border-border bg-card px-2.5 py-1.5">
                        <div className="flex items-center gap-2">
                          <span className="min-w-0 flex-1 text-sm text-foreground truncate">{r.name}</span>
                          <button type="button" title="Preview their copy" onClick={() => setPreview(r)} className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted">
                            <Icon name="Eye" size={15} />
                          </button>
                          <button type="button" title="Download their PDF" disabled={!!busy} onClick={() => downloadOne(r)} className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-40">
                            <Icon name="Download" size={15} />
                          </button>
                          <button type="button" title="Remove" onClick={() => toggle(r)} className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-muted">
                            <Icon name="X" size={15} />
                          </button>
                        </div>
                        {missing.length > 0 && (
                          <p className="text-[11px] text-warning leading-snug">Missing: {missing.join(', ')} (will show as a blank field)</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {mode === 'send' && (
              <>
                <div className="space-y-2">
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Email subject"
                    maxLength={200}
                    className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={4}
                    maxLength={5000}
                    placeholder="Message"
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                  />
                </div>
                <div className="space-y-2 text-sm">
                  <label className="flex items-start gap-2">
                    <input type="checkbox" checked={emailOn} disabled={hasExternal} onChange={(e) => setSendEmail(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-border" />
                    <span>
                      <span className="text-foreground">Email a copy with the PDF attached</span>
                      <span className="block text-xs text-muted-foreground">
                        {hasExternal ? 'Always on for clients and email recipients.' : 'Employees also see it in the app under My documents.'}
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2">
                    <input type="checkbox" checked={requireAck} onChange={(e) => setRequireAck(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-border" />
                    <span>
                      <span className="text-foreground">Ask employees to confirm they've read it</span>
                      <span className="block text-xs text-muted-foreground">You'll see who confirmed in the Sent tab.</span>
                    </span>
                  </label>
                </div>
              </>
            )}
          </div>
        </div>
      </Modal>

      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview ? `${doc?.title} · ${preview.name}` : ''} size="xl" bodyClassName="bg-muted/40 p-4 sm:p-6">
        {preview && <DocumentViewer design={design} vars={preview.vars} maxWidth={820} />}
      </Modal>
    </>
  );
};

export default SendDocumentModal;
