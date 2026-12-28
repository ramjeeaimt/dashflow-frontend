import apiClient from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

const taskService = {
    getAll: async (projectId) => {
        const response = await apiClient.get(`${API_ENDPOINTS.PROJECTS.BASE}/tasks`, {
            params: { projectId }
        });
        const data = response.data.data || response.data;
        return Array.isArray(data) ? data : [];
    },
    getAllByCompany: async (companyId) => {
        const response = await apiClient.get(`${API_ENDPOINTS.PROJECTS.BASE}/tasks/company`, {
            params: { companyId }
        });
        const data = response.data.data || response.data;
        return Array.isArray(data) ? data : [];
    },
    create: async (data) => {
        const response = await apiClient.post(`${API_ENDPOINTS.PROJECTS.BASE}/tasks`, data);
        return response.data;
    },
    update: async (id, data) => {
        const response = await apiClient.put(`${API_ENDPOINTS.PROJECTS.BASE}/tasks/${id}`, data);
        return response.data;
    }
};

const projectService = {
    getMine: async () => {
        const response = await apiClient.get(`${API_ENDPOINTS.PROJECTS.BASE}/mine`);
        const data = response.data?.data ?? response.data;
        return Array.isArray(data) ? data : [];
    },
    getAll: async (companyId, includeInactive = false, extraParams = {}) => {
        const params = { companyId, ...extraParams };
        if (includeInactive) params.includeInactive = true;
        // Strip empty/undefined filter params
        Object.keys(params).forEach((k) => {
            if (params[k] === '' || params[k] === undefined || params[k] === null) delete params[k];
        });
        const response = await apiClient.get(API_ENDPOINTS.PROJECTS.BASE, { params });
        const data = response.data.data || response.data;
        return Array.isArray(data) ? data : [];
    },
    create: async (data) => {
        const response = await apiClient.post(API_ENDPOINTS.PROJECTS.BASE, data);
        return response.data;
    },
    update: async (id, data) => {
        const response = await apiClient.put(`${API_ENDPOINTS.PROJECTS.BASE}/${id}`, data);
        return response.data;
    },
    delete: async (id) => {
        const response = await apiClient.delete(`${API_ENDPOINTS.PROJECTS.BASE}/${id}`);
        return response.data;
    },
    getClients: async (companyId) => {
        const response = await apiClient.get(`${API_ENDPOINTS.PROJECTS.BASE}/clients`, {
            params: { companyId }
        });
        const data = response.data.data || response.data;
        return Array.isArray(data) ? data : [];
    }
};

export { taskService, projectService };
