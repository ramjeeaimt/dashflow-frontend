import React, { useState } from 'react';
import {
  Check,
  FileText,
  MessageSquare,
  Pencil,
  Pin,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';

const QUICK_EMOJIS = ['👍', '❤️', '🎉', '😂', '👀', '🚀', '✅'];

const formatTime = (iso) => {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

const renderContentWithMentions = (text) => {
  if (!text) return null;
  const parts = String(text).split(/(@[A-Za-z0-9_.-]+(?:\s[A-Za-z0-9_.-]+)?)/g);
  return parts.map((part, idx) =>
    part.startsWith('@') ? (
      <span
        key={idx}
        className="px-1 py-0.5 rounded bg-primary/15 text-primary font-medium"
      >
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    ),
  );
};

export default function MessageItem({
  msg,
  grouped = false,
  currentUserId,
  onReact,
  onReply,
  onPin,
  onEdit,
  onDelete,
  hideThreadButton = false,
}) {
  const [showEmojis, setShowEmojis] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(msg.content || '');

  const isMine = msg.senderUserId === currentUserId;
  const reactions = msg.reactions || {};
  const reactionEntries = Object.entries(reactions).filter(([, users]) => Array.isArray(users) && users.length > 0);
  const initials = (msg.senderName || 'U')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSaveEdit = async () => {
    const clean = draft.trim();
    if (!clean) return;
    await onEdit(msg.id, clean);
    setEditing(false);
  };

  return (
    <div
      className={`group relative flex gap-3 px-4 hover:bg-muted/40 transition-colors ${
        grouped ? 'py-0.5' : 'pt-3 pb-1'
      } ${msg.isPinned ? 'bg-amber-500/5 border-l-2 border-amber-500' : ''}`}
    >
      {/* Left Avatar or Hover Time */}
      <div className="w-9 shrink-0 flex justify-center">
        {grouped ? (
          <span className="opacity-0 group-hover:opacity-100 text-[10px] text-muted-foreground pt-1 select-none">
            {formatTime(msg.createdAt)}
          </span>
        ) : msg.senderAvatar ? (
          <img
            src={msg.senderAvatar}
            alt={msg.senderName}
            className="w-9 h-9 rounded-lg object-cover border border-border"
          />
        ) : (
          <div className="w-9 h-9 rounded-lg bg-primary/15 text-primary font-semibold text-xs flex items-center justify-center">
            {initials}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 min-w-0">
        {!grouped && (
          <div className="flex items-baseline gap-2 mb-0.5">
            <span className="text-sm font-semibold text-foreground">{msg.senderName}</span>
            <span className="text-[11px] text-muted-foreground">{formatTime(msg.createdAt)}</span>
            {msg.isPinned && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                <Pin className="w-2.5 h-2.5" /> Pinned
              </span>
            )}
          </div>
        )}

        {editing ? (
          <div className="space-y-2 my-1">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSaveEdit();
                } else if (e.key === 'Escape') {
                  setEditing(false);
                }
              }}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveEdit}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-primary-foreground text-xs font-medium"
              >
                <Check className="w-3 h-3" /> Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft(msg.content || '');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="w-3 h-3" /> Cancel
              </button>
            </div>
          </div>
        ) : (
          msg.content && (
            <div className="text-sm text-foreground whitespace-pre-wrap break-words leading-relaxed">
              {renderContentWithMentions(msg.content)}
              {msg.isEdited && (
                <span className="ml-1.5 text-[10px] text-muted-foreground">(edited)</span>
              )}
            </div>
          )
        )}

        {/* Attachments */}
        {Array.isArray(msg.attachments) && msg.attachments.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {msg.attachments.map((att, idx) =>
              att.mimeType?.startsWith('image/') ? (
                <a
                  key={idx}
                  href={att.url}
                  target="_blank"
                  rel="noreferrer"
                  className="block rounded-lg overflow-hidden border border-border max-w-xs hover:opacity-95"
                >
                  <img src={att.url} alt={att.name} className="max-h-56 object-cover" />
                </a>
              ) : (
                <a
                  key={idx}
                  href={att.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-card hover:bg-muted text-xs text-foreground"
                >
                  <FileText className="w-4 h-4 text-primary shrink-0" />
                  <span className="truncate max-w-[180px]">{att.name}</span>
                </a>
              ),
            )}
          </div>
        )}

        {/* Reactions */}
        {reactionEntries.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {reactionEntries.map(([emoji, users]) => {
              const reacted = users.includes(currentUserId);
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onReact(msg.id, emoji)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors ${
                    reacted
                      ? 'bg-primary/15 border-primary/40 text-primary font-medium'
                      : 'bg-card border-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  <span>{emoji}</span>
                  <span>{users.length}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Thread reply count */}
        {!hideThreadButton && (msg.replyCount || 0) > 0 && (
          <button
            type="button"
            onClick={() => onReply(msg)}
            className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {msg.replyCount} {msg.replyCount === 1 ? 'reply' : 'replies'} — View thread
          </button>
        )}
      </div>

      {/* Hover Action Toolbar */}
      <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute right-4 -top-3 flex items-center gap-0.5 rounded-lg border border-border bg-card shadow-md p-0.5 z-10">
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowEmojis((v) => !v)}
            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            title="Add reaction"
          >
            <SmilePlus className="w-3.5 h-3.5" />
          </button>
          {showEmojis && (
            <div className="absolute right-0 top-8 flex items-center gap-1 p-1.5 rounded-lg border border-border bg-card shadow-lg z-20">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onReact(msg.id, emoji);
                    setShowEmojis(false);
                  }}
                  className="p-1 rounded hover:bg-muted text-sm"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        {!hideThreadButton && (
          <button
            type="button"
            onClick={() => onReply(msg)}
            className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
            title="Reply in thread"
          >
            <MessageSquare className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onPin(msg)}
          className={`p-1.5 rounded hover:bg-muted ${
            msg.isPinned ? 'text-amber-500' : 'text-muted-foreground hover:text-foreground'
          }`}
          title={msg.isPinned ? 'Unpin message' : 'Pin message'}
        >
          <Pin className="w-3.5 h-3.5" />
        </button>

        {isMine && (
          <>
            <button
              type="button"
              onClick={() => {
                setDraft(msg.content || '');
                setEditing(true);
              }}
              className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
              title="Edit message"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(msg.id)}
              className="p-1.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
              title="Delete message"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
