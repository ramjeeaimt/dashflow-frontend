import { io } from 'socket.io-client';
import apiClient from '../api/client';

/**
 * One live connection per signed-in person, shared by the site-wide
 * notification listener and the Team Chat page. The server places it in the
 * right rooms from the login token; the token is read on every (re)connect.
 */
let socket = null;
let ownerId = null;

export function connectRealtime(userId) {
  if (!userId) return null;
  if (socket && ownerId === userId) return socket;
  disconnectRealtime();
  const base = (apiClient?.defaults?.baseURL || 'https://api.dashflow.difmo.com/api').replace(/\/api\/?$/, '');
  socket = io(base, {
    transports: ['websocket', 'polling'],
    auth: (cb) => cb({ token: localStorage.getItem('token') }),
  });
  ownerId = userId;
  return socket;
}

export function disconnectRealtime() {
  if (socket) socket.disconnect();
  socket = null;
  ownerId = null;
}
