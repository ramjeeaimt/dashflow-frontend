import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { connectRealtime, disconnectRealtime } from '../services/realtimeSocket';
import useNotificationStore from '../store/useNotificationStore';
import { playNotificationSound } from '../utils/notificationSound';
import { isChatOpenOnScreen, realtimeState } from '../utils/activeChat';

// Admin activity feed: shown, but too frequent to ring for.
const QUIET_TYPES = new Set(['TASK_ACTIVITY']);

/** The same card the Firebase foreground handler uses. */
export function showNotificationToast({ title, body, onClick }) {
  toast(
    (t) => (
      <div
        className={`flex flex-col relative w-full pr-4 ${onClick ? 'cursor-pointer' : ''}`}
        onClick={() => {
          if (!onClick) return;
          toast.dismiss(t.id);
          onClick();
        }}
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            toast.dismiss(t.id);
          }}
          className="absolute -top-1 -right-2 text-muted-foreground/70 hover:text-muted-foreground focus:outline-none p-1 rounded-full hover:bg-muted transition-colors"
          aria-label="Close notification"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <span className="font-semibold text-foreground pr-2">{title}</span>
        {body ? <span className="text-sm text-muted-foreground mt-1">{body}</span> : null}
      </div>
    ),
    {
      duration: 5000,
      position: 'top-right',
      style: {
        border: '1px solid #E5E7EB',
        padding: '16px',
        color: '#111827',
        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
      },
    },
  );
}

const openChat = (channelId) => () => {
  window.location.assign(`/chat?channel=${encodeURIComponent(channelId)}`);
};

/** Toast + tone for a new team chat message, unless it is ours or already on screen. */
export function announceChatMessage({ channelId, channelName, channelType, senderUserId, senderName, preview, mentioned, muted }, myUserId) {
  if (!channelId || (senderUserId && senderUserId === myUserId)) return;
  // A muted channel stays quiet unless the person is @mentioned.
  if (muted && !mentioned) return;
  if (isChatOpenOnScreen(channelId)) return;
  const where = channelType === 'dm' ? null : channelName ? `#${channelName}` : null;
  const title = mentioned
    ? `${senderName || 'Someone'} mentioned you${where ? ` in ${where}` : ''}`
    : `${senderName || 'New message'}${where ? ` · ${where}` : ''}`;
  chatToast({ channelId, title, body: preview, mentioned });
}

/** Toast that opens the chat on click, plus the chat tone. Skipped while that chat is on screen. */
export function chatToast({ channelId, title, body, mentioned }) {
  if (isChatOpenOnScreen(channelId)) return;
  showNotificationToast({ title, body, onClick: channelId ? openChat(channelId) : undefined });
  playNotificationSound(mentioned ? 'mention' : 'chat');
}

/**
 * One live connection for the whole site while signed in. Every in-app
 * notification the server sends (tasks, leave, WFH, approvals, HR...) and every
 * new team chat message shows a toast and plays a sound, even when the person
 * is on another page.
 */
export default function useRealtimeNotifications(userId) {
  useEffect(() => {
    if (!userId) return undefined;
    const socket = connectRealtime(userId);
    realtimeState.connected = socket.connected;

    let retry = null;
    let retryDelay = 5000;
    socket.on('connect', () => {
      realtimeState.connected = true;
      retryDelay = 5000;
    });
    // The server refuses an expired login and socket.io does not retry after
    // that. Try again (the token is re-read from storage each time) while the
    // person is still signed in.
    socket.on('connect_error', (err) => {
      if (err?.message !== 'unauthorized') return;
      clearTimeout(retry);
      retry = setTimeout(() => {
        if (localStorage.getItem('token') && !socket.connected) socket.connect();
      }, retryDelay);
      retryDelay = Math.min(retryDelay * 2, 60000);
    });
    socket.on('disconnect', (reason) => {
      realtimeState.connected = false;
      // The server cuts the line when the login token expires (or access
      // changes). socket.io does not come back by itself after that.
      if (reason === 'io server disconnect') {
        clearTimeout(retry);
        retry = setTimeout(() => {
          if (localStorage.getItem('token') && !socket.connected) socket.connect();
        }, 3000);
      }
    });

    socket.on('notification', (data = {}) => {
      useNotificationStore.getState().addLive(data.item);
      if (data.actorUserId && data.actorUserId === userId) return;
      showNotificationToast({ title: data.title || 'Notification', body: data.message });
      if (data.selfAction || QUIET_TYPES.has(data.type)) return;
      playNotificationSound('alert');
    });

    socket.on('team_chat:unread', (data) => announceChatMessage(data || {}, userId));

    // Someone added this person to a channel (or created one with them in it).
    socket.on('team_chat:channel', (data = {}) => {
      const invited = data.action === 'added' || (data.action === 'created' && data.byUserId && data.byUserId !== userId);
      if (!invited || !data.channelId || data.channelType === 'dm') return;
      showNotificationToast({
        title: `${data.byName || 'Someone'} added you to #${data.channelName || 'a channel'}`,
        body: 'Open Team Chat to read it.',
        onClick: openChat(data.channelId),
      });
      playNotificationSound('alert');
    });

    return () => {
      clearTimeout(retry);
      realtimeState.connected = false;
      disconnectRealtime();
    };
  }, [userId]);
}
