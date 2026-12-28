import React, { useEffect, useRef, useState } from 'react';
import { FileText, Paperclip, Send, Smile, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import apiClient from '../../../api/client';
import { API_ENDPOINTS } from '../../../api/endpoints';

const QUICK_EMOJIS = ['👍', '❤️', '🎉', '😂', '👀', '🚀', '✅', '🔥'];

export default function ChatComposer({
  placeholder = 'Message...',
  members = [],
  onSend,
  onTyping,
  draftKey,
}) {
  const [text, setText] = useState(() => {
    try { return draftKey ? sessionStorage.getItem(draftKey) || '' : ''; } catch { return ''; }
  });
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [mentionQuery, setMentionQuery] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!draftKey) return;
    try {
      if (text) sessionStorage.setItem(draftKey, text);
      else sessionStorage.removeItem(draftKey);
    } catch { /* Sending still works if browser storage is unavailable. */ }
  }, [draftKey, text]);

  const filteredMentions = mentionQuery === null
    ? []
    : members
        .filter((m) => m.name.toLowerCase().includes(mentionQuery.toLowerCase()))
        .slice(0, 6);

  const handleChange = (val) => {
    setText(val);
    onTyping?.();
    const match = val.match(/(?:^|\s)@([A-Za-z0-9_.-]*)$/);
    setMentionQuery(match ? match[1] : null);
  };

  const insertMention = (member) => {
    const replaced = text.replace(/@([A-Za-z0-9_.-]*)$/, `@${member.name} `);
    setText(replaced);
    setMentionQuery(null);
  };

  const handleUpload = async (files) => {
    const list = Array.from(files || []).slice(0, 4);
    if (!list.length) return;
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of list) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await apiClient.post(API_ENDPOINTS.TEAM_CHAT.UPLOAD, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        const data = res?.data?.data ?? res?.data;
        if (data?.url) uploaded.push(data);
      }
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'File upload failed');
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if ((!text.trim() && attachments.length === 0) || sending || uploading) return;
    setSending(true);
    try {
      await onSend({ content: text.trim(), attachments });
      setText('');
      setAttachments([]);
      setMentionQuery(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not send message. Your draft has been kept.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="relative border-t border-border bg-card p-3">
      {/* @mention autocomplete */}
      {filteredMentions.length > 0 && (
        <div className="absolute left-3 right-3 bottom-full mb-1 rounded-xl border border-border bg-card shadow-lg py-1 z-20 max-h-48 overflow-y-auto">
          {filteredMentions.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => insertMention(m)}
              className="w-full px-3 py-1.5 text-left text-xs hover:bg-muted flex items-center justify-between"
            >
              <span className="font-medium text-foreground">@{m.name}</span>
              {m.designation && <span className="text-muted-foreground">{m.designation}</span>}
            </button>
          ))}
        </div>
      )}

      {/* Pending attachments */}
      {attachments.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {attachments.map((att, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-background text-xs"
            >
              <FileText className="w-3.5 h-3.5 text-primary" />
              <span className="max-w-[140px] truncate">{att.name}</span>
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="rounded-xl border border-border bg-background p-2 flex flex-col gap-1.5">
        <textarea
          value={text}
          rows={1}
          maxLength={8000}
          aria-label={placeholder}
          placeholder={placeholder}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          className="w-full max-h-32 resize-none bg-transparent px-1 py-1 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 relative">
            <input
              ref={fileRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                handleUpload(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              title="Attach file or image"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowEmoji((v) => !v)}
              className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              title="Insert emoji"
            >
              <Smile className="w-4 h-4" />
            </button>
            {showEmoji && (
              <div className="absolute left-0 bottom-9 flex items-center gap-1 p-1.5 rounded-lg border border-border bg-card shadow-lg z-20">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      setText((prev) => `${prev}${emoji}`);
                      setShowEmoji(false);
                    }}
                    className="p-1 rounded hover:bg-muted text-sm"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
            {uploading && <span className="text-[11px] text-muted-foreground ml-1">Uploading...</span>}
          </div>

          <button
            type="button"
            onClick={submit}
            disabled={sending || uploading || (!text.trim() && attachments.length === 0)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
