import { create } from 'zustand';
import apiClient from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

let fetchTimer = null;

export const useNotificationStore = create((set, get) => ({
  notifications: [],
  intervalId: null,

  fetchNow: async () => {
    try {
      const response = await apiClient.get(API_ENDPOINTS.NOTIFICATIONS.MINE);
      const fetchedNotifications = (response.data?.data || response.data || []).map(n => ({
        ...n,
        id: n.id,
        timestamp: n.createdAt,
        metadata: n.metadata || {},
        // The server keeps read state per person (`read` on each row).
        read: Boolean(n.read)
      }));
      set({ notifications: fetchedNotifications });
    } catch (error) {
      console.error('[NotificationStore] Failed to fetch notifications:', error);
    }
  },

  // Many live events at once (a company-wide broadcast) make one fetch, not one each.
  fetchSoon: () => {
    clearTimeout(fetchTimer);
    fetchTimer = setTimeout(() => get().fetchNow(), 1500);
  },

  // A live event that carries its own row: add it straight away, no fetch.
  addLive: (item) => {
    if (!item?.id) {
      get().fetchSoon();
      return;
    }
    set((state) => {
      if (state.notifications.some((n) => n.id === item.id)) return state;
      const row = {
        ...item,
        timestamp: item.createdAt,
        metadata: item.metadata || {},
        read: Boolean(item.read),
      };
      return { notifications: [row, ...state.notifications].slice(0, 30) };
    });
  },

  // Initialize Data (No more polling!)
  listen: (userId) => {
    if (!userId) return;
    console.log(`[NotificationStore] Initial fetch for user: ${userId}`);
    get().fetchNow();
  },

  stopListening: () => {
    // Polling removed, nothing to stop
  },

  // Helper to clear notifications (frontend only, usually handled by Firestore)
  clearNotifications: () => set({ notifications: [] }),

  // Mark rows read locally right away; the server call is made by the caller.
  markRead: (ids = []) => set((state) => ({
    notifications: state.notifications.map(n => (ids.includes(n.id) ? { ...n, read: true } : n))
  })),

  removeNotification: (id) => {
    // In Firestore model, we would typically update the document in DB
    // but for now we just handle local state if needed
    set((state) => ({
      notifications: state.notifications.filter(n => n.id !== id)
    }));
  }
}));

export default useNotificationStore;