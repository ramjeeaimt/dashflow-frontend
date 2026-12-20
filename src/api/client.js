import axios from 'axios';
import { toast } from 'react-hot-toast';

/**
 * Timeout for genuinely long server operations — Puppeteer PDF rendering,
 * payslip email dispatch, bulk payroll generation. Pass as a per-request
 * override: `api.post(url, body, { timeout: LONG_TIMEOUT })`.
 * Without this, the default below aborts the client mid-render while the
 * backend keeps working (the user sees an error, but the email still sends).
 */
export const LONG_TIMEOUT = 180000; // 3 minutes

// Use live VPS API (supports WebSockets, real-time FCM push, and zero cold starts).
const PRODUCTION_API_URL = 'https://api.dashflow.difmo.com/api';

// Create an Axios instance with the base URL of the backend API
const apiClient = axios.create({
    baseURL: import.meta.env.DEV
        ? (import.meta.env.VITE_BACKEND_URL || PRODUCTION_API_URL)
        : PRODUCTION_API_URL,
    timeout: 60000, // 60s to allow server cold-starts or complex queries without premature client aborts
    headers: {
        'Content-Type': 'application/json',
    },
});

const preview = (value) => {
    if (value == null || value === '') return undefined;
    if (typeof FormData !== 'undefined' && value instanceof FormData) return '[form data]';
    let data = value;
    if (typeof value === 'string') {
        try { data = JSON.parse(value); } catch { data = value; }
    }
    if (data && typeof data === 'object' && !Array.isArray(data)) {
        data = { ...data };
        for (const key of ['password', 'newPassword', 'token', 'access_token']) {
            if (data[key]) data[key] = '***';
        }
    }
    const text = typeof data === 'string' ? data : JSON.stringify(data);
    return text.length > 2000 ? `${text.slice(0, 2000)}…` : text;
};

const requestUrl = (config) => {
    const base = config?.baseURL || '';
    const path = config?.url || '';
    if (!base || path.startsWith('http')) return path;
    return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
};

// Request
apiClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        console.info(`[API REQUEST] ${(config.method || 'get').toUpperCase()} ${requestUrl(config)}`, {
            params: config.params,
            body: preview(config.data),
        });
        return config;
    },
    (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
    (response) => {
        console.info(
            `[API RESPONSE] ${response.status} ${(response.config.method || 'get').toUpperCase()} ${requestUrl(response.config)}`,
            preview(response.data),
        );
        // If the backend has wrapped the data in a 'data' property (via TransformInterceptor), unwrap it
        // Backend wraps as: { data: <actual data>, statusCode, message }
        // We need to extract response.data.data (the actual array or object)
        if (response.data && typeof response.data === 'object' && response.data.statusCode && response.data.message) {
            // This is a wrapped response, unwrap the data property
            return {
                ...response,
                data: response.data.data
            };
        }
        return response;
    },
    (error) => {
        const config = error.config || {};
        console.warn(
            `[API RESPONSE] ${error.response?.status || 'NETWORK'} ${(config.method || 'get').toUpperCase()} ${requestUrl(config)}`,
            preview(error.response?.data) || error.message,
        );
        const code = error.response?.data?.error;
        if (code === 'SUBSCRIPTION_EXPIRED') {
            // One toast per message, however many requests are refused.
            toast.error(error.response.data.message, { id: 'subscription-expired', duration: 6000 });
            window.dispatchEvent(new Event('subscription:changed'));
        } else if (code === 'COMPANY_BLOCKED') {
            toast.error(error.response.data.message, { id: 'company-blocked', duration: 8000 });
        }
        if (error.response?.status === 401) {
            const isLoginPage = window.location.pathname.includes('/login');
            const isLoginRequest = error.config.url.includes('/auth/login');

            if (!isLoginPage && !isLoginRequest) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');

                // Trigger logout event or redirect
                window.dispatchEvent(new Event('auth:logout'));
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default apiClient;
