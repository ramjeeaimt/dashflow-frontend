import { useEffect, useCallback } from 'react';
import { messaging, getToken, onMessage, VAPID_KEY } from '../firebase';
import notificationService from '../services/notification.service';
import useNotificationStore from '../store/useNotificationStore';
import { playNotificationSound } from '../utils/notificationSound';
import { realtimeState } from '../utils/activeChat';
import { chatToast, showNotificationToast } from './useRealtimeNotifications';

/** A random id for this browser, kept across visits (the user agent is the same on many laptops). */
const browserDeviceId = () => {
    try {
        let id = localStorage.getItem('fcm_device_id');
        if (!id) {
            id = (window.crypto?.randomUUID?.() || `web-${Date.now()}-${Math.random().toString(36).slice(2)}`);
            localStorage.setItem('fcm_device_id', id);
        }
        return id;
    } catch {
        return undefined;
    }
};

export const usePushNotifications = (userId) => {

    const requestAndSaveToken = useCallback(async () => {
        if (!userId) return;

        try {
            // Check if browser supports notifications
            if (!('Notification' in window)) {
                console.warn('This browser does not support desktop notifications');
                return;
            }

            // Request permission
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                console.warn('Notification permission not granted.');
                return;
            }

            // Generate Token
            if (messaging) {
                const token = await getToken(messaging, { vapidKey: VAPID_KEY });
                if (token) {
                    console.log('FCM Token Generated successfully');

                    // Send to backend
                    await notificationService.saveFcmToken(token, 'web', browserDeviceId());

                    // Save locally so we can delete it on logout
                    localStorage.setItem('fcm_token', token);
                } else {
                    console.warn('No registration token available.');
                }
            }
        } catch (error) {
            console.error('An error occurred while retrieving token:', error);
        }
    }, [userId]);

    useEffect(() => {
        if (userId) {
            requestAndSaveToken();
        }
    }, [userId, requestAndSaveToken]);

    // Handle Foreground Notifications
    useEffect(() => {
        if (!messaging) return;

        const unsubscribe = onMessage(messaging, (payload) => {
            // Refresh the bell list (one fetch even if many pushes arrive together).
            useNotificationStore.getState().fetchSoon();

            // While the live connection is up it already showed this toast and
            // played the sound; showing it again here would double it.
            if (realtimeState.connected) return;

            const data = payload.data || {};
            const title = payload.notification?.title || data.title;
            const body = payload.notification?.body || data.body;
            if (!title) return;

            if (data.kind === 'team_chat') {
                // The server never pushes a chat to its own sender.
                chatToast({ channelId: data.channelId, title, body, mentioned: /mentioned you/i.test(title) });
                return;
            }

            // Our own action (for example a task we just moved) stays silent.
            if (data.actorUserId && data.actorUserId === userId) return;

            showNotificationToast({ title, body });
            const quiet = data.selfAction === 'true' || data.type === 'TASK_ACTIVITY';
            if (!quiet) playNotificationSound(data.kind === 'chat' ? 'chat' : 'alert');
        });

        return () => {
            unsubscribe();
        };
    }, [userId]);

    return { requestAndSaveToken };
};

export default usePushNotifications;
