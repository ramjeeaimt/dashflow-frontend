import apiClient from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

// Responses are wrapped by a global interceptor as { data, statusCode, message }.
const unwrap = (res) => (res?.data?.data !== undefined ? res.data.data : res?.data);

/**
 * Advanced task board API — the `/tasks` controller. Every list item and detail
 * arrives already decorated by the server (assigneeName, isOverdue, rollups),
 * so the UI renders straight from these payloads.
 */
export const taskService = {
  boardOptions: async (includeInactive) =>
    unwrap(await apiClient.get(API_ENDPOINTS.TASKS.BOARD_OPTIONS, { params: { includeInactive } })),

  list: async ({ projectId, assigneeId, includeInactive } = {}) => {

    const params = {};
    if (includeInactive) params.includeInactive = true;
    if (projectId) params.projectId = projectId;
    if (assigneeId) params.assigneeId = assigneeId;
    const data = unwrap(await apiClient.get(API_ENDPOINTS.TASKS.BASE, { params }));
    return Array.isArray(data) ? data : [];
  },

  get: async (id) => unwrap(await apiClient.get(API_ENDPOINTS.TASKS.BY_ID(id))),

  create: async (payload) => unwrap(await apiClient.post(API_ENDPOINTS.TASKS.BASE, payload)),

  update: async (id, payload) =>
    unwrap(await apiClient.put(API_ENDPOINTS.TASKS.BY_ID(id), payload)),

  // Kanban drag: move to a column, above `beforeId` (or to the top). The server picks the order.
  move: async (id, status, order, beforeId = null) =>
    unwrap(await apiClient.patch(API_ENDPOINTS.TASKS.MOVE(id), { status, order, beforeId })),

  // Assignee response: accept or decline a task (initially pending).
  respond: async (id, acceptance) =>
    unwrap(await apiClient.patch(API_ENDPOINTS.TASKS.RESPOND(id), { acceptance })),

  remove: async (id) => unwrap(await apiClient.delete(API_ENDPOINTS.TASKS.BY_ID(id))),

  addComment: async (id, content) =>
    unwrap(await apiClient.post(API_ENDPOINTS.TASKS.COMMENTS(id), { content })),

  attachDocument: async (id, file) => {
    const form = new FormData();
    form.append('file', file);
    const uploaded = unwrap(await apiClient.post(API_ENDPOINTS.UPLOAD_IMAGE.DOCUMENT, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }));
    if (!uploaded?.url) throw new Error('The document upload did not return a link.');
    // Keep documents in the task discussion so existing clients can see them too.
    return taskService.addComment(id, `Attachment: ${file.name.replace(/[\r\n]/g, ' ')}\n${uploaded.url}`);
  },

  logTime: async (id, { hours, note, workDate }) =>
    unwrap(await apiClient.post(API_ENDPOINTS.TASKS.TIME_LOGS(id), { hours, note, workDate })),
};

export default taskService;
