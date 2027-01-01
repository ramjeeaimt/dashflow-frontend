import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Search, Send, CheckCircle2, XCircle, X, FileText } from 'lucide-react';
import clientService from '../../services/client.service';

const SYMBOLS = { INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'AED ' };

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'draft', label: 'Draft' },
  { key: 'sent', label: 'Sent' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'paid', label: 'Paid' },
  { key: 'cancelled', label: 'Cancelled' },
];

const STATUS_STYLE = {
  draft: 'bg-muted text-foreground',
  sent: 'bg-blue-50 text-blue-700',
  overdue: 'bg-amber-50 text-amber-700',
  paid: 'bg-emerald-50 text-emerald-700',
  cancelled: 'bg-rose-50 text-rose-700',
};

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Older rows said Pending / Paid / Cancelled. */
const statusOf = (inv) => {
  const s = String(inv?.status || '').toLowerCase();
  const base = s === 'pending' ? 'sent' : s || 'draft';
  if (base === 'sent' && inv?.dueDate && String(inv.dueDate).slice(0, 10) < todayStr()) return 'overdue';
  return base;
};

const money = (inv) => {
  const symbol = SYMBOLS[inv?.currency || 'INR'] || '₹';
  return `${symbol}${Number(inv?.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const shortDate = (v) =>
  v ? new Date(String(v).length <= 10 ? `${v}T00:00:00` : v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const errorText = (err) => {
  const m = err?.response?.data?.message;
  return Array.isArray(m) ? m.join(', ') : m || err?.message || 'Something went wrong';
};

/**
 * The company's invoices with status chips: send again, mark paid, cancel.
 * `refreshKey` changes after a new invoice is sent so the list reloads.
 */
const InvoicesPanel = ({ refreshKey = 0 }) => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState(null); // { type: 'ok' | 'error', text }
  const [paying, setPaying] = useState(null); // invoice being marked paid
  const [paidAt, setPaidAt] = useState(todayStr());
  const [paidNote, setPaidNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setInvoices(await clientService.getInvoices());
    } catch (err) {
      setMessage({ type: 'error', text: `Could not load invoices: ${errorText(err)}` });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  const counts = useMemo(() => {
    const c = {};
    for (const inv of invoices) c[statusOf(inv)] = (c[statusOf(inv)] || 0) + 1;
    return c;
  }, [invoices]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (filter && statusOf(inv) !== filter) return false;
      if (!q) return true;
      return [inv.invoiceNumber, inv.clientName, inv.clientEmail, inv.projectName]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [invoices, filter, search]);

  const replace = (updated) => setInvoices((list) => list.map((i) => (i.id === updated.id ? { ...i, ...updated } : i)));

  const run = async (inv, action, okText) => {
    setBusyId(inv.id);
    setMessage(null);
    try {
      const updated = await action();
      if (updated?.id) replace(updated);
      setMessage({ type: 'ok', text: okText });
    } catch (err) {
      setMessage({ type: 'error', text: errorText(err) });
    } finally {
      setBusyId(null);
    }
  };

  const resend = (inv) =>
    run(inv, () => clientService.resendInvoice(inv.id), `Invoice #${inv.invoiceNumber} emailed to ${inv.clientEmail}.`);

  const cancel = (inv) => {
    const reason = window.prompt(`Cancel invoice #${inv.invoiceNumber}? The number stays used. Reason (optional):`, '');
    if (reason === null) return;
    run(inv, () => clientService.cancelInvoice(inv.id, reason.trim() || undefined), `Invoice #${inv.invoiceNumber} cancelled.`);
  };

  const openPaid = (inv) => {
    setPaying(inv);
    setPaidAt(todayStr());
    setPaidNote('');
  };

  const confirmPaid = async () => {
    const inv = paying;
    setPaying(null);
    await run(inv, () => clientService.markInvoicePaid(inv.id, { paidAt, note: paidNote.trim() || undefined }), `Invoice #${inv.invoiceNumber} marked paid.`);
  };

  return (
    <section className="mt-4 bg-card border border-border rounded-lg">
      <div className="px-3.5 py-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText size={16} className="text-primary" />
          <h3 className="text-sm font-medium text-foreground">Invoices</h3>
        </div>
        <div className="relative sm:w-64">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" size={14} />
          <input
            type="text"
            placeholder="Search number, client, project..."
            className="w-full h-8 pl-8 pr-3 bg-card border border-border rounded-md text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="px-3.5 pt-3 flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const n = f.key ? counts[f.key] || 0 : invoices.length;
          const on = filter === f.key;
          return (
            <button
              key={f.key || 'all'}
              onClick={() => setFilter(f.key)}
              className={`h-7 px-2.5 rounded-full text-xs font-normal border transition-colors ${on ? 'bg-primary text-white border-primary' : 'bg-card text-foreground border-border hover:bg-muted'}`}
            >
              {f.label} <span className={on ? 'opacity-80' : 'text-muted-foreground'}>{n}</span>
            </button>
          );
        })}
      </div>

      {message && (
        <div className={`mx-3.5 mt-3 px-3 py-2 rounded-md text-xs ${message.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
          {message.text}
        </div>
      )}

      <div className="p-3.5">
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground py-6 justify-center">
            <Loader2 size={14} className="animate-spin" /> Loading invoices...
          </div>
        ) : shown.length === 0 ? (
          <p className="text-xs text-foreground py-6 text-center">
            {invoices.length ? 'No invoices match this filter.' : 'No invoices yet. Use "Generate invoice" on a client or project.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground border-b border-border">
                  <th className="py-2 pr-3 font-normal">Invoice</th>
                  <th className="py-2 pr-3 font-normal">Client</th>
                  <th className="py-2 pr-3 font-normal">Issued</th>
                  <th className="py-2 pr-3 font-normal">Due</th>
                  <th className="py-2 pr-3 font-normal text-right">Total</th>
                  <th className="py-2 pr-3 font-normal">Status</th>
                  <th className="py-2 font-normal text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((inv) => {
                  const st = statusOf(inv);
                  const open = st === 'draft' || st === 'sent' || st === 'overdue';
                  const busy = busyId === inv.id;
                  return (
                    <tr key={inv.id} className="border-b border-border last:border-0 text-foreground">
                      <td className="py-2 pr-3 whitespace-nowrap">
                        #{inv.invoiceNumber}
                        {inv.projectName && <p className="text-[10px] text-muted-foreground">{inv.projectName}</p>}
                      </td>
                      <td className="py-2 pr-3">
                        {inv.clientName || '—'}
                        <p className="text-[10px] text-muted-foreground">{inv.clientEmail}</p>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{shortDate(inv.issuedAt)}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">{shortDate(inv.dueDate)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums whitespace-nowrap">{money(inv)}</td>
                      <td className="py-2 pr-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] capitalize ${STATUS_STYLE[st] || STATUS_STYLE.draft}`}>{st}</span>
                        {st === 'paid' && inv.paidAt && <p className="text-[10px] text-muted-foreground mt-0.5">{shortDate(inv.paidAt)}</p>}
                        {inv.statusNote && (st === 'paid' || st === 'cancelled') && (
                          <p className="text-[10px] text-muted-foreground mt-0.5 max-w-[160px] truncate" title={inv.statusNote}>{inv.statusNote}</p>
                        )}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        {busy ? (
                          <Loader2 size={14} className="animate-spin inline text-muted-foreground" />
                        ) : open ? (
                          <div className="inline-flex gap-1">
                            {Array.isArray(inv.items) && inv.items.length > 0 && (
                              <button onClick={() => resend(inv)} title={st === 'draft' ? 'Send' : 'Send again'} className="h-7 px-2 rounded-md border border-border text-foreground hover:bg-muted inline-flex items-center gap-1">
                                <Send size={12} /> {st === 'draft' ? 'Send' : 'Resend'}
                              </button>
                            )}
                            <button onClick={() => openPaid(inv)} className="h-7 px-2 rounded-md border border-border text-emerald-700 hover:bg-emerald-50 inline-flex items-center gap-1">
                              <CheckCircle2 size={12} /> Paid
                            </button>
                            <button onClick={() => cancel(inv)} className="h-7 px-2 rounded-md border border-border text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1">
                              <XCircle size={12} /> Cancel
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {paying && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4" onClick={() => setPaying(null)}>
          <div className="bg-card rounded-lg border border-border w-full max-w-sm p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-medium text-foreground">Mark #{paying.invoiceNumber} paid</h4>
              <button onClick={() => setPaying(null)} className="p-1 text-muted-foreground hover:text-foreground"><X size={16} /></button>
            </div>
            <p className="text-xs text-foreground mb-3">{money(paying)} from {paying.clientName || paying.clientEmail}</p>
            <label className="block text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Payment date</label>
            <input
              type="date"
              max={todayStr()}
              value={paidAt}
              onChange={(e) => setPaidAt(e.target.value)}
              className="w-full h-8 px-2 mb-3 border border-border rounded-md text-xs text-foreground bg-card"
            />
            <label className="block text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Reference (optional)</label>
            <input
              type="text"
              placeholder="UTR / cheque number / note"
              value={paidNote}
              onChange={(e) => setPaidNote(e.target.value)}
              className="w-full h-8 px-2 mb-4 border border-border rounded-md text-xs text-foreground bg-card"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setPaying(null)} className="h-8 px-3 rounded-md border border-border text-xs text-foreground hover:bg-muted">Back</button>
              <button onClick={confirmPaid} disabled={!paidAt} className="h-8 px-3 rounded-md bg-primary text-white text-xs font-medium hover:bg-primary/90 disabled:opacity-50">Mark paid</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default InvoicesPanel;
