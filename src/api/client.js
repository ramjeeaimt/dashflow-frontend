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

/**
 * The login token goes only to our own API: a relative path, or an absolute
 * URL on the same origin as the base URL. Any other host gets no token.
 */
const isOwnApi = (config) => {
    const url = config.url || '';
    if (!/^[a-z][a-z\d+.-]*:\/\//i.test(url) && !url.startsWith('//')) return true;
    try {
        const base = new URL(config.baseURL || apiClient.defaults.baseURL, window.location.origin);
        return new URL(url, base).origin === base.origin;
    } catch {
        return false;
    }
};

// Request
apiClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token && isOwnApi(config)) {
            config.headers.Authorization = `Bearer ${token}`;
        } else if (config.headers) {
            delete config.headers.Authorization;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
    (response) => {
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
