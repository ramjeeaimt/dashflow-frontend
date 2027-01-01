import React, { useState, useEffect, useMemo } from 'react';
import {
    DollarSign,
    TrendingUp,
    TrendingDown,
    Plus,
    Calendar,
    ArrowUpRight,
    ArrowDownRight,
    CreditCard,
    Wallet,
    Receipt,
    Download,
    Edit2,
    Trash2,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    Activity,
    BarChart2,
    Filter,
    X
} from 'lucide-react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    AreaChart,
    Area,
    PieChart as RePieChart,
    Pie,
    Cell,
    Legend
} from 'recharts';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';
import useAuthStore from '../../../store/useAuthStore';
import financeService from '../../../services/finance.service';
import ExpenseModal from '../components/ExpenseModal';
import ExpenseViewModal from '../components/ExpenseViewModal';
import PayrollEditModal from '../components/PayrollEditModal';
import FinanceExportModal from '../components/FinanceExportModal';
import { format, isValid, parseISO } from 'date-fns';
import { toast } from 'react-hot-toast';

const PIE_COLORS = ['#2563eb', '#dc2626', '#d97706', '#059669', '#7c3aed', '#db2777', '#0891b2'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

const safeParse = (dateStr) => {
    if (!dateStr) return new Date();
    const d = typeof dateStr === 'string' ? parseISO(dateStr) : new Date(dateStr);
    return isValid(d) ? d : new Date();
};

/** Income entries: type credit (or income). Everything else is money out. */
const isCreditEntry = (e) => ['credit', 'income'].includes(String(e?.type || '').toLowerCase());
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const FinanceDashboardPage = () => {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [summary, setSummary] = useState(null);
    const [expenses, setExpenses] = useState([]);
    const [payrolls, setPayrolls] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
    const [editingExpense, setEditingExpense] = useState(null);
    const [viewingExpense, setViewingExpense] = useState(null);
    const [editingPayroll, setEditingPayroll] = useState(null);
    const [isPayrollModalOpen, setIsPayrollModalOpen] = useState(false);
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);
    const { user } = useAuthStore();

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [filterCategory, setFilterCategory] = useState('All');
    const [filterType, setFilterType] = useState('All'); // All | credit | debit | payroll
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const PAGE_SIZE = 10;

    // Period & Timeframe filters for Dashboard Cards & Overview
    const [periodFilter, setPeriodFilter] = useState('month'); // 'all' | 'year' | 'month' | 'week'
    const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
    const [selectedMonth, setSelectedMonth] = useState(() => new Date().getMonth());
    const [weekOffset, setWeekOffset] = useState(0); // 0 = current week (Mon-Sun), -1 = last week, etc.

    // Cash Flow Chart Controls
    const [chartViewMode, setChartViewMode] = useState('weekly'); // 'weekly' | 'monthly' | 'yearly'
    const [chartRange, setChartRange] = useState('last6'); // 'last6' | 'last12' | 'year'

    // Active section tab
    const [activeTab, setActiveTab] = useState('overview'); // overview | history

    useEffect(() => {
        if (user?.company?.id) fetchFinanceData();
    }, [user]);

    const fetchFinanceData = async () => {
        setIsLoading(true);
        try {
            const [summaryRes, expensesRes, payrollsRes] = await Promise.all([
                financeService.getSummary(user.company.id),
                financeService.getExpenses(user.company.id),
                financeService.getPayroll(user.company.id)
            ]);

            const summaryData = summaryRes?.data || summaryRes || {};
            const expensesData = Array.isArray(expensesRes?.data || expensesRes)
                ? (expensesRes?.data || expensesRes) : [];
            const payrollsData = (Array.isArray(payrollsRes) ? payrollsRes : (payrollsRes?.data || []))
                .filter(p => p.status === 'paid' || p.status === 'sent');

            // All-time totals come from the server, like the app
            setSummary({
                ...summaryData,
                totalExpenses: summaryData.totalDebit ?? summaryData.totalExpenses,
                disbursementsCount: summaryData.payrollCount,
            });

            setExpenses(expensesData);
            setPayrolls(payrollsData);
        } catch (error) {
            console.error('Failed to fetch finance data:', error);
            toast.error('Failed to load financial data');
        } finally {
            setIsLoading(false);
        }
    };

    // Available years dynamically discovered from data
    const availableYears = useMemo(() => {
        const currentYr = new Date().getFullYear();
        const yrs = new Set([currentYr, currentYr - 1, currentYr - 2]);
        expenses.forEach(e => {
            if (e.date) {
                const y = safeParse(e.date).getFullYear();
                if (y > 2000 && y < 2100) yrs.add(y);
            }
        });
        payrolls.forEach(p => {
            const y = p.year || (p.createdAt ? safeParse(p.createdAt).getFullYear() : null);
            if (y && y > 2000 && y < 2100) yrs.add(Number(y));
        });
        return Array.from(yrs).sort((a, b) => b - a);
    }, [expenses, payrolls]);

    const activeWeekRange = useMemo(() => {
        const now = new Date();
        const day = now.getDay();
        const diffToMon = (day === 0 ? -6 : 1 - day) + weekOffset * 7;
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
        start.setHours(0, 0, 0, 0);
        const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
        end.setHours(23, 59, 59, 999);
        const fmt = (d) => `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
        return { start, end, label: `${fmt(start)} – ${fmt(end)}, ${end.getFullYear()}` };
    }, [weekOffset]);

    // Period summary calculation based on active filter (All Time, Specific Year, Specific Month, or Weekly)
    const periodSummary = useMemo(() => {
        if (periodFilter === 'all') {
            return summary;
        }

        // Same rule as the server: done entries (approved or paid), sent or paid payslips
        let filteredExp = expenses.filter(e => ['approved', 'paid'].includes(String(e.status || '').toLowerCase()));
        let filteredPay = payrolls;

        if (periodFilter === 'week') {
            filteredExp = filteredExp.filter(e => {
                const d = safeParse(e.date);
                return d >= activeWeekRange.start && d <= activeWeekRange.end;
            });
            filteredPay = filteredPay.filter(p => {
                const d = safeParse(p.paidAt || p.updatedAt || p.createdAt);
                return d >= activeWeekRange.start && d <= activeWeekRange.end;
            });
        } else {
            if (periodFilter === 'year' || periodFilter === 'month') {
                filteredExp = filteredExp.filter(e => safeParse(e.date).getFullYear() === selectedYear);
                filteredPay = filteredPay.filter(p => {
                    const y = p.year || safeParse(p.createdAt).getFullYear();
                    return y === selectedYear;
                });
            }

            if (periodFilter === 'month') {
                filteredExp = filteredExp.filter(e => safeParse(e.date).getMonth() === selectedMonth);
                filteredPay = filteredPay.filter(p => {
                    const m = p.month ? p.month - 1 : safeParse(p.createdAt).getMonth();
                    return m === selectedMonth;
                });
            }
        }

        const totalCredit = filteredExp.reduce((acc, e) => acc + (isCreditEntry(e) ? Number(e.amount || 0) : 0), 0);
        const totalDebit = filteredExp.reduce((acc, e) => acc + (!isCreditEntry(e) ? Number(e.amount || 0) : 0), 0);
        const totalPayroll = filteredPay.reduce((acc, p) => acc + Number(p.netSalary || p.amount || p.total || 0), 0);

        return {
            turnover: totalCredit,
            totalCredit,
            totalDebit,
            totalExpenses: totalDebit,
            totalPayroll,
            disbursementsCount: filteredPay.length
        };
    }, [summary, expenses, payrolls, periodFilter, selectedYear, selectedMonth, activeWeekRange]);

    // Totals for the chosen period from the server (the one source for web and
    // app). The local figures above show only until the server answers.
    const [serverPeriodSummary, setServerPeriodSummary] = useState(null);
    useEffect(() => {
        if (!user?.company?.id) return undefined;
        if (periodFilter === 'all') { setServerPeriodSummary(null); return undefined; }
        let cancelled = false;
        const period = periodFilter === 'week'
            ? { startDate: ymd(activeWeekRange.start), endDate: ymd(activeWeekRange.end) }
            : periodFilter === 'year'
                ? { year: selectedYear }
                : { year: selectedYear, month: selectedMonth + 1 };
        setServerPeriodSummary(null);
        financeService.getSummary(user.company.id, period)
            .then((res) => {
                if (cancelled) return;
                const d = res?.data || res || {};
                setServerPeriodSummary({
                    ...d,
                    totalExpenses: d.totalDebit ?? d.totalExpenses,
                    disbursementsCount: d.payrollCount,
                });
            })
            .catch(() => { /* keep the local figures */ });
        return () => { cancelled = true; };
    }, [user?.company?.id, periodFilter, selectedYear, selectedMonth, activeWeekRange, expenses, payrolls]);

    const activeSummary = periodFilter === 'all' ? summary : (serverPeriodSummary || periodSummary);

    const periodBadgeText = useMemo(() => {
        if (periodFilter === 'all') return 'All Time';
        if (periodFilter === 'week') return activeWeekRange.label;
        if (periodFilter === 'year') return `Year ${selectedYear}`;
        return `${SHORT_MONTHS[selectedMonth]} ${selectedYear}`;
    }, [periodFilter, selectedYear, selectedMonth, activeWeekRange]);

    // Dynamic Category pie data reacting to period filter
    const categoryData = useMemo(() => {
        const categoryMap = {};
        let filteredExp = expenses.filter(exp => !isCreditEntry(exp) && ['approved', 'paid'].includes(String(exp.status || '').toLowerCase()));
        let filteredPay = payrolls;

        if (periodFilter === 'week') {
            filteredExp = filteredExp.filter(e => {
                const d = safeParse(e.date);
                return d >= activeWeekRange.start && d <= activeWeekRange.end;
            });
            filteredPay = filteredPay.filter(p => {
                const d = safeParse(p.paidAt || p.updatedAt || p.createdAt);
                return d >= activeWeekRange.start && d <= activeWeekRange.end;
            });
        } else {
            if (periodFilter === 'year' || periodFilter === 'month') {
                filteredExp = filteredExp.filter(e => safeParse(e.date).getFullYear() === selectedYear);
                filteredPay = filteredPay.filter(p => (p.year || safeParse(p.createdAt).getFullYear()) === selectedYear);
            }
            if (periodFilter === 'month') {
                filteredExp = filteredExp.filter(e => safeParse(e.date).getMonth() === selectedMonth);
                filteredPay = filteredPay.filter(p => (p.month ? p.month - 1 : safeParse(p.createdAt).getMonth()) === selectedMonth);
            }
        }

        filteredExp.forEach(exp => {
            const cat = exp.category || 'Misc';
            categoryMap[cat] = (categoryMap[cat] || 0) + Number(exp.amount || 0);
        });

        const totalPayroll = filteredPay.reduce((acc, p) => acc + Number(p.netSalary || p.amount || p.total || 0), 0);
        if (totalPayroll > 0) categoryMap['Payroll'] = (categoryMap['Payroll'] || 0) + totalPayroll;

        return Object.entries(categoryMap)
            .sort((a, b) => b[1] - a[1])
            .map(([name, value], i) => ({ name, value, color: PIE_COLORS[i % PIE_COLORS.length] }));
    }, [expenses, payrolls, periodFilter, selectedYear, selectedMonth, activeWeekRange]);

    // Cash Flow Chart Data supporting Weekly, Monthly & Yearly views
    const chartData = useMemo(() => {
        if (!expenses.length && !payrolls.length) return [];

        if (chartViewMode === 'weekly') {
            const weeks = [];
            const now = new Date();
            const day = now.getDay();
            const diffToMon = day === 0 ? -6 : 1 - day;
            const currentMon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
            currentMon.setHours(0, 0, 0, 0);

            for (let i = 7; i >= 0; i--) {
                const start = new Date(currentMon.getFullYear(), currentMon.getMonth(), currentMon.getDate() - i * 7);
                const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
                end.setHours(23, 59, 59, 999);
                weeks.push({
                    start,
                    end,
                    label: `${SHORT_MONTHS[start.getMonth()]} ${start.getDate()}`,
                    fullLabel: `${SHORT_MONTHS[start.getMonth()]} ${start.getDate()} – ${SHORT_MONTHS[end.getMonth()]} ${end.getDate()}`,
                    revenue: 0,
                    expenses: 0,
                    payroll: 0
                });
            }

            expenses.forEach(exp => {
                if (exp.status !== 'approved') return;
                const d = safeParse(exp.date);
                const bucket = weeks.find(w => d >= w.start && d <= w.end);
                if (bucket) {
                    if (isCreditEntry(exp)) bucket.revenue += Number(exp.amount || 0);
                    else bucket.expenses += Number(exp.amount || 0);
                }
            });

            payrolls.forEach(p => {
                if (p.financeStatus !== 'approved') return;
                const d = safeParse(p.paidAt || p.updatedAt || p.createdAt);
                const bucket = weeks.find(w => d >= w.start && d <= w.end);
                if (bucket) {
                    bucket.payroll += Number(p.netSalary || p.amount || p.total || 0);
                }
            });

            return weeks;
        }

        if (chartViewMode === 'yearly') {
            const yearMap = {};
            const yrsSorted = [...availableYears].sort((a, b) => a - b);
            yrsSorted.forEach(y => {
                yearMap[y] = {
                    label: String(y),
                    fullLabel: `Year ${y}`,
                    year: y,
                    revenue: 0,
                    expenses: 0,
                    payroll: 0
                };
            });

            expenses.forEach(exp => {
                if (exp.status !== 'approved') return;
                const y = safeParse(exp.date).getFullYear();
                if (yearMap[y]) {
                    if (isCreditEntry(exp)) yearMap[y].revenue += Number(exp.amount || 0);
                    else yearMap[y].expenses += Number(exp.amount || 0);
                }
            });

            payrolls.forEach(p => {
                if (p.financeStatus !== 'approved') return;
                const y = p.year || safeParse(p.createdAt).getFullYear();
                if (yearMap[y]) {
                    yearMap[y].payroll += Number(p.netSalary || p.amount || p.total || 0);
                }
            });

            return Object.values(yearMap);
        }

        // Monthly mode
        const trendMap = {};
        const today = new Date();

        if (chartRange === 'year') {
            for (let m = 0; m < 12; m++) {
                const key = `${selectedYear}-${m}`;
                trendMap[key] = {
                    month: SHORT_MONTHS[m],
                    label: `${SHORT_MONTHS[m]} '${String(selectedYear).slice(-2)}`,
                    fullLabel: `${FULL_MONTHS[m]} ${selectedYear}`,
                    year: selectedYear,
                    monthNum: m,
                    revenue: 0,
                    expenses: 0,
                    payroll: 0
                };
            }
        } else {
            const count = chartRange === 'last12' ? 12 : 6;
            for (let i = count - 1; i >= 0; i--) {
                const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
                const yr = d.getFullYear();
                const m = d.getMonth();
                const key = `${yr}-${m}`;
                trendMap[key] = {
                    month: SHORT_MONTHS[m],
                    label: `${SHORT_MONTHS[m]} '${String(yr).slice(-2)}`,
                    fullLabel: `${FULL_MONTHS[m]} ${yr}`,
                    year: yr,
                    monthNum: m,
                    revenue: 0,
                    expenses: 0,
                    payroll: 0
                };
            }
        }

        expenses.forEach(exp => {
            if (exp.status !== 'approved') return;
            const d = safeParse(exp.date);
            const key = `${d.getFullYear()}-${d.getMonth()}`;
            if (trendMap[key]) {
                if (isCreditEntry(exp)) trendMap[key].revenue += Number(exp.amount || 0);
                else trendMap[key].expenses += Number(exp.amount || 0);
            }
        });

        payrolls.forEach(p => {
            if (p.financeStatus !== 'approved') return;
            const pMonth = p.month ? p.month - 1 : safeParse(p.createdAt).getMonth();
            const pYear = p.year || safeParse(p.createdAt).getFullYear();
            const key = `${pYear}-${pMonth}`;
            if (trendMap[key]) {
                trendMap[key].payroll += Number(p.netSalary || p.amount || p.total || 0);
            }
        });

        return Object.values(trendMap).sort((a, b) => a.year !== b.year ? a.year - b.year : a.monthNum - b.monthNum);
    }, [expenses, payrolls, chartViewMode, chartRange, selectedYear, availableYears]);

    const formatCurrency = (amount) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0);

    // Build unified transaction list: expenses + payroll rows
    const allTransactions = useMemo(() => {
        const expenseRows = expenses.map(e => ({
            id: e.id,
            _type: 'expense',
            rawType: isCreditEntry(e) ? 'credit' : 'debit', // income counts as credit
            title: e.title || '—',
            category: e.category || 'Misc',
            date: safeParse(e.date),
            dateStr: e.date,
            amount: Number(e.amount || 0),
            status: e.status || 'approved',
            employee: e.employee,
            description: e.description,
            currency: e.currency || 'INR',
            createdAt: e.createdAt,
            updatedAt: e.updatedAt,
            _raw: e
        }));

        const payrollRows = payrolls.map(p => ({
            id: `payroll-${p.id}`,
            _type: 'payroll',
            rawType: 'debit',
            title: `Payroll — ${p.employee?.user?.firstName || ''} ${p.employee?.user?.lastName || ''}`.trim() || 'Payroll Disbursement',
            category: 'Payroll',
            date: p.month && p.year ? new Date(p.year, p.month - 1, 1) : safeParse(p.createdAt),
            dateStr: p.createdAt,
            amount: Number(p.netSalary || p.amount || p.total || 0),
            status: p.financeStatus || 'pending',
            employee: p.employee,
            description: `Month: ${p.month || '?'}/${p.year || '?'} | Gross: ${formatCurrency(p.grossSalary || p.amount)} | Net: ${formatCurrency(p.netSalary || p.amount)}`,
            currency: 'INR',
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
            _raw: p
        }));

        return [...expenseRows, ...payrollRows].sort((a, b) => b.date - a.date);
    }, [expenses, payrolls]);

    // Known categories from data
    const knownCategories = useMemo(() => {
        const cats = new Set(['All']);
        allTransactions.forEach(t => cats.add(t.category));
        return Array.from(cats);
    }, [allTransactions]);

    // Filter
    const filteredTransactions = useMemo(() => {
        return allTransactions.filter(t => {
            const matchSearch =
                t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                t.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (t.employee?.user?.firstName || '').toLowerCase().includes(searchTerm.toLowerCase());

            const matchCategory = filterCategory === 'All' || t.category === filterCategory;

            const matchType =
                filterType === 'All' ||
                (filterType === 'credit' && t.rawType === 'credit') ||
                (filterType === 'debit' && t.rawType === 'debit' && t._type === 'expense') ||
                (filterType === 'payroll' && t._type === 'payroll');

            const tDate = t.date;
            const matchStart = !startDate || tDate >= new Date(startDate);
            const matchEnd = !endDate || tDate <= new Date(endDate + 'T23:59:59');

            return matchSearch && matchCategory && matchType && matchStart && matchEnd;
        });
    }, [allTransactions, searchTerm, filterCategory, filterType, startDate, endDate]);

    // Pagination
    const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
    const pagedTransactions = filteredTransactions.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

    const resetFilters = () => {
        setSearchTerm('');
        setFilterCategory('All');
        setFilterType('All');
        setStartDate('');
        setEndDate('');
        setCurrentPage(1);
    };

    const hasActiveFilters = searchTerm || filterCategory !== 'All' || filterType !== 'All' || startDate || endDate;

    const handleEditExpense = (t) => {
        if (t._type !== 'expense') return;
        setEditingExpense(t._raw);
        setIsExpenseModalOpen(true);
    };

    const handleViewExpense = (t) => {
        setViewingExpense(t._raw || t);
    };

    const handleDeleteExpense = async (t) => {
        if (t._type !== 'expense') return;
        if (!window.confirm(`Delete "${t.title}"? This cannot be undone.`)) return;
        try {
            await financeService.deleteExpense(t.id);
            toast.success('Transaction deleted');
            fetchFinanceData();
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to delete');
        }
    };

    const handleEditPayroll = (t) => {
        if (t._type !== 'payroll') return;
        setEditingPayroll(t);
        setIsPayrollModalOpen(true);
    };

    const handleDeletePayroll = async (t) => {
        const payrollId = t.id.replace('payroll-', '');
        if (!window.confirm(`Delete payroll for ${t.employee?.user?.firstName || 'this employee'}?`)) return;
        try {
            await financeService.deletePayroll(payrollId);
            toast.success('Payroll record deleted');
            fetchFinanceData();
        } catch (err) {
            toast.error(err?.response?.data?.message || 'Failed to delete payroll');
        }
    };

    const handleSavePayroll = async (id, data) => {
        try {
            await financeService.updatePayroll(id, data);
            toast.success('Payroll updated successfully');
            fetchFinanceData();
        } catch (err) {
            toast.error('Failed to update payroll');
            throw err;
        }
    };

    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    const toggleMobileSidebar = () => {
        setIsMobileSidebarOpen(!isMobileSidebarOpen);
    };

    const handleToggleSidebar = () => {
        setSidebarCollapsed(!sidebarCollapsed);
    };

    const netProfit = (activeSummary?.turnover || 0) - (activeSummary?.totalExpenses || 0) - (activeSummary?.totalPayroll || 0);

    // Custom tooltip for area chart
    const AreaTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        const fullTitle = payload[0]?.payload?.fullLabel || label;
        return (
            <div className="bg-card border border-border shadow-sm rounded-xl p-4 text-sm">
                <p className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wider mb-2">{fullTitle}</p>
                {payload.map((entry, i) => (
                    <div key={i} className="flex items-center justify-between gap-8 mt-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: entry.color }}>{entry.name}</span>
                        <span className="font-bold text-foreground">{formatCurrency(entry.value)}</span>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-background">
            <Header onToggleSidebar={toggleMobileSidebar} />
            <Sidebar
                isCollapsed={sidebarCollapsed}
                onToggleCollapse={handleToggleSidebar}
                isMobileOpen={isMobileSidebarOpen}
                onMobileClose={() => setIsMobileSidebarOpen(false)}
            />

            <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14 pb-6 flex flex-col min-h-screen`}>
                <div className="p-3 sm:p-4 md:p-5 max-w-[1600px] mx-auto w-full space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <p className="text-muted-foreground text-xs">Company financial overview</p>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setIsExportModalOpen(true)}
                                className="inline-flex items-center gap-1.5 h-8 px-3 border border-border bg-card text-foreground font-medium rounded-md text-xs hover:bg-muted/60 transition-colors cursor-pointer"
                                title="Export financial reports"
                            >
                                <Download size={14} />
                                Export
                            </button>
                            <button
                                onClick={fetchFinanceData}
                                className="inline-flex items-center justify-center h-8 w-8 border border-border bg-card text-muted-foreground rounded-md hover:bg-muted/60 transition-colors"
                                title="Refresh"
                            >
                                <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
                            </button>
                            <button
                                onClick={() => { setEditingExpense(null); setIsExpenseModalOpen(true); }}
                                className="inline-flex items-center gap-1.5 h-8 px-3 bg-primary text-white font-medium rounded-md text-xs hover:bg-primary/90 transition-colors"
                            >
                                <Plus size={14} strokeWidth={2.5} />
                                New Entry
                            </button>
                        </div>
                    </div>

                    {/* Period Filter + Tabs (compact toolbar) */}
                    <div className="bg-card border border-border rounded-lg px-3 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center bg-muted/50 p-0.5 rounded-md text-[11px] font-medium">
                                {[
                                    { key: 'all', label: 'All Time' },
                                    { key: 'year', label: 'Yearly' },
                                    { key: 'month', label: 'Monthly' },
                                    { key: 'week', label: 'Weekly' },
                                ].map((opt) => (
                                    <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() => {
                                            setPeriodFilter(opt.key);
                                            if (opt.key === 'year' && chartViewMode === 'monthly') setChartRange('year');
                                            if (opt.key === 'week') setChartViewMode('weekly');
                                            if (opt.key === 'month' && chartViewMode === 'yearly') setChartViewMode('monthly');
                                        }}
                                        className={`px-2.5 py-1 rounded transition-colors ${periodFilter === opt.key ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>

                            {periodFilter === 'week' && (
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setWeekOffset((w) => w - 1)}
                                        className="h-7 px-2 bg-background border border-border rounded-md text-[11px] font-medium hover:bg-muted"
                                        title="Previous week"
                                    >
                                        ‹
                                    </button>
                                    <span className="text-[11px] font-medium text-foreground px-1.5 tabular-nums">
                                        {activeWeekRange.label}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
                                        disabled={weekOffset >= 0}
                                        className="h-7 px-2 bg-background border border-border rounded-md text-[11px] font-medium hover:bg-muted disabled:opacity-40"
                                        title="Next week"
                                    >
                                        ›
                                    </button>
                                </div>
                            )}

                            {(periodFilter === 'year' || periodFilter === 'month') && (
                                <select
                                    value={selectedYear}
                                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                                    className="h-7 bg-background border border-border rounded-md px-2 text-[11px] font-medium text-foreground focus:ring-1 focus:ring-primary outline-none cursor-pointer"
                                >
                                    {availableYears.map(yr => (
                                        <option key={yr} value={yr}>{yr}</option>
                                    ))}
                                </select>
                            )}

                            {periodFilter === 'month' && (
                                <select
                                    value={selectedMonth}
                                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                                    className="h-7 bg-background border border-border rounded-md px-2 text-[11px] font-medium text-foreground focus:ring-1 focus:ring-primary outline-none cursor-pointer"
                                >
                                    {FULL_MONTHS.map((m, idx) => (
                                        <option key={idx} value={idx}>{m}</option>
                                    ))}
                                </select>
                            )}

                            <span className="text-[10px] font-medium text-muted-foreground tabular-nums">
                                {periodFilter === 'all' && 'All-time'}
                                {periodFilter === 'year' && selectedYear}
                                {periodFilter === 'month' && `${SHORT_MONTHS[selectedMonth]} ${selectedYear}`}
                                {periodFilter === 'week' && (weekOffset === 0 ? 'This Week' : `${Math.abs(weekOffset)}w ago`)}
                            </span>
                        </div>

                        <div className="flex items-center gap-0.5 bg-muted/40 p-0.5 rounded-md self-start lg:self-auto">
                            <button
                                onClick={() => setActiveTab('overview')}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${activeTab === 'overview' ? 'bg-card text-foreground shadow-sm border border-border/60' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                <BarChart2 size={13} /> Overview
                            </button>
                            <button
                                onClick={() => setActiveTab('history')}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${activeTab === 'history' ? 'bg-card text-foreground shadow-sm border border-border/60' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                                <Activity size={13} /> Activity
                                <span className="text-[10px] text-muted-foreground tabular-nums">{allTransactions.length}</span>
                            </button>
                        </div>
                    </div>

                    {/* Summary Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 md:gap-3">
                        <div className="bg-card px-3.5 py-3 border border-border rounded-lg flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Income</p>
                                <h3 className="text-lg font-semibold text-foreground tracking-tight tabular-nums leading-tight mt-0.5 truncate">
                                    {isLoading ? <span className="h-5 w-20 bg-muted rounded animate-pulse block" /> : formatCurrency(activeSummary?.turnover)}
                                </h3>
                                <p className="text-[10px] text-emerald-600 font-medium mt-0.5 flex items-center gap-0.5">
                                    <ArrowUpRight size={11} /> {periodFilter === 'all' ? 'Credits' : periodBadgeText}
                                </p>
                            </div>
                            <div className="w-8 h-8 shrink-0 bg-primary/10 rounded-md flex items-center justify-center text-primary">
                                <TrendingUp size={16} />
                            </div>
                        </div>

                        <div className="bg-card px-3.5 py-3 border border-border rounded-lg flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Expenses</p>
                                <h3 className="text-lg font-semibold text-foreground tracking-tight tabular-nums leading-tight mt-0.5 truncate">
                                    {isLoading ? <span className="h-5 w-20 bg-muted rounded animate-pulse block" /> : formatCurrency(activeSummary?.totalExpenses)}
                                </h3>
                                <p className="text-[10px] text-rose-500 font-medium mt-0.5 flex items-center gap-0.5">
                                    <TrendingDown size={11} /> {periodFilter === 'all' ? 'Spend' : periodBadgeText}
                                </p>
                            </div>
                            <div className="w-8 h-8 shrink-0 bg-rose-50 rounded-md flex items-center justify-center text-rose-600">
                                <Receipt size={16} />
                            </div>
                        </div>

                        <div className="bg-card px-3.5 py-3 border border-border rounded-lg flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Payroll</p>
                                <h3 className="text-lg font-semibold text-foreground tracking-tight tabular-nums leading-tight mt-0.5 truncate">
                                    {isLoading ? <span className="h-5 w-20 bg-muted rounded animate-pulse block" /> : formatCurrency(activeSummary?.totalPayroll)}
                                </h3>
                                <p className="text-[10px] text-muted-foreground font-medium mt-0.5">
                                    {periodFilter === 'all'
                                        ? `${payrolls.length} paid`
                                        : `${activeSummary?.disbursementsCount || 0} paid`}
                                </p>
                            </div>
                            <div className="w-8 h-8 shrink-0 bg-amber-50 rounded-md flex items-center justify-center text-amber-600">
                                <Wallet size={16} />
                            </div>
                        </div>

                        <div className={`px-3.5 py-3 rounded-lg flex items-center justify-between gap-2 border ${netProfit >= 0 ? 'bg-emerald-600 border-emerald-600' : 'bg-rose-600 border-rose-600'}`}>
                            <div className="min-w-0">
                                <p className="text-[10px] font-medium text-white/70 uppercase tracking-wide">Net Profit</p>
                                <h3 className="text-lg font-semibold text-white tracking-tight tabular-nums leading-tight mt-0.5 truncate">
                                    {isLoading ? <span className="h-5 w-20 bg-white/20 rounded animate-pulse block" /> : formatCurrency(netProfit)}
                                </h3>
                                <p className="text-[10px] text-white/80 font-medium mt-0.5">
                                    {netProfit >= 0 ? 'Healthy' : 'Deficit'}
                                    {periodFilter !== 'all' ? ` · ${periodBadgeText}` : ''}
                                </p>
                            </div>
                            <div className="w-8 h-8 shrink-0 bg-white/15 rounded-md flex items-center justify-center text-white">
                                <DollarSign size={16} />
                            </div>
                        </div>
                    </div>

                    {/* OVERVIEW TAB */}
                    {activeTab === 'overview' && (
                        <>
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                                <div className="lg:col-span-2 bg-card p-4 border border-border rounded-lg">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-sm font-semibold text-foreground">
                                                    {chartViewMode === 'yearly' ? 'Yearly Cash Flow' : chartViewMode === 'weekly' ? 'Weekly Cash Flow' : 'Monthly Cash Flow'}
                                                </h3>
                                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                                                    {chartViewMode === 'yearly' ? 'Annual' : chartViewMode === 'weekly' ? 'Last 8 Weeks' : (chartRange === 'year' ? selectedYear : chartRange === 'last12' ? '12 mo' : '6 mo')}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-2">
                                            <div className="flex items-center bg-muted/50 p-0.5 rounded-md text-[11px] font-medium">
                                                <button
                                                    type="button"
                                                    onClick={() => setChartViewMode('weekly')}
                                                    className={`px-2 py-1 rounded transition-colors ${chartViewMode === 'weekly' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                                                >
                                                    Weekly
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setChartViewMode('monthly')}
                                                    className={`px-2 py-1 rounded transition-colors ${chartViewMode === 'monthly' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                                                >
                                                    Monthly
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setChartViewMode('yearly')}
                                                    className={`px-2 py-1 rounded transition-colors ${chartViewMode === 'yearly' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                                                >
                                                    Yearly
                                                </button>
                                            </div>

                                            {chartViewMode === 'monthly' && (
                                                <select
                                                    value={chartRange}
                                                    onChange={(e) => setChartRange(e.target.value)}
                                                    className="h-7 bg-background border border-border rounded-md px-2 text-[11px] font-medium text-foreground focus:ring-1 focus:ring-primary outline-none cursor-pointer"
                                                >
                                                    <option value="last6">Last 6 Months</option>
                                                    <option value="last12">Last 12 Months</option>
                                                    <option value="year">Full Year {selectedYear}</option>
                                                </select>
                                            )}

                                            <div className="flex items-center gap-2.5 text-[10px] font-medium text-muted-foreground">
                                                <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-primary rounded" /> Income</span>
                                                <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-rose-400 rounded" /> Expenses</span>
                                                <span className="flex items-center gap-1"><span className="w-2 h-0.5 bg-amber-400 rounded" /> Payroll</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="h-[220px]">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                                                <defs>
                                                    <linearGradient id="colRev" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.12} />
                                                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                                                    </linearGradient>
                                                    <linearGradient id="colExp" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.1} />
                                                        <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                                                    </linearGradient>
                                                    <linearGradient id="colPay" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.1} />
                                                        <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} dy={6} />
                                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10 }} width={42} tickFormatter={(v) => `₹${v >= 1000 ? (v / 1000).toFixed(0) + 'K' : v}`} />
                                                <Tooltip content={<AreaTooltip />} />
                                                <Area type="monotone" dataKey="revenue" name="Income" stroke="#2563eb" strokeWidth={2} fill="url(#colRev)" activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: '#2563eb' }} />
                                                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#f43f5e" strokeWidth={1.75} fill="url(#colExp)" activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: '#f43f5e' }} />
                                                <Area type="monotone" dataKey="payroll" name="Payroll" stroke="#f59e0b" strokeWidth={1.75} fill="url(#colPay)" activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff', fill: '#f59e0b' }} />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>

                                <div className="bg-card p-4 border border-border rounded-lg flex flex-col">
                                    <div className="mb-2">
                                        <h3 className="text-sm font-semibold text-foreground">Expense Breakdown</h3>
                                        <p className="text-muted-foreground text-[11px] mt-0.5">
                                            {periodFilter === 'all' ? 'By category · All time' : `By category · ${periodBadgeText}`}
                                        </p>
                                    </div>
                                    {categoryData.length > 0 ? (
                                        <>
                                            <div className="h-[140px] w-full">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <RePieChart>
                                                        <Pie data={categoryData} innerRadius={42} outerRadius={62} paddingAngle={3} dataKey="value" stroke="none">
                                                            {categoryData.map((entry, i) => (
                                                                <Cell key={i} fill={entry.color} />
                                                            ))}
                                                        </Pie>
                                                        <Tooltip
                                                            content={({ active, payload }) => {
                                                                if (!active || !payload?.length) return null;
                                                                const d = payload[0].payload;
                                                                return (
                                                                    <div className="bg-card px-2.5 py-2 shadow-sm border border-border rounded-md text-xs">
                                                                        <p className="text-[10px] font-medium text-muted-foreground mb-0.5">{d.name}</p>
                                                                        <p className="font-semibold text-foreground tabular-nums">{formatCurrency(d.value)}</p>
                                                                    </div>
                                                                );
                                                            }}
                                                        />
                                                    </RePieChart>
                                                </ResponsiveContainer>
                                            </div>
                                            <div className="mt-2 space-y-1.5 flex-1">
                                                {categoryData.slice(0, 5).map((item, i) => (
                                                    <div key={i} className="flex items-center justify-between text-[11px]">
                                                        <div className="flex items-center gap-1.5 min-w-0">
                                                            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                                                            <span className="font-medium text-foreground truncate">{item.name}</span>
                                                        </div>
                                                        <span className="font-semibold text-foreground tabular-nums shrink-0 ml-2">{formatCurrency(item.value)}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    ) : (
                                        <div className="flex-1 flex items-center justify-center text-muted-foreground text-xs">No expense data</div>
                                    )}
                                </div>
                            </div>

                            <div className="bg-card border border-border rounded-lg overflow-hidden">
                                <div className="px-4 py-2.5 border-b border-border flex items-center justify-between">
                                    <h3 className="text-sm font-semibold text-foreground">Recent Transactions</h3>
                                    <button
                                        onClick={() => setActiveTab('history')}
                                        className="text-primary text-[11px] font-medium hover:underline"
                                    >
                                        View all →
                                    </button>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left">
                                        <thead>
                                            <tr className="bg-muted/40 border-b border-border">
                                                {['Transaction', 'Category', 'Date', 'Type', 'Status', 'Amount', ''].map((h, i) => (
                                                    <th key={i} className={`px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground ${['Type', 'Status'].includes(h) ? 'text-center' : h === 'Amount' ? 'text-right' : ''}`}>{h}</th>
                                                ))}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/60">
                                            {isLoading ? (
                                                Array.from({ length: 5 }).map((_, i) => (
                                                    <tr key={i}>
                                                        {Array.from({ length: 7 }).map((_, j) => (
                                                            <td key={j} className="px-3 py-2.5"><div className="h-3.5 bg-muted rounded animate-pulse w-20" /></td>
                                                        ))}
                                                    </tr>
                                                ))
                                            ) : allTransactions.slice(0, 5).map((t, idx) => (
                                                <TransactionRow
                                                    key={t.id || idx}
                                                    t={t}
                                                    formatCurrency={formatCurrency}
                                                    onView={() => handleViewExpense(t)}
                                                    onEdit={() => t._type === 'payroll' ? handleEditPayroll(t) : handleEditExpense(t)}
                                                    onDelete={() => t._type === 'payroll' ? handleDeletePayroll(t) : handleDeleteExpense(t)}
                                                />
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    )}

                    {/* HISTORY / FULL ACTIVITY TAB */}
                    {activeTab === 'history' && (
                        <div className="bg-card border border-border rounded-lg overflow-hidden">
                            <div className="px-3 py-2.5 border-b border-border space-y-2.5">
                                <div className="flex flex-col lg:flex-row lg:items-center gap-2">
                                    <div className="flex-1 grid grid-cols-2 lg:grid-cols-4 gap-2">
                                        <div className="relative col-span-2 lg:col-span-1">
                                            <Icon name="Search" size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                                            <input
                                                type="text"
                                                placeholder="Search..."
                                                value={searchTerm}
                                                onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                                                className="w-full h-8 bg-background border border-border rounded-md pl-8 pr-3 text-xs focus:ring-1 focus:ring-primary outline-none"
                                            />
                                        </div>

                                        <select
                                            value={filterType}
                                            onChange={e => { setFilterType(e.target.value); setCurrentPage(1); }}
                                            className="h-8 bg-background border border-border rounded-md px-2 text-xs font-medium text-foreground focus:ring-1 focus:ring-primary outline-none"
                                        >
                                            <option value="All">All Types</option>
                                            <option value="credit">Credit (Income)</option>
                                            <option value="debit">Debit (Expense)</option>
                                            <option value="payroll">Payroll</option>
                                        </select>

                                        <select
                                            value={filterCategory}
                                            onChange={e => { setFilterCategory(e.target.value); setCurrentPage(1); }}
                                            className="h-8 bg-background border border-border rounded-md px-2 text-xs font-medium text-foreground focus:ring-1 focus:ring-primary outline-none"
                                        >
                                            {knownCategories.map(c => <option key={c} value={c}>{c}</option>)}
                                        </select>

                                        <div className="flex items-center gap-1.5 col-span-2 lg:col-span-1">
                                            <input
                                                type="date"
                                                value={startDate}
                                                onChange={e => { setStartDate(e.target.value); setCurrentPage(1); }}
                                                className="flex-1 h-8 bg-background border border-border rounded-md px-2 text-[11px] font-medium text-foreground focus:ring-1 focus:ring-primary outline-none"
                                            />
                                            <span className="text-muted-foreground text-[10px]">–</span>
                                            <input
                                                type="date"
                                                value={endDate}
                                                onChange={e => { setEndDate(e.target.value); setCurrentPage(1); }}
                                                className="flex-1 h-8 bg-background border border-border rounded-md px-2 text-[11px] font-medium text-foreground focus:ring-1 focus:ring-primary outline-none"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {hasActiveFilters && (
                                            <button
                                                onClick={resetFilters}
                                                className="flex items-center gap-1 h-8 px-2.5 text-[11px] font-medium text-rose-600 bg-rose-50 border border-rose-100 rounded-md hover:bg-rose-100 transition-colors"
                                            >
                                                <X size={12} /> Clear
                                            </button>
                                        )}
                                        <button
                                            onClick={() => setIsExportModalOpen(true)}
                                            className="h-8 w-8 inline-flex items-center justify-center border border-border text-muted-foreground hover:text-foreground rounded-md hover:bg-muted/60 transition-colors cursor-pointer"
                                            title="Export"
                                        >
                                            <Download size={14} />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-[11px] text-muted-foreground">
                                        <span className="font-semibold text-foreground tabular-nums">{filteredTransactions.length}</span>
                                        {' / '}
                                        <span className="tabular-nums">{allTransactions.length}</span> transactions
                                        {hasActiveFilters && <span className="ml-1 text-primary">· filtered</span>}
                                    </p>
                                    <div className="flex items-center gap-3 text-[11px] font-medium">
                                        <span className="text-emerald-600 tabular-nums">↑ {formatCurrency(filteredTransactions.filter(t => t.rawType === 'credit').reduce((s, t) => s + t.amount, 0))}</span>
                                        <span className="text-rose-600 tabular-nums">↓ {formatCurrency(filteredTransactions.filter(t => t.rawType === 'debit').reduce((s, t) => s + t.amount, 0))}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className="bg-muted/40 border-b border-border">
                                            <th className="px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground w-8">#</th>
                                            <th className="px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Transaction</th>
                                            <th className="px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Category</th>
                                            <th className="px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Date</th>
                                            <th className="px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground text-center">Type</th>
                                            <th className="px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground text-center">Status</th>
                                            <th className="px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground text-right">Amount</th>
                                            <th className="px-3 py-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground text-center"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        {isLoading ? (
                                            Array.from({ length: 8 }).map((_, i) => (
                                                <tr key={i}>
                                                    {Array.from({ length: 8 }).map((_, j) => (
                                                        <td key={j} className="px-3 py-2.5"><div className="h-3.5 bg-muted rounded animate-pulse w-16" /></td>
                                                    ))}
                                                </tr>
                                            ))
                                        ) : pagedTransactions.length === 0 ? (
                                            <tr>
                                                <td colSpan="8" className="px-3 py-12 text-center">
                                                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                                        <Activity size={28} strokeWidth={1.25} />
                                                        <p className="text-xs font-medium">No transactions found</p>
                                                        {hasActiveFilters && (
                                                            <button onClick={resetFilters} className="text-primary text-[11px] font-medium hover:underline">Clear filters</button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            pagedTransactions.map((t, idx) => {
                                                const rowNum = (currentPage - 1) * PAGE_SIZE + idx + 1;
                                                return (
                                                    <tr key={t.id || idx} className="hover:bg-muted/30 transition-colors">
                                                        <td className="px-3 py-2 text-[11px] text-muted-foreground tabular-nums">{rowNum}</td>
                                                        <td className="px-3 py-2">
                                                            <div className="flex items-center gap-2">
                                                                <div className={`p-1.5 rounded-md shrink-0 ${t.rawType === 'credit' ? 'bg-emerald-50 text-emerald-600' : t._type === 'payroll' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'}`}>
                                                                    {t.rawType === 'credit' ? <ArrowDownRight size={13} /> : t._type === 'payroll' ? <Wallet size={13} /> : <CreditCard size={13} />}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="text-xs font-medium text-foreground truncate max-w-[180px]">{t.title}</p>
                                                                    <p className="text-[10px] text-muted-foreground">{t.employee?.user?.firstName ? `${t.employee.user.firstName} ${t.employee.user.lastName || ''}` : 'System'}</p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            <span className="text-[10px] font-medium bg-muted px-1.5 py-0.5 rounded text-muted-foreground whitespace-nowrap">
                                                                {t.category}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-2 text-[11px] text-muted-foreground whitespace-nowrap tabular-nums">
                                                            {isValid(t.date) ? format(t.date, 'MMM dd, yyyy') : '—'}
                                                        </td>
                                                        <td className="px-3 py-2 text-center">
                                                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${t.rawType === 'credit' ? 'bg-emerald-50 text-emerald-700' : t._type === 'payroll' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>
                                                                {t.rawType === 'credit' ? 'Credit' : t._type === 'payroll' ? 'Payroll' : 'Debit'}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-2 text-center">
                                                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${t.status === 'approved' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                                                                {t.status === 'approved' ? 'Done' : 'Pending'}
                                                            </span>
                                                        </td>
                                                        <td className={`px-3 py-2 text-xs font-semibold text-right whitespace-nowrap tabular-nums ${t.rawType === 'credit' ? 'text-emerald-600' : 'text-foreground'}`}>
                                                            {t.rawType === 'credit' ? '+' : '-'}{formatCurrency(t.amount)}
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            <div className="flex items-center justify-center gap-0.5">
                                                                <button
                                                                    onClick={() => handleViewExpense(t)}
                                                                    className="p-1 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded transition-colors"
                                                                    title="View details"
                                                                >
                                                                    <Icon name="Eye" size={13} />
                                                                </button>
                                                                {(t._type === 'expense' || t._type === 'payroll') && (
                                                                    <>
                                                                        <button
                                                                            onClick={() => t._type === 'payroll' ? handleEditPayroll(t) : handleEditExpense(t)}
                                                                            className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                                                                            title={t._type === 'payroll' ? 'Edit payroll' : 'Edit expense'}
                                                                        >
                                                                            <Edit2 size={13} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => t._type === 'payroll' ? handleDeletePayroll(t) : handleDeleteExpense(t)}
                                                                            className="p-1 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                                                            title={t._type === 'payroll' ? 'Delete payroll' : 'Delete expense'}
                                                                        >
                                                                            <Trash2 size={13} />
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {!isLoading && filteredTransactions.length > PAGE_SIZE && (
                                <div className="px-3 py-2.5 border-t border-border flex items-center justify-between">
                                    <p className="text-[11px] text-muted-foreground">
                                        Page <span className="font-semibold text-foreground tabular-nums">{currentPage}</span> of <span className="font-semibold text-foreground tabular-nums">{totalPages}</span>
                                    </p>
                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                            disabled={currentPage === 1}
                                            className="flex items-center gap-1 h-7 px-2 text-[11px] font-medium text-muted-foreground border border-border rounded-md hover:bg-muted/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                        >
                                            <ChevronLeft size={14} /> Prev
                                        </button>
                                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                            const page = currentPage <= 3 ? i + 1 : currentPage + i - 2;
                                            if (page < 1 || page > totalPages) return null;
                                            return (
                                                <button
                                                    key={page}
                                                    onClick={() => setCurrentPage(page)}
                                                    className={`w-7 h-7 text-[11px] font-semibold rounded-md transition-colors ${currentPage === page ? 'bg-primary text-white' : 'text-muted-foreground border border-border hover:bg-muted/60'}`}
                                                >
                                                    {page}
                                                </button>
                                            );
                                        })}
                                        <button
                                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                            disabled={currentPage === totalPages}
                                            className="flex items-center gap-1 h-7 px-2 text-[11px] font-medium text-muted-foreground border border-border rounded-md hover:bg-muted/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                        >
                                            Next <ChevronRight size={14} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <ExpenseModal
                    isOpen={isExpenseModalOpen}
                    onClose={() => { setIsExpenseModalOpen(false); setEditingExpense(null); }}
                    onSuccess={fetchFinanceData}
                    expenseToEdit={editingExpense}
                />
                <ExpenseViewModal
                    isOpen={!!viewingExpense}
                    onClose={() => setViewingExpense(null)}
                    expense={viewingExpense}
                />
                <PayrollEditModal
                    isOpen={isPayrollModalOpen}
                    onClose={() => { setIsPayrollModalOpen(false); setEditingPayroll(null); }}
                    payroll={editingPayroll}
                    onSave={handleSavePayroll}
                />
                <FinanceExportModal
                    isOpen={isExportModalOpen}
                    onClose={() => setIsExportModalOpen(false)}
                    allTransactions={allTransactions}
                    filteredTransactions={filteredTransactions}
                    availableYears={availableYears}
                    defaultYear={selectedYear}
                    defaultMonth={selectedMonth}
                    knownCategories={knownCategories}
                    companyName={user?.company?.name || 'Company'}
                />
            </main>
        </div>
    );
};

const TransactionRow = ({ t, formatCurrency, onView, onEdit, onDelete }) => (
    <tr className="hover:bg-muted/30 transition-colors">
        <td className="px-3 py-2">
            <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-md shrink-0 ${t.rawType === 'credit' ? 'bg-emerald-50 text-emerald-600' : t._type === 'payroll' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'}`}>
                    {t.rawType === 'credit' ? <ArrowDownRight size={13} /> : t._type === 'payroll' ? <Wallet size={13} /> : <CreditCard size={13} />}
                </div>
                <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground truncate max-w-[160px]">{t.title}</p>
                    <p className="text-[10px] text-muted-foreground">{t.employee?.user?.firstName || 'System'}</p>
                </div>
            </div>
        </td>
        <td className="px-3 py-2">
            <span className="text-[10px] font-medium bg-muted px-1.5 py-0.5 rounded text-muted-foreground">{t.category}</span>
        </td>
        <td className="px-3 py-2 text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
            {isValid(t.date) ? format(t.date, 'MMM dd, yyyy') : '—'}
        </td>
        <td className="px-3 py-2 text-center">
            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${t.rawType === 'credit' ? 'bg-emerald-50 text-emerald-700' : t._type === 'payroll' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'}`}>
                {t.rawType === 'credit' ? 'Credit' : t._type === 'payroll' ? 'Payroll' : 'Debit'}
            </span>
        </td>
        <td className="px-3 py-2 text-center">
            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${t.status === 'approved' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                {t.status === 'approved' ? 'Done' : 'Pending'}
            </span>
        </td>
        <td className={`px-3 py-2 text-xs font-semibold tabular-nums ${t.rawType === 'credit' ? 'text-emerald-600' : 'text-foreground'}`}>
            {t.rawType === 'credit' ? '+' : '-'}{formatCurrency(t.amount)}
        </td>
        <td className="px-3 py-2">
            <div className="flex items-center justify-center gap-0.5">
                <button onClick={onView} className="p-1 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded transition-colors" title="View">
                    <Icon name="Eye" size={13} />
                </button>
                {(t._type === 'expense' || t._type === 'payroll') && (
                    <>
                        <button onClick={onEdit} className="p-1 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors" title="Edit">
                            <Edit2 size={13} />
                        </button>
                        <button onClick={onDelete} className="p-1 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded transition-colors" title="Delete">
                            <Trash2 size={13} />
                        </button>
                    </>
                )}
            </div>
        </td>
    </tr>
);

export default FinanceDashboardPage;
