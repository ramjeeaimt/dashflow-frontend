import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  BellOff,
  Bell,
  Copy,
  FileText,
  Hash,
  Loader2,
  Lock,
  LogOut,
  Pin,
  Search,
  Star,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import apiClient from '../../../api/client';
import { API_ENDPOINTS } from '../../../api/endpoints';

const endpoints = API_ENDPOINTS.TEAM_CHAT;
const unwrap = (res) => res?.data?.data ?? res?.data;
const date = (value) =>
  value
    ? new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Unknown';
const inputClass =
  'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground disabled:opacity-70';

export default function ChannelDetailsModal({
  channel,
  currentUserId,
  initialTab = 'about',
  onClose,
  onUpdated,
  onAddMembers,
  onMessageMember,
  onOpenThread,
  onLeft,
}) {
  const [tab, setTab] = useState(initialTab);
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState({ name: '', topic: '', description: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemsError, setItemsError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const listRequest = useRef(0);
  const closeRef = useRef(null);
  const dialogRef = useRef(null);
  const isDm = channel.type === 'dm';

  const loadDetail = async () => {
    const data = unwrap(await apiClient.get(endpoints.CHANNEL(channel.id)));
    setDetail(data);
    setForm({ name: data.name || '', topic: data.topic || '', description: data.description || '' });
  };

  useEffect(() => {
    let active = true;
    apiClient
      .get(endpoints.CHANNEL(channel.id))
      .then((res) => {
        if (!active) return;
        const data = unwrap(res);
        setDetail(data);
        setForm({ name: data.name || '', topic: data.topic || '', description: data.description || '' });
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Could not load channel details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const previous = document.activeElement;
    closeRef.current?.focus();
    return () => {
      active = false;
      previous?.focus?.();
    };
  }, [channel.id]);

  const loadItems = async (before) => {
    const request = ++listRequest.current;
    setLoadingItems(true);
    setItemsError('');
    try {
      const data =
        unwrap(
          await apiClient.get(endpoints.MESSAGES(channel.id), {
            params: { [tab === 'pins' ? 'pinnedOnly' : 'filesOnly']: true, ...(before ? { before } : {}) },
          }),
        ) || [];
      if (request !== listRequest.current) return;
      const newestFirst = [...data].reverse();
      setItems((prev) =>
        before ? [...prev, ...newestFirst.filter((m) => !prev.some((p) => p.id === m.id))] : newestFirst,
      );
      setHasMore(data.length >= 200);
    } catch (err) {
      if (request === listRequest.current)
        setItemsError(err?.response?.data?.message || 'Could not load messages.');
    } finally {
      if (request === listRequest.current) setLoadingItems(false);
    }
  };

  useEffect(() => {
    setItems([]);
    setHasMore(false);
    if (tab === 'pins' || tab === 'files') loadItems();
    return () => {
      listRequest.current += 1;
    };
  }, [tab, channel.id]);

  const save = async (payload) => {
    setSaving(true);
    try {
      const updated = unwrap(await apiClient.patch(endpoints.CHANNEL(channel.id), payload));
      setDetail(updated);
      setForm({
        name: updated.name || '',
        topic: updated.topic || '',
        description: updated.description || '',
      });
      onUpdated(updated);
      toast.success('Channel updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update channel.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStar = async () => {
    setSaving(true);
    try {
      const updated = unwrap(
        await apiClient.patch(endpoints.PREFERENCES(channel.id), { isStarred: !detail.isStarred }),
      );
      setDetail((prev) => ({ ...prev, ...updated }));
      onUpdated({ ...channel, ...updated });
    } catch {
      toast.error('Could not update favorite.');
    } finally {
      setSaving(false);
    }
  };

  const toggleMute = async () => {
    setSaving(true);
    try {
      const updated = unwrap(
        await apiClient.patch(endpoints.PREFERENCES(channel.id), { isMuted: !detail.isMuted }),
      );
      setDetail((prev) => ({ ...prev, ...updated }));
      onUpdated({ ...channel, ...updated });
      toast.success(updated.isMuted ? 'Muted. You will only hear @mentions here.' : 'Notifications on');
    } catch {
      toast.error('Could not update notifications.');
    } finally {
      setSaving(false);
    }
  };

  const leaveChannel = async () => {
    const owner = detail?.canManage ? ' You are an owner, so another member will become the owner.' : '';
    if (!window.confirm(`Leave #${channel.name}?${owner}`)) return;
    setSaving(true);
    try {
      await apiClient.post(endpoints.LEAVE(channel.id));
      toast.success(`You left #${channel.name}`);
      onClose();
      onLeft?.(channel.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not leave the channel.');
    } finally {
      setSaving(false);
    }
  };

  const removeMember = async (member) => {
    if (!window.confirm(`Remove ${member.name} from this private channel?`)) return;
    setSaving(true);
    try {
      await apiClient.delete(endpoints.MEMBER(channel.id, member.userId));
      await loadDetail();
      toast.success('Member removed');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove member.');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    ['about', 'About'],
    ['members', 'Members'],
    ['files', 'Files'],
    ['pins', 'Pins'],
    ...(!isDm ? [['settings', 'Settings']] : []),
  ];
  const visibleMembers = (detail?.members || []).filter((member) =>
    member.name.toLowerCase().includes(memberSearch.toLowerCase()),
  );
  const canInvite = detail && !isDm && !detail.isArchived && (channel.type === 'public' || detail.canManage);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="channel-details-title"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-xl"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
          if (event.key !== 'Tab') return;
          const controls = [
            ...dialogRef.current.querySelectorAll(
              'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), a[href]',
            ),
          ];
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <div className="p-5 pb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="channel-details-title"
              className="flex items-center gap-2 text-lg font-semibold text-foreground"
            >
              {isDm ? (
                <Users size={20} />
              ) : channel.type === 'private' ? (
                <Lock size={20} />
              ) : (
                <Hash size={20} />
              )}
              <span className="truncate">{isDm ? channel.name : detail?.name || channel.name}</span>
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {isDm
                ? 'Conversation details'
                : `${channel.type === 'private' ? 'Private · Invite only' : 'Public · Everyone in your company can read and join'}`}
              {detail?.isArchived ? ' · Archived' : ''}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close channel details"
            className="rounded-lg p-1.5 hover:bg-muted"
          >
            <X size={18} />
          </button>
        </div>
        <div
          className="flex gap-1 px-5 overflow-x-auto border-b border-border"
          role="tablist"
          aria-label="Channel details"
        >
          {tabs.map(([key, label]) => (
            <button
              key={key}
              id={`channel-tab-${key}`}
              role="tab"
              aria-selected={tab === key}
              aria-controls="channel-detail-panel"
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-3 text-xs font-semibold border-b-2 whitespace-nowrap ${tab === key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
            >
              {label}
              {key === 'members' && detail ? ` (${detail.members.length})` : ''}
            </button>
          ))}
        </div>
        <div
          id="channel-detail-panel"
          role="tabpanel"
          aria-labelledby={`channel-tab-${tab}`}
          className="p-5 overflow-y-auto space-y-4"
        >
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 size={16} className="animate-spin" /> Loading details…
            </p>
          ) : error ? (
            <p role="alert" className="text-sm text-red-500">
              {error}
            </p>
          ) : (
            detail && (
              <>
                {tab === 'about' && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={toggleStar}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs hover:bg-muted disabled:opacity-50"
                      >
                        <Star size={14} className={detail.isStarred ? 'fill-amber-400 text-amber-500' : ''} />
                        {detail.isStarred ? 'Remove from favorites' : 'Add to favorites'}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={toggleMute}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs hover:bg-muted disabled:opacity-50"
                      >
                        {detail.isMuted ? <Bell size={14} /> : <BellOff size={14} />}
                        {detail.isMuted ? 'Unmute notifications' : 'Mute notifications'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const url = new URL(window.location.href);
                            url.searchParams.set('channel', channel.id);
                            await navigator.clipboard.writeText(url.toString());
                            toast.success('Channel link copied');
                          } catch {
                            toast.error('Could not copy channel link.');
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs hover:bg-muted"
                      >
                        <Copy size={14} /> Copy link
                      </button>
                      {!isDm && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={leaveChannel}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs hover:bg-muted disabled:opacity-50"
                        >
                          <LogOut size={14} /> Leave channel
                        </button>
                      )}
                    </div>
                    {!isDm && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          save(form);
                        }}
                        className="space-y-4"
                      >
                        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
                          Channel name
                          <input
                            aria-label="Channel name"
                            required
                            maxLength={120}
                            value={form.name}
                            disabled={!detail.canManage || saving}
                            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                            className={inputClass}
                          />
                        </label>
                        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
                          Topic
                          <input
                            aria-label="Channel topic"
                            maxLength={255}
                            placeholder="Add a short topic"
                            value={form.topic}
                            disabled={!detail.canManage || saving}
                            onChange={(e) => setForm((prev) => ({ ...prev, topic: e.target.value }))}
                            className={inputClass}
                          />
                        </label>
                        <label className="block space-y-1 text-xs font-medium text-muted-foreground">
                          Description
                          <textarea
                            aria-label="Channel description"
                            rows={3}
                            maxLength={255}
                            placeholder="What is this channel for?"
                            value={form.description}
                            disabled={!detail.canManage || saving}
                            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                            className={inputClass}
                          />
                        </label>
                        {detail.canManage ? (
                          <button
                            type="submit"
                            disabled={saving || !form.name.trim()}
                            className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                          >
                            {saving ? 'Saving…' : 'Save details'}
                          </button>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            The channel owner can edit these details.
                          </p>
                        )}
                      </form>
                    )}
                    <div className="rounded-xl border border-border p-4 text-xs text-muted-foreground space-y-2">
                      <p>
                        Created by <span className="font-medium text-foreground">{detail.creatorName}</span>{' '}
                        on {date(detail.createdAt)}
                      </p>
                      <p>
                        {detail.members.length} members · {detail.messageCount} messages, including thread
                        replies
                      </p>
                    </div>
                  </>
                )}
                {tab === 'members' && (
                  <>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search size={14} className="absolute left-3 top-3 text-muted-foreground" />
                        <input
                          aria-label="Find a channel member"
                          placeholder="Find a member…"
                          value={memberSearch}
                          onChange={(e) => setMemberSearch(e.target.value)}
                          className={`${inputClass} pl-9`}
                        />
                      </div>
                      {canInvite && (
                        <button
                          type="button"
                          onClick={onAddMembers}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground"
                        >
                          <UserPlus size={14} /> Add people
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-border">
                      {visibleMembers.map((member) => (
                        <div key={member.userId} className="flex items-center gap-3 py-3">
                          <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                            {member.avatar ? (
                              <img
                                src={member.avatar}
                                alt=""
                                className="w-full h-full rounded-lg object-cover"
                              />
                            ) : (
                              member.name.slice(0, 2).toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-foreground truncate">
                              {member.name}
                              {member.userId === currentUserId ? ' (you)' : ''}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {member.role === 'owner' ? 'Owner' : 'Member'}
                              {member.designation ? ` · ${member.designation}` : ''}
                              {!member.active ? ' · Inactive' : ''}
                            </p>
                          </div>
                          {member.active && member.userId !== currentUserId && (
                            <button
                              type="button"
                              onClick={() => onMessageMember(member.userId)}
                              className="text-xs text-primary hover:underline"
                            >
                              Message
                            </button>
                          )}
                          {detail.canManage && channel.type === 'private' && member.role !== 'owner' && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => removeMember(member)}
                              className="text-xs text-red-500 hover:underline disabled:opacity-50"
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      ))}
                      {visibleMembers.length === 0 && (
                        <p className="text-sm text-muted-foreground py-4">No members found.</p>
                      )}
                    </div>
                    {channel.type === 'public' && (
                      <p className="text-xs text-muted-foreground">
                        Public channels are open to everyone in your company. Members appear here after
                        joining or opening the channel.
                      </p>
                    )}
                  </>
                )}
                {(tab === 'files' || tab === 'pins') && (
                  <>
                    <p className="text-xs text-muted-foreground">
                      {tab === 'files'
                        ? 'Files shared in this conversation, including thread replies.'
                        : 'Pinned messages from the entire conversation, including threads.'}
                    </p>
                    {items.map((message) => (
                      <article key={message.id} className="rounded-xl border border-border p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>
                            {message.senderName} · {date(message.createdAt)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenThread(message)}
                            className="text-primary hover:underline"
                          >
                            View conversation
                          </button>
                        </div>
                        {tab === 'pins' && (
                          <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                            {message.content || 'Shared a file'}
                          </p>
                        )}
                        {(message.attachments || [])
                          .filter((file) => /^https:\/\//i.test(file.url))
                          .map((file, i) => (
                            <a
                              key={i}
                              href={file.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-xs text-primary hover:bg-muted"
                            >
                              <FileText size={16} className="shrink-0" />
                              <span className="break-all">{file.name}</span>
                              <span className="ml-auto shrink-0">Open ↗</span>
                            </a>
                          ))}
                      </article>
                    ))}
                    {loadingItems && (
                      <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 size={14} className="animate-spin" /> Loading…
                      </p>
                    )}
                    {itemsError && (
                      <div role="alert" className="text-sm text-red-500">
                        {itemsError}{' '}
                        <button
                          type="button"
                          onClick={() =>
                            loadItems(items.length ? items[items.length - 1].createdAt : undefined)
                          }
                          className="underline"
                        >
                          Retry
                        </button>
                      </div>
                    )}
                    {!loadingItems && !itemsError && items.length === 0 && (
                      <div className="py-8 text-center text-sm text-muted-foreground">
                        {tab === 'files' ? (
                          <FileText className="mx-auto mb-2" />
                        ) : (
                          <Pin className="mx-auto mb-2" />
                        )}
                        {tab === 'files'
                          ? 'No files shared yet.'
                          : 'No pinned messages yet. Pin a message to keep it here.'}
                      </div>
                    )}
                    {hasMore && !loadingItems && (
                      <button
                        type="button"
                        onClick={() => loadItems(items[items.length - 1]?.createdAt)}
                        className="rounded-lg border border-border px-3 py-2 text-xs"
                      >
                        Load more
                      </button>
                    )}
                  </>
                )}
                {tab === 'settings' && (
                  <>
                    <div className="rounded-xl border border-border p-4 space-y-2">
                      <h3 className="text-sm font-semibold text-foreground">Channel access</h3>
                      <p className="text-xs text-muted-foreground">
                        {channel.type === 'private'
                          ? 'Only invited members can read this channel. The owner manages invitations and member removal.'
                          : 'Everyone in your company can find, read, and join this channel.'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border p-4 space-y-3">
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Archive size={16} />
                        {detail.isArchived ? 'Restore channel' : 'Archive channel'}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {detail.isArchived
                          ? 'Restore this channel to allow new messages and invitations.'
                          : 'Archiving keeps message history and files available. New messages and invitations are disabled until the owner restores it.'}
                      </p>
                      {detail.canManage ? (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            if (
                              window.confirm(`${detail.isArchived ? 'Restore' : 'Archive'} #${detail.name}?`)
                            )
                              save({ isArchived: !detail.isArchived });
                          }}
                          className="rounded-lg border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
                        >
                          {detail.isArchived ? 'Restore channel' : 'Archive channel'}
                        </button>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Only the channel owner can change this setting.
                        </p>
                      )}
                    </div>
                  </>
                )}
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
