import { create } from 'zustand';
import dashboardService from '../services/dashboard.service';

const empty = { metrics: null, charts: null, feed: null, financials: null };
let requestId = 0;

const useDashboardStore = create((set) => ({
    ...empty,
    scope: null,
    loading: true,
    failures: [],

    fetchDashboardData: async (scope, companyId, showFinance, userId, retryKeys) => {
        const id = ++requestId;
        set({ ...(retryKeys ? {} : empty), scope, loading: true, failures: [] });
        const requests = {
            metrics: () => dashboardService.getMetrics(companyId, userId),
            charts: () => dashboardService.getCharts(companyId),
            feed: () => dashboardService.getFeed(companyId, userId),
        };
        if (showFinance) requests.financials = () => dashboardService.getFinancials(companyId);

        await Promise.all(Object.entries(requests).map(async ([key, request]) => {
            if (retryKeys && !retryKeys.includes(key)) return;
            try {
                const value = await request();
                if (id !== requestId) return;
                const fields = ['totalEmployees', 'activeEmployees', 'presentToday', 'activeProjects', 'avgProductivity'];
                if (!value || typeof value !== 'object' ||
                    (key === 'metrics' && !fields.every(field => Number.isFinite(value[field])))) {
                    throw new Error('Incomplete dashboard response');
                }
                set({ [key]: value });
            } catch {
                if (id === requestId) set(state => ({ failures: [...state.failures, key] }));
            }
        }));
        if (id === requestId) set({ loading: false });
    },
}));

export default useDashboardStore;
