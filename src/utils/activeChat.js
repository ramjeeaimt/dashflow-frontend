/**
 * Which team chat conversation is open on screen right now, so a new message
 * there does not pop a toast or ring (the person is already reading it).
 */
let activeChannelId = null;

export const setActiveChatChannel = (id) => {
  activeChannelId = id || null;
};

/** True when this channel is open and the browser tab is visible. */
export const isChatOpenOnScreen = (channelId) =>
  !!channelId &&
  channelId === activeChannelId &&
  typeof document !== 'undefined' &&
  document.visibilityState === 'visible';

/** Set by the live connection; while it is up, it shows toasts instead of Firebase. */
export const realtimeState = { connected: false };
