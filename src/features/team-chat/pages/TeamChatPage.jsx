import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  Archive,
  BellOff,
  ChevronDown,
  FileText,
  Info,
  Star,
  Hash,
  Lock,
  MessageSquare,
  Pin,
  Plus,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import apiClient from '../../../api/client';
import { API_ENDPOINTS } from '../../../api/endpoints';
import ChannelDetailsModal from '../components/ChannelDetailsModal';
import useAuthStore from '../../../store/useAuthStore';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import MessageItem from '../components/MessageItem';
import ChatComposer from '../components/ChatComposer';
import { setActiveChatChannel } from '../../../utils/activeChat';
import { connectRealtime } from '../../../services/realtimeSocket';

const endpoints = API_ENDPOINTS.TEAM_CHAT;
const PAGE_SIZE = 200; // same as the API
const unwrap = (res) => res?.data?.data ?? res?.data;

export default function TeamChatPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedChannelRef = useRef(searchParams.get('channel'));
  const user = useAuthStore((s) => s.user);
  const currentUserId = user?.id;
  const currentUserName =
    [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.name || user?.email || 'Me';

  const [channels, setChannels] = useState([]);
  const [dms, setDms] = useState([]);
  const [members, setMembers] = useState([]);
  const [activeChannelId, setActiveChannelId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [sidebarFilter, setSidebarFilter] = useState('');
  const [msgSearch, setMsgSearch] = useState('');
  const [detailsTab, setDetailsTab] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [existingMemberIds, setExistingMemberIds] = useState([]);
  const [creatingChannel, setCreatingChannel] = useState(false);
  const [addingMembers, setAddingMembers] = useState(false);
  const messageRequestRef = useRef(0);

  const [threadParent, setThreadParent] = useState(null);
  const [threadReplies, setThreadReplies] = useState([]);
  const [typingUsers, setTypingUsers] = useState({});

  const [showNewChannel, setShowNewChannel] = useState(false);
  const [newChName, setNewChName] = useState('');
  const [newChDesc, setNewChDesc] = useState('');
  const [newChTopic, setNewChTopic] = useState('');
  const [newChType, setNewChType] = useState('public');
  const [newChMembers, setNewChMembers] = useState([]);

  const [showDmModal, setShowDmModal] = useState(false);
  const [showAddMembersModal, setShowAddMembersModal] = useState(false);
  const [selectedAddMembers, setSelectedAddMembers] = useState([]);
  const [mobileOpen, setMobileOpen] = useState(false);

  const socketRef = useRef(null);
  const endRef = useRef(null);
  const activeChannelRef = useRef(null);
  const threadParentRef = useRef(null);

  activeChannelRef.current = activeChannelId;
  threadParentRef.current = threadParent;

  const activeChannel = useMemo(
    () => [...channels, ...dms].find((c) => c.id === activeChannelId) || null,
    [channels, dms, activeChannelId],
  );

  const loadBootstrap = async (selectId = null) => {
    try {
      const res = await apiClient.get(endpoints.BOOTSTRAP);
      const data = unwrap(res) || {};
      const chList = data.channels || [];
      const dmList = data.dms || [];
      setChannels(chList);
      setDms(dmList);
      setMembers(data.members || []);
      const wanted = selectId || activeChannelRef.current || requestedChannelRef.current;
      const available = [...chList, ...dmList];
      const next = available.some((c) => c.id === wanted) ? wanted : chList.find((c) => !c.isArchived)?.id || chList[0]?.id || dmList[0]?.id || null;
      setActiveChannelId(next);
      if (wanted && wanted !== next) { setDetailsTab(null); setMessages([]); }
      requestedChannelRef.current = null;
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load Team Chat');
    }
  };

  const loadMessages = async (channelId, search = '') => {
    if (!channelId) return;
    const request = ++messageRequestRef.current;
    setLoadingMsgs(true);
    try {
      const res = await apiClient.get(endpoints.MESSAGES(channelId), {
        params: search ? { search } : {},
      });
      const page = unwrap(res) || [];
      if (activeChannelRef.current !== channelId || request !== messageRequestRef.current) return;
      setMessages(page);
      setHasOlder(page.length >= PAGE_SIZE);
      setChannels((prev) => prev.map((c) => (c.id === channelId ? { ...c, unreadCount: 0 } : c)));
      setDms((prev) => prev.map((d) => (d.id === channelId ? { ...d, unreadCount: 0 } : d)));
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load messages');
    } finally {
      if (request === messageRequestRef.current) setLoadingMsgs(false);
    }
  };

  const loadOlder = async () => {
    const channelId = activeChannelId;
    const request = messageRequestRef.current;
    if (!channelId || !messages.length || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await apiClient.get(endpoints.MESSAGES(channelId), {
        params: { before: messages[0].createdAt, ...(msgSearch.trim() ? { search: msgSearch.trim() } : {}) },
      });
      const page = unwrap(res) || [];
      if (activeChannelRef.current !== channelId || request !== messageRequestRef.current) return;
      setMessages((prev) => [...page.filter((m) => !prev.some((p) => p.id === m.id)), ...prev]);
      setHasOlder(page.length >= PAGE_SIZE);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load older messages');
    } finally {
      setLoadingOlder(false);
    }
  };

  const loadThreadReplies = async (channelId, parentId) => {
    if (!channelId || !parentId) return;
    try {
      const res = await apiClient.get(endpoints.MESSAGES(channelId), {
        params: { parentId },
      });
      if (activeChannelRef.current === channelId && threadParentRef.current?.id === parentId) setThreadReplies(unwrap(res) || []);
    } catch {
      // ignore
    }
  };

  // A thread reply raises its parent's count once, whether it comes back from
  // our own POST or from the socket echo.
  const countedRepliesRef = useRef(new Set());
  const countReply = (reply) => {
    if (!reply?.id || !reply.parentId || countedRepliesRef.current.has(reply.id)) return;
    countedRepliesRef.current.add(reply.id);
    setMessages((prev) =>
      prev.map((m) => (m.id === reply.parentId ? { ...m, replyCount: (m.replyCount || 0) + 1 } : m)),
    );
  };
  const bootstrapTimerRef = useRef(null);

  // Socket.io real-time connection
  useEffect(() => {
    if (!currentUserId) return undefined;
    // The site-wide connection (services/realtimeSocket.js); this page only
    // adds its own listeners and removes them again when it closes.
    const socket = connectRealtime(currentUserId);
    socketRef.current = socket;
    const handlers = {};
    const on = (event, fn) => {
      handlers[event] = fn;
      socket.on(event, fn);
    };

    on('connect', () => {
      if (activeChannelRef.current) {
        socket.emit('join_channel', activeChannelRef.current);
      }
    });

    on('team_chat:message', (msg) => {
      if (msg.channelId !== activeChannelRef.current) return;
      if (msg.parentId) {
        if (threadParentRef.current?.id === msg.parentId) {
          setThreadReplies((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        }
        countReply(msg);
      } else {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    });

    on('team_chat:update', (updated) => {
      if (updated.channelId !== activeChannelRef.current) return;
      const patch = (list) => list.map((m) => (m.id === updated.id ? { ...m, ...updated } : m));
      setMessages(patch);
      setThreadReplies(patch);
      if (threadParentRef.current?.id === updated.id) {
        setThreadParent((p) => (p ? { ...p, ...updated } : p));
      }
    });

    on('team_chat:delete', ({ id, parentId }) => {
      if (parentId) {
        countedRepliesRef.current.delete(id);
        setMessages((prev) =>
          prev.map((m) => (m.id === parentId ? { ...m, replyCount: Math.max(0, (m.replyCount || 0) - 1) } : m)),
        );
      }
      setMessages((prev) => prev.filter((m) => m.id !== id));
      setThreadReplies((prev) => prev.filter((m) => m.id !== id));
      if (threadParentRef.current?.id === id) setThreadParent(null);
    });

    on('team_chat:reaction', ({ id, reactions }) => {
      const patch = (list) => list.map((m) => (m.id === id ? { ...m, reactions } : m));
      setMessages(patch);
      setThreadReplies(patch);
    });

    on('team_chat:typing', ({ channelId, userId, userName }) => {
      if (channelId !== activeChannelRef.current || userId === currentUserId) return;
      setTypingUsers((prev) => ({ ...prev, [userId]: { name: userName, at: Date.now() } }));
    });

    // Several channel events often arrive together; reload the lists once.
    on('team_chat:channel', () => {
      clearTimeout(bootstrapTimerRef.current);
      bootstrapTimerRef.current = setTimeout(() => loadBootstrap(), 400);
    });

    on('team_chat:unread', ({ channelId, parentId }) => {
      // Thread replies don't raise the badge (the server's count skips them too).
      if (channelId === activeChannelRef.current || parentId) return;
      setChannels((prev) =>
        prev.map((c) => (c.id === channelId ? { ...c, unreadCount: (c.unreadCount || 0) + 1 } : c)),
      );
      setDms((prev) =>
        prev.map((d) => (d.id === channelId ? { ...d, unreadCount: (d.unreadCount || 0) + 1 } : d)),
      );
    });

    return () => {
      Object.entries(handlers).forEach(([event, fn]) => socket.off(event, fn));
      clearTimeout(bootstrapTimerRef.current);
      socketRef.current = null;
    };
  }, [currentUserId]);

  useEffect(() => {
    loadBootstrap();
  }, []);

  useEffect(() => {
    if (!activeChannelId) return;
    setThreadParent(null);
    setThreadReplies([]);
    setDetailsTab(null);
    setShowAddMembersModal(false);
    setTypingUsers({});
    setMessages([]);
    setMsgSearch('');
    setSearchParams((prev) => { prev.set('channel', activeChannelId); return prev; }, { replace: true });
    socketRef.current?.emit('join_channel', activeChannelId);
    // The site-wide listener stays quiet for the chat that is open on screen.
    setActiveChatChannel(activeChannelId);
    return () => {
      socketRef.current?.emit('leave_channel', activeChannelId);
      setActiveChatChannel(null);
    };
  }, [activeChannelId]);

  useEffect(() => {
    if (!activeChannelId) return;
    const timer = setTimeout(() => loadMessages(activeChannelId, msgSearch.trim()), 250);
    return () => { clearTimeout(timer); messageRequestRef.current += 1; };
  }, [activeChannelId, msgSearch]);

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => {
        const next = {};
        for (const [k, v] of Object.entries(prev)) {
          if (now - v.at < 3000) next[k] = v;
        }
        return Object.keys(next).length === Object.keys(prev).length ? prev : next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages[messages.length - 1]?.id]); // not when older ones are added on top

  const handleSendMessage = async ({ content, attachments }, parentId = null) => {
    if (!activeChannelId) return;
    const channelId = activeChannelId;
    const res = await apiClient.post(endpoints.MESSAGES(channelId), {
      content,
      attachments,
      parentId,
    });
    const created = unwrap(res);
    if (!created || activeChannelRef.current !== channelId) return;
    if (parentId) {
      setThreadReplies((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      countReply(created);
    } else {
      setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
    }
  };

  const handleReact = async (messageId, emoji) => {
    try {
      const res = await apiClient.post(endpoints.REACTIONS(messageId), { emoji });
      const data = unwrap(res);
      if (data?.reactions) {
        const patch = (list) => list.map((m) => (m.id === messageId ? { ...m, reactions: data.reactions } : m));
        setMessages(patch);
        setThreadReplies(patch);
      }
    } catch {
      toast.error('Failed to update reaction');
    }
  };

  const handlePin = async (msg) => {
    try {
      const res = await apiClient.patch(endpoints.MESSAGE(msg.id), { isPinned: !msg.isPinned });
      const updated = unwrap(res);
      const patch = (list) => list.map((m) => (m.id === msg.id ? { ...m, ...updated } : m));
      setMessages(patch);
      toast.success(updated?.isPinned ? 'Message pinned' : 'Message unpinned');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update pin');
    }
  };

  const handleEdit = async (messageId, content) => {
    try {
      const res = await apiClient.patch(endpoints.MESSAGE(messageId), { content });
      const updated = unwrap(res);
      const patch = (list) => list.map((m) => (m.id === messageId ? { ...m, ...updated } : m));
      setMessages(patch);
      setThreadReplies(patch);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to edit message');
    }
  };

  const handleDelete = async (messageId) => {
    try {
      await apiClient.delete(endpoints.MESSAGE(messageId));
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      setThreadReplies((prev) => prev.filter((m) => m.id !== messageId));
      if (threadParent?.id === messageId) setThreadParent(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to delete message');
    }
  };

  const handleCreateChannel = async (e) => {
    e.preventDefault();
    if (!newChName.trim() || creatingChannel) return;
    setCreatingChannel(true);
    try {
      const res = await apiClient.post(endpoints.CHANNELS, {
        name: newChName.trim(),
        description: newChDesc.trim() || undefined,
        topic: newChTopic.trim() || undefined,
        type: newChType,
        memberIds: newChType === 'private' ? newChMembers : [],
      });
      const created = unwrap(res);
      setShowNewChannel(false);
      setNewChName('');
      setNewChDesc('');
      setNewChTopic('');
      setNewChMembers([]);
      await loadBootstrap(created?.id);
      toast.success(`#${created?.name} created`);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create channel');
    } finally { setCreatingChannel(false); }
  };

  const handleOpenDm = async (targetUserId) => {
    try {
      const res = await apiClient.post(endpoints.DM, { targetUserId });
      const ch = unwrap(res);
      setShowDmModal(false);
      setDetailsTab(null);
      await loadBootstrap(ch?.id);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to open direct message');
    }
  };

  const handleAddMembers = async () => {
    if (!activeChannelId || selectedAddMembers.length === 0 || addingMembers) return;
    setAddingMembers(true);
    try {
      await apiClient.post(endpoints.MEMBERS(activeChannelId), {
        userIds: selectedAddMembers,
      });
      setShowAddMembersModal(false);
      setSelectedAddMembers([]);
      toast.success('Members added to channel');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add members');
    } finally { setAddingMembers(false); }
  };

  const displayedMessages = messages;

  const openAddMembers = async () => {
    try {
      const detail = unwrap(await apiClient.get(endpoints.CHANNEL(activeChannelId)));
      setExistingMemberIds(detail.members.map((member) => member.userId));
      setSelectedAddMembers([]);
      setDetailsTab(null);
      setShowAddMembersModal(true);
    } catch { toast.error('Could not load channel members.'); }
  };

  const updateChannel = (updated) => {
    setChannels((prev) => prev.map((ch) => ch.id === updated.id ? { ...ch, ...updated } : ch));
    setDms((prev) => prev.map((ch) => ch.id === updated.id ? { ...ch, isStarred: updated.isStarred, isMuted: updated.isMuted ?? ch.isMuted } : ch));
  };

  const openConversation = async (message) => {
    try {
      const parent = message.parentId
        ? unwrap(await apiClient.get(endpoints.MESSAGES(activeChannelId), { params: { messageId: message.parentId } }))[0]
        : message;
      if (!parent) { toast.error('The original message is no longer available.'); return; }
      setDetailsTab(null);
      setThreadParent(parent);
      loadThreadReplies(activeChannelId, parent.id);
    } catch { toast.error('Could not open this conversation.'); }
  };

  const filteredChannels = channels.filter((c) =>
    (showArchived || !c.isArchived) && c.name.toLowerCase().includes(sidebarFilter.trim().toLowerCase()),
  ).sort((a, b) => Number(b.isStarred) - Number(a.isStarred));
  const filteredDms = dms.filter((d) =>
    d.name.toLowerCase().includes(sidebarFilter.trim().toLowerCase()),
  );

  const typingList = Object.values(typingUsers).map((t) => t.name);

  return (
    <div className="min-h-screen bg-background">
      <Header onToggleSidebar={() => setMobileOpen((v) => !v)} />
      <Sidebar isMobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <main className="lg:ml-60 pt-14">
        <div className="flex h-[calc(100vh-3.5rem)] bg-background overflow-hidden">
      {/* Left Slack-style Channel & DM Sidebar */}
      <aside className="w-64 shrink-0 border-r border-border bg-card flex flex-col">
        <div className="p-3 border-b border-border space-y-2.5">
          <div className="flex items-center justify-between">
            <h1 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-primary" />
              Team Chat
            </h1>
            <button
              type="button"
              onClick={() => setShowNewChannel(true)}
              className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
              title="Create channel"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={sidebarFilter}
              onChange={(e) => setSidebarFilter(e.target.value)}
              placeholder="Jump to channel or DM..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-4">
          {/* Channels */}
          <div>
            <div className="px-2 py-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Channels</span>
              <button
                type="button"
                onClick={() => setShowNewChannel(true)}
                className="hover:text-foreground"
                title="New channel"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-1 space-y-0.5">
              {filteredChannels.map((ch) => {
                const active = ch.id === activeChannelId;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChannelId(ch.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      active
                        ? 'bg-primary/12 text-primary font-semibold'
                        : 'text-foreground/80 hover:bg-muted'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {ch.type === 'private' ? (
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Hash className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">{ch.name}</span>
                      {ch.isStarred && <Star size={11} className="shrink-0 fill-amber-400 text-amber-500" />}
                      {ch.isArchived && <Archive size={11} className="shrink-0" />}
                      {ch.isMuted && <BellOff size={11} className="shrink-0 opacity-60" aria-label="Muted" />}
                    </span>
                    {ch.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                        {ch.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-2 px-2 text-[11px] text-muted-foreground cursor-pointer"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="accent-primary" /> Show archived channels</label>
          {/* Direct Messages */}
          <div>
            <div className="px-2 py-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <span>Direct Messages</span>
              <button
                type="button"
                onClick={() => setShowDmModal(true)}
                className="hover:text-foreground"
                title="New direct message"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-1 space-y-0.5">
              {filteredDms.map((dm) => {
                const active = dm.id === activeChannelId;
                const initials = (dm.name || 'U').slice(0, 2).toUpperCase();
                return (
                  <button
                    key={dm.id}
                    type="button"
                    onClick={() => setActiveChannelId(dm.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      active
                        ? 'bg-primary/12 text-primary font-semibold'
                        : 'text-foreground/80 hover:bg-muted'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-primary/15 text-primary text-[10px] font-semibold flex items-center justify-center shrink-0">
                        {initials}
                      </span>
                      <span className="truncate">{dm.name}</span>
                    </span>
                    {dm.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                        {dm.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
              {filteredDms.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowDmModal(true)}
                  className="w-full px-2.5 py-1.5 text-left text-xs text-muted-foreground hover:text-foreground"
                >
                  + Message a teammate
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Message Stream */}
      <section className="flex-1 min-w-0 flex flex-col bg-background">
        {activeChannel ? (
          <>
            {/* Channel Header */}
            <header className="h-14 shrink-0 px-4 border-b border-border bg-card flex items-center justify-between gap-3">
              <button type="button" onClick={() => setDetailsTab('about')} title="View channel details" className="min-w-0 text-left rounded-lg p-1 -ml-1 hover:bg-muted">
                <div className="flex items-center gap-2">
                  {activeChannel.type === 'private' ? (
                    <Lock className="w-4 h-4 text-muted-foreground" />
                  ) : activeChannel.type === 'dm' ? (
                    <Users className="w-4 h-4 text-primary" />
                  ) : (
                    <Hash className="w-4 h-4 text-muted-foreground" />
                  )}
                  <h2 className="text-sm font-semibold text-foreground truncate">{activeChannel.name}</h2><ChevronDown size={14} className="shrink-0 text-muted-foreground" />
                </div>
                {(activeChannel.topic || activeChannel.description) && (
                  <p className="text-[11px] text-muted-foreground truncate">{activeChannel.topic || activeChannel.description}</p>
                )}
              </button>

              <div className="flex items-center gap-2 shrink-0">
                <div className="relative hidden sm:block">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={msgSearch}
                    onChange={(e) => setMsgSearch(e.target.value)}
                    placeholder="Search channel..."
                    className="w-44 pl-8 pr-2.5 py-1 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
                  />
                </div>
                <button type="button" onClick={() => setDetailsTab('files')} title="Shared files" aria-label="Shared files" className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"><FileText size={16} /></button>
                <button type="button" onClick={() => setDetailsTab('pins')} title="Pinned messages" className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border text-xs text-muted-foreground hover:bg-muted"><Pin size={14} /><span className="hidden md:inline">Pins</span></button>
                <button type="button" onClick={() => setDetailsTab('members')} title="Channel members" aria-label="Channel members" className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"><Users size={16} /></button>
                <button type="button" onClick={() => setDetailsTab('about')} title="Channel details" aria-label="Channel details" className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"><Info size={16} /></button>
                {activeChannel.type !== 'dm' && !activeChannel.isArchived && (activeChannel.type === 'public' || activeChannel.canManage) && (
                  <button
                    type="button"
                    onClick={openAddMembers}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted"
                    title="Add members"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Add</span>
                  </button>
                )}
              </div>
            </header>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto py-3">
              {hasOlder && !loadingMsgs && (
                <div className="pb-2 text-center">
                  <button
                    type="button"
                    onClick={loadOlder}
                    disabled={loadingOlder}
                    className="px-3 py-1 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-50"
                  >
                    {loadingOlder ? 'Loading...' : 'Load older messages'}
                  </button>
                </div>
              )}
              {loadingMsgs ? (
                <div className="p-8 text-center text-sm text-muted-foreground">Loading messages...</div>
              ) : displayedMessages.length === 0 ? (
                <div className="p-10 text-center space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    {msgSearch.trim()
                      ? 'No messages match your search'
                      : `Welcome to ${activeChannel.type === 'dm' ? activeChannel.name : `#${activeChannel.name}`}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {msgSearch.trim() ? 'Try a different phrase or teammate name.' : 'Send a message, @mention a teammate, or share a file to get started.'}
                  </p>
                </div>
              ) : (
                displayedMessages.map((msg, idx) => {
                  const prev = displayedMessages[idx - 1];
                  const grouped =
                    prev &&
                    prev.senderUserId === msg.senderUserId &&
                    new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60 * 1000;
                  return (
                    <MessageItem
                      key={msg.id}
                      msg={msg}
                      grouped={Boolean(grouped)}
                      currentUserId={currentUserId}
                      onReact={handleReact}
                      onReply={openConversation}
                      onPin={handlePin}
                      onEdit={handleEdit}
                      onDelete={handleDelete}
                    />
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {typingList.length > 0 && (
              <div className="px-4 py-1 text-[11px] text-muted-foreground italic">
                {typingList.join(', ')} {typingList.length === 1 ? 'is' : 'are'} typing...
              </div>
            )}

            {activeChannel.isArchived ? <div className="border-t border-border p-4 text-xs text-muted-foreground bg-card flex items-center justify-between gap-2"><span className="inline-flex items-center gap-2"><Archive size={15} /> This channel is archived. Message history is still available.</span><button type="button" onClick={() => setDetailsTab('settings')} className="text-primary font-medium">View settings</button></div> : <ChatComposer
              key={`${currentUserId}:${activeChannelId}`}
              draftKey={`team-chat-draft:${currentUserId}:${activeChannelId}`}
              placeholder={`Message ${activeChannel.type === 'dm' ? activeChannel.name : `#${activeChannel.name}`} (type @ to mention)`}
              members={members}
              onSend={(payload) => handleSendMessage(payload, null)}
              onTyping={() =>
                socketRef.current?.emit('team_chat_typing', {
                  channelId: activeChannelId,
                  userId: currentUserId,
                  userName: currentUserName,
                })
              }
            />}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
            Select a channel or start a direct message
          </div>
        )}
      </section>

      {/* Right Thread Panel */}
      {threadParent && (
        <aside className="w-80 sm:w-96 shrink-0 border-l border-border bg-card flex flex-col">
          <div className="h-14 shrink-0 px-4 border-b border-border flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Thread</h3>
              <p className="text-[11px] text-muted-foreground">
                {activeChannel?.type === 'dm' ? activeChannel?.name : `#${activeChannel?.name}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setThreadParent(null)}
              className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-2">
            <MessageItem
              msg={threadParent}
              currentUserId={currentUserId}
              onReact={handleReact}
              onReply={() => {}}
              onPin={handlePin}
              onEdit={handleEdit}
              onDelete={handleDelete}
              hideThreadButton
            />
            <div className="px-4 py-2 text-[11px] font-medium text-muted-foreground border-y border-border/60 my-2">
              {threadReplies.length} {threadReplies.length === 1 ? 'reply' : 'replies'}
            </div>
            {threadReplies.map((reply) => (
              <MessageItem
                key={reply.id}
                msg={reply}
                currentUserId={currentUserId}
                onReact={handleReact}
                onReply={() => {}}
                onPin={handlePin}
                onEdit={handleEdit}
                onDelete={handleDelete}
                hideThreadButton
              />
            ))}
          </div>

          {!activeChannel?.isArchived && <ChatComposer
            key={threadParent.id}
            draftKey={`team-chat-draft:${currentUserId}:${activeChannelId}:${threadParent.id}`}
            placeholder="Reply in thread..."
            members={members}
            onSend={(payload) => handleSendMessage(payload, threadParent.id)}
          />}
        </aside>
      )}

      {detailsTab && activeChannel && <ChannelDetailsModal key={`${activeChannelId}:${detailsTab}`} channel={activeChannel} currentUserId={currentUserId} initialTab={detailsTab} onClose={() => setDetailsTab(null)} onUpdated={updateChannel} onAddMembers={openAddMembers} onMessageMember={handleOpenDm} onOpenThread={openConversation} onLeft={() => { activeChannelRef.current = null; loadBootstrap(); }} />}

      {/* Create Channel Modal */}
      {showNewChannel && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateChannel}
            className="w-full max-w-md rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground">Create a channel</h3>
              <button type="button" onClick={() => setShowNewChannel(false)} className="text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Channel Name</label>
              <input
                type="text"
                maxLength={120}
                value={newChName}
                onChange={(e) => setNewChName(e.target.value)}
                placeholder="e.g. engineering, marketing, releases"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Description (optional)</label>
              <input
                type="text"
                maxLength={255}
                value={newChDesc}
                onChange={(e) => setNewChDesc(e.target.value)}
                placeholder="What is this channel about?"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
              />
            </div>
            <label className="block text-xs font-medium text-muted-foreground">Topic (optional)<input maxLength={255} value={newChTopic} onChange={(e) => setNewChTopic(e.target.value)} placeholder="What is happening in this channel?" className="mt-1 w-full px-3 py-2 rounded-lg border border-border bg-background text-sm" /></label>
            <div className="flex gap-3">
              {['public', 'private'].map((t) => (
                <label
                  key={t}
                  className={`flex-1 flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-xs ${
                    newChType === t ? 'border-primary bg-primary/10 font-medium' : 'border-border'
                  }`}
                >
                  <input
                    type="radio"
                    name="chType"
                    checked={newChType === t}
                    onChange={() => setNewChType(t)}
                  />
                  {t === 'public' ? 'Public (Everyone)' : 'Private (Invite only)'}
                </label>
              ))}
            </div>
            {newChType === 'private' && (
              <div className="max-h-36 overflow-y-auto border border-border rounded-lg p-2 space-y-1">
                {members.map((m) => (
                  <label key={m.id} className="flex items-center gap-2 text-xs py-1 px-1 hover:bg-muted rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newChMembers.includes(m.id)}
                      onChange={() =>
                        setNewChMembers((prev) =>
                          prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id],
                        )
                      }
                    />
                    <span>{m.name}</span>
                  </label>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewChannel(false)}
                className="px-3 py-2 rounded-lg border border-border text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingChannel || !newChName.trim()}
                className="disabled:opacity-50 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium"
              >
                {creatingChannel ? 'Creating…' : 'Create Channel'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Start DM Modal */}
      {showDmModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground">Direct Message</h3>
              <button type="button" onClick={() => setShowDmModal(false)} className="text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-border">
              {members
                .filter((m) => m.id !== currentUserId)
                .map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleOpenDm(m.id)}
                    className="w-full py-2.5 px-2 flex items-center justify-between hover:bg-muted rounded-lg text-left"
                  >
                    <div>
                      <div className="text-xs font-medium text-foreground">{m.name}</div>
                      {m.designation && <div className="text-[11px] text-muted-foreground">{m.designation}</div>}
                    </div>
                    <span className="text-xs text-primary font-medium">Message</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Members Modal */}
      {showAddMembersModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-5 space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground">Add teammates to #{activeChannel?.name}</h3>
              <button type="button" onClick={() => setShowAddMembersModal(false)} className="text-muted-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1">
              {members.filter((m) => !existingMemberIds.includes(m.id)).map((m) => (
                <label key={m.id} className="flex items-center gap-2 text-xs py-1.5 px-2 hover:bg-muted rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedAddMembers.includes(m.id)}
                    onChange={() =>
                      setSelectedAddMembers((prev) =>
                        prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id],
                      )
                    }
                  />
                  <span>{m.name}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddMembersModal(false)}
                className="px-3 py-1.5 rounded-lg border border-border text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={addingMembers || !selectedAddMembers.length}
                onClick={handleAddMembers}
                className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium"
              >
                {addingMembers ? 'Adding…' : 'Add Selected'}
              </button>
            </div>
          </div>
        </div>
      )}
        </div>
      </main>
    </div>
  );
}
