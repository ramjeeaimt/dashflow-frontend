import apiClient from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

const E = API_ENDPOINTS.DOCUMENTS;
const unwrap = (res) => (res?.data?.data !== undefined ? res.data.data : res?.data);
const list = (data) => (Array.isArray(data) ? data : []);

// Designed documents: letters, certificates, policies, proposals.
const documentsService = {
  // ── library (admin / HR) ──
  getAll: async (params = {}) => list(unwrap(await apiClient.get(E.BASE, { params }))),
  getById: async (id) => unwrap(await apiClient.get(E.BY_ID(id))),
  create: async (payload) => unwrap(await apiClient.post(E.BASE, payload)),
  update: async (id, payload) => unwrap(await apiClient.patch(E.BY_ID(id), payload)),
  duplicate: async (id) => unwrap(await apiClient.post(E.ACTION(id, 'duplicate'))),
  remove: async (id) => unwrap(await apiClient.delete(E.BY_ID(id))),
  publish: async (id, payload) => unwrap(await apiClient.patch(E.ACTION(id, 'publish'), payload)),
  acknowledgements: async (id) => unwrap(await apiClient.get(E.ACTION(id, 'acknowledgements'))),
  recipients: async () => unwrap(await apiClient.get(E.RECIPIENTS)),
  brands: async () => list(unwrap(await apiClient.get(E.BRANDS))),
  createBrand: async (payload) => unwrap(await apiClient.post(E.BRANDS, payload)),
  updateBrand: async (id, payload) => unwrap(await apiClient.patch(E.BRAND(id), payload)),
  activateBrand: async (id) => unwrap(await apiClient.patch(E.ACTIVATE_BRAND(id))),
  removeBrand: async (id) => unwrap(await apiClient.delete(E.BRAND(id))),
  deliveries: async (params = {}) => list(unwrap(await apiClient.get(E.DELIVERIES, { params }))),
  revoke: async (deliveryId) => unwrap(await apiClient.patch(E.REVOKE(deliveryId))),

  /**
   * Send to recipients. `pdfs` maps a recipient's `pdfField` to its PDF Blob;
   * they travel as multipart files next to the JSON payload.
   */
  send: async (id, payload, pdfs = {}) => {
    const form = new FormData();
    form.append('payload', JSON.stringify(payload));
    Object.entries(pdfs).forEach(([field, blob]) => form.append(field, blob, `${field}.pdf`));
    return unwrap(await apiClient.post(E.ACTION(id, 'send'), form, { timeout: 180000 }));
  },

  // ── employee ──
  mine: async () => unwrap(await apiClient.get(E.MINE)),
  myPolicy: async (id) => unwrap(await apiClient.get(E.MY_POLICY(id))),
  acknowledgePolicy: async (id) => unwrap(await apiClient.post(`${E.MY_POLICY(id)}/acknowledge`)),
  myReceived: async (id) => unwrap(await apiClient.get(E.MY_RECEIVED(id))),
  acknowledgeReceived: async (id) => unwrap(await apiClient.post(`${E.MY_RECEIVED(id)}/acknowledge`)),

  // ── public link ──
  shared: async (token) => unwrap(await apiClient.get(E.SHARED(token))),
};

export const apiErrorMessage = (err, fallback = 'Something went wrong') => {
  const msg = err?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return msg || err?.message || fallback;
};

export default documentsService;
