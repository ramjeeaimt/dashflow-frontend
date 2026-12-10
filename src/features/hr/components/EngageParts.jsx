import React, { useState } from 'react';
import { Badge, Btn, Icon, Textarea, fmtDate, fmtDateTime, label } from '../ui';

export const CATEGORY_TONE = { general: 'gray', policy: 'blue', event: 'violet', celebration: 'green', urgent: 'red' };

export const AnnouncementCard = ({ a, actions }) => (
  <article className={`bg-card border rounded-xl p-4 ${a.pinned ? 'border-primary/40' : 'border-border'}`}>
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {a.pinned && <Icon name="Pin" size={14} className="text-primary" aria-label="Pinned" />}
          <h3 className="font-semibold text-foreground">{a.title}</h3>
          <Badge tone={CATEGORY_TONE[a.category]}>{label(a.category)}</Badge>
        </div>
        <div className="text-xs text-muted-foreground mt-0.5">{a.createdByName || 'HR'} · {fmtDate(a.createdAt)}{a.expiresOn ? ` · until ${fmtDate(a.expiresOn)}` : ''}</div>
      </div>
      {actions}
    </div>
    <p className="mt-2 text-sm text-foreground whitespace-pre-wrap">{a.body}</p>
  </article>
);

export const TicketThread = ({ ticket, onComment, busy }) => {
  const [text, setText] = useState('');
  return (
    <div className="space-y-3">
      <div className="bg-muted/40 rounded-lg p-3 text-sm whitespace-pre-wrap">{ticket.description}</div>
      {(ticket.comments || []).map((c, i) => (
        <div key={i} className={`rounded-lg p-3 text-sm ${c.fromHr ? 'bg-primary/5 border border-primary/20' : 'border border-border'}`}>
          <div className="text-xs text-muted-foreground mb-1">{c.authorName}{c.fromHr ? ' (HR)' : ''} · {fmtDateTime(c.at)}</div>
          <p className="whitespace-pre-wrap">{c.text}</p>
        </div>
      ))}
      {!['closed'].includes(ticket.status) && (
        <div className="flex gap-2 items-end">
          <Textarea aria-label="Reply" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" className="min-h-[60px]" />
          <Btn variant="primary" icon="Send" loading={busy} disabled={!text.trim()} onClick={async () => { if (await onComment(text.trim())) setText(''); }}>Send</Btn>
        </div>
      )}
    </div>
  );
};
