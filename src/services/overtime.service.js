import apiClient from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';

/** Today as YYYY-MM-DD in the user's own time zone (toISOString() gives the UTC day). */
export const localDateString = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const unwrap = (response) => {
  const resData = response.data;
  return resData?.data !== undefined ? resData.data : resData;
};

/** The server's own message ("no check-in on that day", "at most 1.5 h"...). */
export const overtimeErrorMessage = (e) => {
  const msg = e?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  return msg || e?.message || 'Failed to submit overtime request';
};

export const overtimeService = {
  /**
   * date: 'YYYY-MM-DD' (local day; a Date is turned into the local day),
   * hours: the hours the person chose (0.25 to 16), description: reason (3+ letters).
   */
  async createRequest({ date, hours, description }) {
    const day = date instanceof Date ? localDateString(date) : String(date || localDateString()).slice(0, 10);
    const response = await apiClient.post(API_ENDPOINTS.OVERTIME.CREATE, {
      date: day,
      hours: Number(hours),
      description,
    });
    return unwrap(response);
  },

  async myRequests() {
    return unwrap(await apiClient.get(API_ENDPOINTS.OVERTIME.ME));
  },

  /**
   * Small built-in form for a "Request Overtime" button: asks for the day, hours and
   * reason, then sends them. Returns the saved request, or null if the person cancelled.
   * Throws with the server's message on failure (use overtimeErrorMessage).
   */
  async promptAndCreate() {
    const date = window.prompt('Overtime for which day? (YYYY-MM-DD)', localDateString());
    if (date === null) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) throw new Error('Enter the day as YYYY-MM-DD');
    const hoursText = window.prompt('How many extra hours? (e.g. 1.5)', '1');
    if (hoursText === null) return null;
    const hours = Number(hoursText);
    if (!Number.isFinite(hours) || hours < 0.25 || hours > 16) throw new Error('Hours must be between 0.25 and 16');
    const description = window.prompt('What did you work on?', '');
    if (description === null) return null;
    if (description.trim().length < 3) throw new Error('Please write a short reason (at least 3 letters)');
    return this.createRequest({ date: date.trim(), hours, description: description.trim() });
  },
};

export default overtimeService;
