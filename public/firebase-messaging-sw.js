importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyBh-iPDjfgl7_yan7nOZQK-6YOJNx22aiY",
  authDomain: "dash-flow-8a6dd.firebaseapp.com",
  projectId: "dash-flow-8a6dd",
  storageBucket: "dash-flow-8a6dd.firebasestorage.app",
  messagingSenderId: "1077355823086",
  appId: "1:1077355823086:web:8ac50a1e536e7b27f958ff",
};

firebase.initializeApp(firebaseConfig);

const messaging = firebase.messaging();

messaging.onBackgroundMessage(async (payload) => {
  // Pushes with a `notification` block are shown by the browser itself.
  if (payload.notification) return;
  const data = payload.data || {};
  const title = data.title;
  if (!title) return;
  // A visible Dashflow tab already shows its own toast and plays the tone.
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (windows.some((client) => client.visibilityState === 'visible' || client.focused)) return;
  return self.registration.showNotification(title, {
    body: data.body || '',
    tag: data.notificationId || undefined,
    data: { link: data.link || data.url || '/' },
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const link = event.notification.data?.link || '/';
  event.waitUntil(self.clients.openWindow(link));
});
