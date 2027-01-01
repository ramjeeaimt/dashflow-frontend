import React, { useEffect, useState } from 'react';
import { Mail, Send, X, Loader2, Eye, Code2, FileText } from 'lucide-react';
import apiClient from '../../api/client';
import notificationService from '../../services/notification.service';
import useAuthStore from '../../store/useAuthStore';
import { toast } from 'react-hot-toast';

/**
 * Wraps a template's body content with its configured corporate signature block
 * when the body does not already include a full HTML wrapper.
 */
export const buildEmailHtmlFromTemplate = (tpl, context = {}) => {
  if (!tpl) return '';
  let body = tpl.message || tpl.html || '';

  const replacements = {
    '{{name}}': context.name || 'Team Member',
    '{{firstName}}': context.firstName || (context.name ? context.name.split(' ')[0] : 'Team Member'),
    '{{email}}': context.email || '',
    '{{company}}': context.company || tpl.signatureCompany || 'DIFMO Pvt Ltd',
    '{{designation}}': context.designation || '',
    '{{salary}}': context.salary || '',
    '{{effectiveDate}}': context.effectiveDate || new Date().toISOString().slice(0, 10),
  };

  Object.entries(replacements).forEach(([token, val]) => {
    body = body.split(token).join(val);
  });

  const sigTeam = tpl.signatureTeam || 'Team DIFMO';
  const sigDept = tpl.signatureDept || 'Corporate Support';
  const sigRole = tpl.signatureRole || 'Communications & Experience';
  const sigCompany = tpl.signatureCompany || context.company || 'DIFMO Pvt Ltd';
  const sigMeetText = tpl.signatureMeetText || "Let's meet";
  const sigMeetLink = tpl.signatureMeetLink || 'https://www.difmo.com/contact';
  const sigEmail = tpl.signatureEmail || 'info@difmo.com';
  const sigAddress = tpl.signatureAddress || '4/37 Vibhav Khand, Gomtinagar, Lucknow, UP 226016, India';

  return `<div style="font-family:'Segoe UI',Inter,Arial,sans-serif;background:#ffffff;color:#1e293b;padding:20px;max-width:680px;margin:0 auto;">
  <div style="font-size:15px;line-height:1.65;color:#334155;">
    ${body}
  </div>
  <div style="margin-top:36px;padding-top:20px;border-top:1px solid #e2e8f0;">
    <p style="margin:0 0 2px;font-size:16px;font-weight:700;color:#0f172a;">${sigTeam}</p>
    <p style="margin:0 0 2px;font-size:13px;color:#334155;font-weight:500;">${sigDept}</p>
    <p style="margin:0 0 8px;font-size:12px;color:#64748b;font-style:italic;">${sigRole}</p>
    <p style="margin:0 0 10px;font-size:13px;font-weight:700;color:#0f172a;">${sigCompany}</p>
    <p style="margin:0;font-size:12px;color:#475569;">
      <a href="mailto:${sigEmail}" style="color:#0f172a;text-decoration:none;font-weight:600;">${sigEmail}</a>
      ${sigMeetLink ? ` · <a href="${sigMeetLink}" style="color:#6d5efc;text-decoration:none;font-weight:600;">${sigMeetText}</a>` : ''}
    </p>
    ${sigAddress ? `<p style="margin:4px 0 0;font-size:11px;color:#64748b;">${sigAddress}</p>` : ''}
  </div>
</div>`;
};

const interpolateSubject = (rawSubject = '', context = {}) => {
  let out = rawSubject;
  const replacements = {
    '{{name}}': context.name || '',
    '{{firstName}}': context.firstName || (context.name ? context.name.split(' ')[0] : ''),
    '{{company}}': context.company || '',
    '{{designation}}': context.designation || '',
  };
  Object.entries(replacements).forEach(([token, val]) => {
    out = out.split(token).join(val);
  });
  return out;
};

/**
 * Universal Send Email Modal:
 * Lets the user pick any saved Email Template, preview or edit the HTML, and send to any recipient.
 */
const SendEmailModal = ({
  isOpen,
  onClose,
  recipientEmail = '',
  recipientName = '',
  recipientType = 'Recipient',
  context = {},
  initialDraft = null,
  initialTemplateId = '',
  title = 'Send Email',
  subtitle = 'Select a template, preview the message, and send.',
  sendLabel = 'Send Email',
  onSend = null,
}) => {
  const { user } = useAuthStore();
  const [templates, setTemplates] = useState([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState(initialTemplateId || '');
  const [mode, setMode] = useState('preview');
  const [isSending, setIsSending] = useState(false);
  const [draft, setDraft] = useState({
    to: recipientEmail || '',
    subject: initialDraft?.subject || '',
    html: initialDraft?.html || '',
  });

  useEffect(() => {
    if (!isOpen) return;
    setDraft({
      to: recipientEmail || initialDraft?.to || '',
      subject: initialDraft?.subject || '',
      html: initialDraft?.html || '',
    });
    setSelectedTemplateId(initialTemplateId || '');
    setMode('preview');
  }, [isOpen, recipientEmail, initialDraft, initialTemplateId]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const loadTemplates = async () => {
      setLoadingTemplates(true);
      try {
        const res = await apiClient.get('/email-templates');
        let list = res.data;
        if (list?.data && Array.isArray(list.data)) list = list.data;
        else if (list?.templates && Array.isArray(list.templates)) list = list.templates;
        const safeList = Array.isArray(list) ? list : [];
        if (!active) return;
        setTemplates(safeList);

        if (initialTemplateId) {
          const found = safeList.find((t) => String(t.id) === String(initialTemplateId));
          if (found) {
            setDraft((prev) => ({
              ...prev,
              subject: interpolateSubject(found.title || found.name || '', { name: recipientName, ...context }),
              html: buildEmailHtmlFromTemplate(found, { name: recipientName, email: recipientEmail, ...context }),
            }));
          }
        }
      } catch (err) {
        console.error('Failed to load email templates:', err);
      } finally {
        if (active) setLoadingTemplates(false);
      }
    };
    loadTemplates();
    return () => {
      active = false;
    };
  }, [isOpen, initialTemplateId]);

  const handleTemplateSelect = (tplId) => {
    setSelectedTemplateId(tplId);
    if (!tplId) {
      if (initialDraft) {
        setDraft((prev) => ({
          ...prev,
          subject: initialDraft.subject || '',
          html: initialDraft.html || '',
        }));
      }
      return;
    }
    const tpl = templates.find((t) => String(t.id) === String(tplId));
    if (!tpl) return;
    const mergedContext = { name: recipientName, email: draft.to, ...context };
    setDraft((prev) => ({
      ...prev,
      subject: interpolateSubject(tpl.title || tpl.name || '', mergedContext),
      html: buildEmailHtmlFromTemplate(tpl, mergedContext),
    }));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const to = draft.to.trim();
    const subject = draft.subject.trim();
    const html = draft.html.trim();

    if (!to) {
      toast.error('Please enter a recipient email address.');
      return;
    }
    if (!subject || !html) {
      toast.error('Subject and email message are required.');
      return;
    }

    setIsSending(true);
    try {
      if (onSend) {
        await onSend({ to, subject, html });
      } else {
        const companyId = user?.company?.id || user?.companyId;
        await notificationService.send({
          title: subject,
          message: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500) || subject,
          type: 'email',
          recipientFilter: 'custom',
          recipientEmails: [to],
          companyId,
          metadata: {
            type: 'CUSTOM_EMAIL',
            recipientType,
            templateId: selectedTemplateId || undefined,
            useCustomHtml: true,
            customHtml: html,
          },
        });
      }
      toast.success(`Email sent to ${to}`);
      onClose();
    } catch (err) {
      console.error('Send email failed:', err);
      toast.error(err?.response?.data?.message || 'Failed to send email.');
    } finally {
      setIsSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="bg-card w-full max-w-2xl rounded-2xl shadow-xl border border-border overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-border flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Mail size={16} className="text-primary" />
              {title}
            </h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            {/* Template Selector */}
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <FileText size={12} className="text-primary" />
                Email Template
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => handleTemplateSelect(e.target.value)}
                disabled={loadingTemplates}
                className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                <option value="">
                  {loadingTemplates
                    ? 'Loading templates...'
                    : initialDraft
                      ? 'Default Generated Draft (Current)'
                      : '-- Choose a saved template or write custom --'}
                </option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name || tpl.title} {tpl.title ? `— "${tpl.title}"` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* To & Subject */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                  To ({recipientType}) *
                </label>
                <input
                  type="email"
                  required
                  value={draft.to}
                  onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
                  placeholder="recipient@company.com"
                  className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                  Subject *
                </label>
                <input
                  type="text"
                  required
                  value={draft.subject}
                  onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))}
                  placeholder="Email subject line"
                  className="mt-1 w-full border border-border rounded-lg px-3 py-2 text-xs bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>

            {/* Preview / Edit Toggle */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">
                  Message Preview / HTML
                </label>
                <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/40">
                  <button
                    type="button"
                    onClick={() => setMode('preview')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${
                      mode === 'preview' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                    }`}
                  >
                    <Eye size={12} /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md transition ${
                      mode === 'edit' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                    }`}
                  >
                    <Code2 size={12} /> Edit HTML
                  </button>
                </div>
              </div>

              {mode === 'preview' ? (
                <div className="border border-border rounded-xl bg-white text-slate-900 p-4 overflow-auto min-h-[200px] max-h-[340px]">
                  {draft.html ? (
                    // Sandboxed: template HTML can never run script on this page.
                    <iframe title="Email preview" sandbox="" srcDoc={draft.html} className="w-full min-h-[300px] border-0 bg-white" />
                  ) : (
                    <p className="text-xs text-slate-400 italic">
                      Select a template above or switch to &ldquo;Edit HTML&rdquo; to compose your email.
                    </p>
                  )}
                </div>
              ) : (
                <textarea
                  rows={11}
                  value={draft.html}
                  onChange={(e) => setDraft((d) => ({ ...d, html: e.target.value }))}
                  placeholder="<p>Write your HTML or plain text email here...</p>"
                  className="w-full border border-border rounded-xl p-3 text-xs font-mono bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              )}
            </div>
          </div>

          <div className="px-6 py-4 border-t border-border flex items-center justify-between gap-2 shrink-0 bg-muted/20">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-muted-foreground rounded-xl hover:bg-muted/60 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSending}
              className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold rounded-xl flex items-center gap-2 disabled:opacity-60 transition-colors"
            >
              {isSending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              {isSending ? 'Sending...' : sendLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SendEmailModal;
