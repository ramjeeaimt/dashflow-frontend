import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import Icon from '../../../components/AppIcon';
import documentsService, { apiErrorMessage } from '../../../services/documents.service';
import Modal, { Btn } from './Modal';
import { formatDate, formatDateTime } from '../constants';

/**
 * Publish a document (usually a policy) to every employee's "My documents",
 * and see who has confirmed reading it.
 */
const PublishModal = ({ open, onClose, doc, beforePublish, onChanged }) => {
  const [published, setPublished] = useState(false);
  const [requireAck, setRequireAck] = useState(true);
  const [saving, setSaving] = useState(false);
  const [acks, setAcks] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open || !doc) return;
    setPublished(!!doc.isPublished);
    setRequireAck(doc.isPublished ? !!doc.requireAcknowledgement : true);
    setAcks(null);
    setSearch('');
    if (doc.isPublished) {
      documentsService.acknowledgements(doc.id).then(setAcks).catch(() => setAcks(null));
    }
  }, [open, doc]);

  const save = async (nextPublished) => {
    setSaving(true);
    try {
      if (nextPublished && beforePublish) await beforePublish();
      const updated = await documentsService.publish(doc.id, { published: nextPublished, requireAcknowledgement: requireAck });
      toast.success(nextPublished ? 'Published to all employees' : 'Unpublished');
      onChanged?.(updated);
      setPublished(nextPublished);
      if (nextPublished) documentsService.acknowledgements(doc.id).then(setAcks).catch(() => {});
      else setAcks(null);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not update'));
    } finally {
      setSaving(false);
    }
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (acks?.employees || []).filter(
      (r) =>
        (filter === 'all' || (filter === 'pending' ? !r.acknowledgedAt : !!r.acknowledgedAt)) &&
        (!q || [r.name, r.email, r.department].some((v) => String(v || '').toLowerCase().includes(q))),
    );
  }, [acks, filter, search]);

  const pct = acks?.total ? Math.round((acks.acknowledged / acks.total) * 100) : 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={published ? 'Published to employees' : 'Publish to employees'}
      subtitle={doc?.title}
      size="lg"
      footer={
        published ? (
          <>
            <Btn variant="ghost" className="mr-auto text-destructive" onClick={() => save(false)} loading={saving}>
              Unpublish
            </Btn>
            <Btn onClick={() => save(true)} loading={saving}>Save settings</Btn>
            <Btn variant="primary" onClick={onClose}>Done</Btn>
          </>
        ) : (
          <>
            <Btn onClick={onClose}>Cancel</Btn>
            <Btn variant="primary" icon="Globe" onClick={() => save(true)} loading={saving}>
              Publish
            </Btn>
          </>
        )
      }
    >
      <div className="p-5 space-y-4">
        {!published && (
          <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-foreground">
            <p className="font-medium">Every employee will see this under <b>My documents → Company policies</b>.</p>
            <p className="mt-1 text-muted-foreground text-xs">They get a notification now. Edits you make later show up for them straight away.</p>
          </div>
        )}
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={requireAck} onChange={(e) => setRequireAck(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-border" />
          <span>
            <span className="text-foreground">Ask employees to confirm they've read it</span>
            <span className="block text-xs text-muted-foreground">They'll see an “I have read and understood” button.</span>
          </span>
        </label>

        {published && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Published {formatDate(doc?.publishedAt)}</span>
              {acks && (
                <span>
                  <b className="text-foreground">{acks.acknowledged}</b> of {acks.total} confirmed
                </span>
              )}
            </div>
            {acks && (
              <div className="h-2 rounded-full bg-muted overflow-hidden" aria-label={`${pct}% confirmed`}>
                <div className="h-full bg-success transition-all" style={{ width: `${pct}%` }} />
              </div>
            )}
            <div className="flex items-center gap-2">
              <div className="flex rounded-md border border-border p-0.5 bg-muted/40 text-xs">
                {[
                  ['pending', 'Not yet'],
                  ['done', 'Confirmed'],
                  ['all', 'Everyone'],
                ].map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setFilter(k)}
                    className={`px-2.5 h-7 rounded ${filter === k ? 'bg-card text-foreground shadow-sm font-medium' : 'text-muted-foreground'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="relative flex-1">
                <Icon name="Search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search people"
                  className="w-full h-8 rounded-md border border-border bg-background pl-8 pr-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-border rounded-lg border border-border">
              {!acks && (
                <div className="py-8 flex justify-center text-muted-foreground">
                  <Icon name="Loader2" size={18} className="animate-spin" />
                </div>
              )}
              {acks && rows.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nobody here.</p>}
              {rows.map((r) => (
                <div key={r.employeeId} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-foreground truncate">{r.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{[r.designation, r.department].filter(Boolean).join(' · ') || r.email}</p>
                  </div>
                  {r.acknowledgedAt ? (
                    <span className="inline-flex items-center gap-1 text-xs text-success">
                      <Icon name="CheckCircle2" size={14} /> {formatDateTime(r.acknowledgedAt)}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Not yet</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export default PublishModal;
