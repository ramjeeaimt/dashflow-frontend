import apiClient from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

const E = API_ENDPOINTS.OFFBOARDING;
const unwrap = (res) => (res?.data?.data !== undefined ? res.data.data : res?.data);

// Employee exits (resignation / termination / retirement …)
const offboardingService = {
  // ── employee self-service ──
  getMine: async () => unwrap(await apiClient.get(E.MINE)),
  resign: async (payload) => unwrap(await apiClient.post(E.RESIGN, payload)),
  withdraw: async (id) => unwrap(await apiClient.patch(E.ACTION(id, 'withdraw'))),

  // ── admin / HR ──
  getAll: async (params = {}) => {
    const data = unwrap(await apiClient.get(E.BASE, { params }));
    return Array.isArray(data) ? data : [];
  },
  getStats: async () => unwrap(await apiClient.get(E.STATS)),
  getById: async (id) => unwrap(await apiClient.get(E.BY_ID(id))),
  initiate: async (payload) => unwrap(await apiClient.post(E.BASE, payload)),
  approve: async (id, payload) => unwrap(await apiClient.patch(E.ACTION(id, 'approve'), payload)),
  reject: async (id, payload) => unwrap(await apiClient.patch(E.ACTION(id, 'reject'), payload)),
  cancel: async (id, payload) => unwrap(await apiClient.patch(E.ACTION(id, 'cancel'), payload)),
  setChecklistItem: async (id, key, done) =>
    unwrap(await apiClient.patch(E.ACTION(id, 'checklist'), { key, done })),
  update: async (id, payload) => unwrap(await apiClient.patch(E.BY_ID(id), payload)),
  complete: async (id, payload = {}) => unwrap(await apiClient.patch(E.ACTION(id, 'complete'), payload)),
};

/** Best human-readable message from an API error. */
export const apiErrorMessage = (err, fallback = 'Something went wrong') => {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return msg || err?.message || fallback;
};

export default offboardingService;
