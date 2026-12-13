import { useEffect, useState } from 'react';
import apiClient from '../../api/client';

// One fetch shared by the header chip and the Subscription page. Anything that
// changes the subscription calls refreshSubscription() so every view updates.
const store = { companyId: null, data: null, promise: null, listeners: new Set() };

const emit = () => store.listeners.forEach((fn) => fn(store.data));

export function refreshSubscription() {
  store.promise = apiClient
    .get('/system-company/me/subscription')
    .then((res) => {
      store.data = res.data?.data || res.data || null;
      emit();
      return store.data;
    })
    .catch((err) => {
      store.promise = null;
      throw err;
    });
  return store.promise;
}

if (typeof window !== 'undefined') {
  window.addEventListener('subscription:changed', () => {
    if (store.companyId) refreshSubscription().catch(() => {});
  });
}

/** Current company's subscription (null while loading or for platform admins). */
export default function useSubscription(companyId) {
  const [data, setData] = useState(store.companyId === companyId ? store.data : null);
  useEffect(() => {
    if (!companyId) return undefined;
    store.listeners.add(setData);
    if (store.companyId !== companyId) {
      store.companyId = companyId;
      store.data = null;
      store.promise = null;
    }
    if (store.data) setData(store.data);
    else (store.promise || refreshSubscription()).catch(() => {});
    return () => store.listeners.delete(setData);
  }, [companyId]);
  return data;
}
