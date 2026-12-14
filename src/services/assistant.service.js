import apiClient from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

const assistantService = {
  usage: async () => {
    const response = await apiClient.get(API_ENDPOINTS.ASSISTANT.USAGE);
    return response.data;
  },
  chat: async (message, files) => {
    const form = new FormData();
    form.append('message', message || '');
    (files || []).forEach((file) => form.append('files', file));
    const response = await apiClient.post(API_ENDPOINTS.ASSISTANT.CHAT, form, {
      transformRequest: [(data, headers) => {
        if (headers && typeof headers.delete === 'function') headers.delete('Content-Type');
        else if (headers) delete headers['Content-Type'];
        return data;
      }],
    });
    return response.data;
  },
};

export default assistantService;
