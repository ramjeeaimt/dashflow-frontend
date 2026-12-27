import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, FileText, Maximize2, Paperclip, Send, Sparkles, X } from 'lucide-react';
import assistantService from '../../../services/assistant.service';

const STORAGE_KEY = 'dashflow-assistant-thread';

const welcome = {
  id: 'welcome',
  role: 'assistant',
  kind: 'text',
  text: 'Ask me to do something in Dashflow. Attach an image or a PDF and it stays in the thread. Say “remind me to…” when you want a reminder. Each plan has a monthly token allowance.',
};

const loadThread = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) && saved.length ? saved : [welcome];
  } catch {
    return [welcome];
  }
};

const filePreview = (file) => new Promise((resolve) => {
  if (file.size > 1_200_000) {
    resolve(URL.createObjectURL(file));
    return;
  }
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => resolve(URL.createObjectURL(file));
  reader.readAsDataURL(file);
});

const fileKind = (file) => {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) return 'pdf';
  return null;
};

export const AssistantPanel = ({ compact = false, onClose, onNavigate }) => {
  const [messages, setMessages] = useState(loadThread);
  const [usage, setUsage] = useState(null);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      /* A large PDF preview can exceed the browser's storage. The thread still stays on screen. */
    }
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    assistantService.usage().then(setUsage).catch(() => {});
  }, []);

  const usedPct = usage ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;

  const onFiles = (list) => {
    const next = Array.from(list || []).filter(fileKind).slice(0, 4);
    setFiles((prev) => [...prev, ...next].slice(0, 4));
  };

  const send = async () => {
    const message = text.trim();
    if ((!message && files.length === 0) || sending) return;
    const pending = files;
    setSending(true);
    const previews = await Promise.all(pending.map((file) => filePreview(file)));
    const userBubbles = [
      message && { id: `u-${Date.now()}`, role: 'user', kind: 'text', text: message },
      ...pending.map((file, i) => ({
        id: `f-${Date.now()}-${i}`,
        role: 'user',
        kind: fileKind(file),
        name: file.name,
        url: previews[i],
      })),
    ].filter(Boolean);

    setMessages((prev) => [...prev, ...userBubbles]);
    setText('');
    setFiles([]);
    try {
      const result = await assistantService.chat(message, pending);
      setUsage(result.usage);
      setMessages((prev) => [...prev, ...(result.bubbles || [])]);
    } catch (err) {
      const data = err?.response?.data;
      const payload = data?.data || data;
      if (payload?.usage) setUsage(payload.usage);
      const overLimit = err?.response?.status === 402;
      setMessages((prev) => [
        ...prev,
        {
          id: `limit-${Date.now()}`,
          role: 'assistant',
          kind: overLimit ? 'limit' : 'text',
          text: payload?.message || 'I could not answer that just now. Try again in a moment.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className={compact ? 'border-b border-border px-4 py-3' : 'mb-3 rounded-2xl border border-border bg-card px-4 py-3'}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">Ask Dashflow</p>
              <p className="text-xs text-muted-foreground truncate">
                {usage ? `${usage.plan} plan` : 'Token allowance'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <p className="text-[11px] text-muted-foreground">
              {usage ? `${usage.used.toLocaleString()} / ${usage.limit.toLocaleString()}` : '…'}
            </p>
            {compact && (
              <>
                <Link
                  to="/assistant"
                  onClick={() => onClose?.()}
                  title="Open full page"
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Ask Dashflow"
                  title="Close"
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${usedPct}%` }} />
        </div>
      </div>

      <div className={`flex-1 space-y-3 overflow-y-auto ${compact ? 'px-4 py-3' : 'pr-1'}`}>
        {messages.map((bubble) => (
          <Bubble key={bubble.id} bubble={bubble} onNavigate={onNavigate} />
        ))}
        {sending && (
          <div className="flex">
            <div className="rounded-2xl rounded-bl-md border border-border bg-card px-3 py-2 text-sm text-muted-foreground">
              Thinking…
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className={compact ? 'border-t border-border bg-card px-3 py-3' : ''}>
        {files.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {files.map((file) => (
              <span key={file.name} className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-1 text-xs">
                {file.name}
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((f) => f !== file))}
                  aria-label={`Remove ${file.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <form
          className="flex items-end gap-2 rounded-2xl border border-border bg-background p-2"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/*,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              onFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
            onClick={() => fileRef.current?.click()}
            aria-label="Attach an image or PDF"
          >
            <Paperclip className="h-4 w-4" />
          </button>
          <textarea
            value={text}
            rows={1}
            placeholder="Ask, or say remind me to…"
            className="max-h-28 flex-1 resize-none bg-transparent px-1 py-2 text-sm outline-none"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <button
            type="submit"
            disabled={sending}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-white disabled:opacity-50"
            aria-label="Send"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};

const Bubble = ({ bubble, onNavigate }) => {
  const mine = bubble.role === 'user';
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
          mine
            ? 'rounded-br-md bg-primary text-white'
            : 'rounded-bl-md border border-border bg-card text-foreground'
        }`}
      >
        {bubble.kind === 'text' || bubble.kind === 'limit' ? (
          <p className={`whitespace-pre-wrap leading-relaxed ${bubble.kind === 'limit' && !mine ? 'text-amber-700' : ''}`}>
            {bubble.text}
          </p>
        ) : null}
        {bubble.kind === 'image' && (
          <img src={bubble.url} alt={bubble.name || 'Attached image'} className="max-h-64 rounded-xl" />
        )}
        {bubble.kind === 'pdf' && (
          <div className="space-y-2">
            <p className={`flex items-center gap-1.5 text-xs font-medium ${mine ? 'text-white/80' : 'text-muted-foreground'}`}>
              <FileText className="h-3.5 w-3.5" /> {bubble.name || 'PDF'}
            </p>
            <iframe title={bubble.name || 'PDF'} src={bubble.url} className="h-56 w-full rounded-xl bg-white" />
          </div>
        )}
        {bubble.kind === 'reminder' && (
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Bell className="h-3.5 w-3.5" /> Reminder saved
            </p>
            <p className="font-medium">{bubble.title}</p>
            <p className="text-muted-foreground">{bubble.detail}</p>
            {bubble.when && (
              <p className="text-xs text-muted-foreground">{new Date(bubble.when).toLocaleString()}</p>
            )}
          </div>
        )}
        {bubble.kind === 'done' && (
          <div className="space-y-1">
            <p className="font-medium">{bubble.title}</p>
            <p className="text-muted-foreground">{bubble.detail}</p>
            {bubble.href && (
              <Link to={bubble.href} onClick={() => onNavigate?.()} className="inline-flex text-xs font-medium text-primary">
                Open
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AssistantPanel;
