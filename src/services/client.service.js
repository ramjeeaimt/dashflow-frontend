import apiClient from '../api/client';

const CLIENTS_URL = '/api/clients';
const unwrap = (response) => response.data?.data ?? response.data;

export const clientService = {
    async getAll() {
        const response = await apiClient.get(CLIENTS_URL);
        const data = response.data?.data ?? response.data;
        return Array.isArray(data) ? data : [];
    },

    /** The company's invoices. Filters: status (comma list), clientId, projectId, from, to, search, overdue. */
    async getInvoices(filters = {}) {
        const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined && v !== null && v !== ''));
        const data = unwrap(await apiClient.get(`${CLIENTS_URL}/invoices`, { params }));
        return Array.isArray(data) ? data : [];
    },

    async getInvoice(id) {
        return unwrap(await apiClient.get(`${CLIENTS_URL}/invoices/${id}`));
    },

    /** Email the same invoice again (also when the first email failed). */
    async resendInvoice(id) {
        return unwrap(await apiClient.post(`${CLIENTS_URL}/invoices/${id}/send`));
    },

    async markInvoicePaid(id, { paidAt, note } = {}) {
        return unwrap(await apiClient.patch(`${CLIENTS_URL}/invoices/${id}/paid`, { paidAt, note }));
    },

    async cancelInvoice(id, reason) {
        return unwrap(await apiClient.patch(`${CLIENTS_URL}/invoices/${id}/cancel`, { reason }));
    },
};

export default clientService;
