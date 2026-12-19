import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';
import api, { LONG_TIMEOUT } from '../../../api/client';
import financeService from '../../../services/finance.service';
import { leaveService } from '../../../services/leaveService';
import { attendanceService } from '../../../services/attendance.service';
import PayrollReviewModal from '../components/PayrollReviewModal';
import SalaryHoldModal from '../components/SalaryHoldModal';
import AttendanceCalendar from '../../attendance/components/AttendanceCalendar';
import { DetailSkeleton } from '../../../components/ui/Skeleton';
import { toast } from 'react-hot-toast';
import ModalBehavior from '../../../components/ui/ModalBehavior';

const actionBtn =
    "inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium rounded-md border transition-colors disabled:opacity-50 whitespace-nowrap";

const STATUS_CHIP = {
    paid: "bg-emerald-50 text-emerald-700",
    sent: "bg-[color-mix(in_srgb,#6d5efc_12%,white)] text-primary",
    hold: "bg-amber-50 text-amber-800",
    unpaid: "bg-rose-50 text-rose-700",
    draft: "bg-amber-50 text-amber-700",
};

const StatRow = ({ label, hint, value, valueClass = "text-foreground", extra }) => (
    <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{label}</p>
            {hint ? <p className="text-[10px] text-muted-foreground/80 mt-0.5 leading-snug">{hint}</p> : null}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
            <p className={`text-xs font-medium tabular-nums whitespace-nowrap ${valueClass}`}>{value}</p>
            {extra}
        </div>
    </div>
);

const formatTime = (time) => {
    if (!time) return '---';
    const [h, m] = String(time).split(':');
    const hour = Number(h);
    if (Number.isNaN(hour)) return time;
    const suffix = hour >= 12 ? 'PM' : 'AM';
    return `${hour % 12 === 0 ? 12 : hour % 12}:${m} ${suffix}`;
};

const PayrollDetailsPage = () => {

    const { id } = useParams();
    const navigate = useNavigate();
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [loading, setLoading] = useState(true);
    const [payroll, setPayroll] = useState(null);
    const [leaves, setLeaves] = useState([]);
    const [halfDaysList, setHalfDaysList] = useState([]);
    const [loadingTimeline, setLoadingTimeline] = useState(false);
    const [waivingMap, setWaivingMap] = useState({});

    // Sibling payroll records for switching employees within this cycle
    const [cyclePayrolls, setCyclePayrolls] = useState([]);
    const [loadingCycle, setLoadingCycle] = useState(false);


    // Modal & action button states
    const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const [isPrintingPdf, setIsPrintingPdf] = useState(false);
    const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
    const [isRecalculating, setIsRecalculating] = useState(false);
    const [isHoldModalOpen, setIsHoldModalOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Edit form state
    const [editFormData, setEditFormData] = useState({
        basicSalary: 0,
        allowances: 0,
        deductions: 0,
        overtime: 0,
        status: 'draft',
        notes: ''
    });

    const fetchPayrollDetails = useCallback(async (payrollId) => {
        setLoading(true);
        try {
            const payrollData = await financeService.getPayrollById(payrollId);
            if (!payrollData) {
                throw new Error("Payroll record not found");
            }
            setPayroll(payrollData);

            // Populate edit form
            setEditFormData({
                basicSalary: payrollData.basicSalary || 0,
                allowances: payrollData.allowances || 0,
                deductions: payrollData.deductions || 0,
                overtime: payrollData.overtime || 0,
                status: payrollData.status || 'draft',
                notes: payrollData.notes || ''
            });

            // Fetch sibling cycle payrolls if not already fetched or if month/year changed
            if (payrollData?.companyId && payrollData?.month && payrollData?.year) {
                fetchCyclePayrolls(payrollData.companyId, payrollData.month, payrollData.year);
            }

            // Fetch employee leaves to show history for this specific cycle month/year
            if (payrollData?.employeeId) {
                try {
                    const leavesData = await leaveService.getEmployeeLeaves(payrollData.employeeId);
                    const leavesList = leavesData?.data?.data || leavesData?.data || leavesData || [];

                    const cycleMonth = Number(payrollData.month);
                    const cycleYear = Number(payrollData.year);
                    const filtered = Array.isArray(leavesList) ? leavesList.filter(lv => {
                        if (!lv || !lv.startDate || !lv.endDate) return false;
                        const start = new Date(lv.startDate);
                        const end = new Date(lv.endDate);
                        return (start.getMonth() + 1 === cycleMonth && start.getFullYear() === cycleYear) ||
                               (end.getMonth() + 1 === cycleMonth && end.getFullYear() === cycleYear);
                    }) : [];
                    setLeaves(filtered);
                } catch (leaveErr) {
                    console.warn("Non-fatal: could not load employee leaves:", leaveErr);
                    setLeaves([]);
                }
            }

            // Fetch employee attendance timeline for this cycle to identify all half-day events & late penalties
            if (payrollData?.employeeId && payrollData?.month && payrollData?.year) {
                try {
                    setLoadingTimeline(true);
                    const cycleMonth = Number(payrollData.month);
                    const cycleYear = Number(payrollData.year);
                    const daysInMonth = new Date(cycleYear, cycleMonth, 0).getDate();
                    const startDate = `${cycleYear}-${String(cycleMonth).padStart(2, '0')}-01`;
                    const endDate = `${cycleYear}-${String(cycleMonth).padStart(2, '0')}-${String(daysInMonth).padStart(2, '0')}`;

                    const timelineRes = await attendanceService.getTimeline(payrollData.employeeId, { startDate, endDate });
                    const days = timelineRes?.days || (Array.isArray(timelineRes) ? timelineRes : []);

                    const perDay = payrollData.totalWorkingDays > 0 ? (payrollData.basicSalary / payrollData.totalWorkingDays) : 0;
                    const halfDeductionUnit = Math.round(perDay * 0.5);

                    const exceptions = [];
                    for (const day of days) {
                        const isScheduledHalfDay = day.saturdayInfo?.policy === 'half_day' || day.type === 'holiday_half';
                        const isUnclosedPunch = Boolean(day.checkInTime && !day.checkOutTime && day.date < new Date().toLocaleDateString('en-CA'));
                        const isMissingCheckout = Boolean(!day.lateDeductionWaived && (day.isMissingCheckout || isUnclosedPunch));
                        const isWaivedMissingCheckout = Boolean(day.lateDeductionWaived && (day.isMissingCheckout || isUnclosedPunch));
                        const isLoggedHalfDay = (day.type === 'half-day' && !isScheduledHalfDay) || isMissingCheckout;
                        const isLateArrival = (day.isLate || day.type === 'late') && !day.isMissingCheckout && !isWaivedMissingCheckout;
                        const isHalfDayLeave = day.leave && (day.leave.type?.toLowerCase().includes('half') || day.type === 'half-day');

                        if (isScheduledHalfDay || isLoggedHalfDay || isWaivedMissingCheckout || isLateArrival || isHalfDayLeave) {
                            let category = 'Office Schedule';
                            let reasonLabel = day.policyLabel || 'Official Half-Day Shift';
                            let deductionText = '₹0 (Paid)';
                            let deductionType = 'free';

                            if (isMissingCheckout) {
                                category = 'Missing Check-Out';
                                reasonLabel = 'Employee Did Not Check Out (Penalized as Half Day)';
                                deductionText = `-₹${halfDeductionUnit.toLocaleString('en-IN')} (50% Pay Deducted)`;
                                deductionType = 'deducted';
                            } else if (isWaivedMissingCheckout) {
                                category = 'Missing Check-Out';
                                reasonLabel = 'Employee Did Not Check Out (Waived by Admin)';
                                deductionText = '₹0 (Waived by Admin)';
                                deductionType = 'waived';
                            } else if (isScheduledHalfDay) {
                                category = 'Office Policy';
                                reasonLabel = day.policyLabel || `${day.saturdayInfo?.isSecondSaturday ? '2nd Saturday' : 'Saturday'} Half-Day Shift`;
                                deductionText = '₹0 (Official Half-Day)';
                                deductionType = 'scheduled';
                            } else if (isLoggedHalfDay) {
                                category = 'Half-Day Shift';
                                reasonLabel = 'Logged Half-Day Attendance';
                                deductionText = `-₹${halfDeductionUnit.toLocaleString('en-IN')}`;
                                deductionType = 'deducted';
                            } else if (isLateArrival) {
                                category = 'Late Check-In';
                                reasonLabel = `Late Arrival (${day.checkInTime ? formatTime(day.checkInTime) : 'Late'})`;
                                if (day.lateDeductionWaived) {
                                    deductionText = '₹0 (Waived by Admin)';
                                    deductionType = 'waived';
                                } else {
                                    deductionText = `-₹${halfDeductionUnit.toLocaleString('en-IN')} (50% Pay Deducted)`;
                                    deductionType = 'deducted';
                                }
                            } else if (isHalfDayLeave) {
                                category = 'Half-Day Leave';
                                reasonLabel = day.leave?.reason || `${day.leave?.type} Half-Day Leave`;
                                deductionText = 'Subject to Leave Quota';
                                deductionType = 'leave';
                            }

                            exceptions.push({
                                ...day,
                                category,
                                reasonLabel,
                                deductionText,
                                deductionType,
                                isScheduledHalfDay,
                                isLoggedHalfDay,
                                isLateArrival,
                                isHalfDayLeave,
                            });
                        }
                    }

                    exceptions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                    setHalfDaysList(exceptions);
                } catch (timelineErr) {
                    console.warn("Non-fatal: could not load attendance timeline for payroll:", timelineErr);
                    setHalfDaysList([]);
                } finally {
                    setLoadingTimeline(false);
                }
            }
        } catch (err) {

            console.error("Failed to load payroll details:", err);
            toast.error("Failed to load payroll details.");
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchCyclePayrolls = async (companyId, month, year) => {
        setLoadingCycle(true);
        try {
            const list = await financeService.getPayroll(companyId, month, year);
            const array = Array.isArray(list) ? list : [];
            // Sort alphabetically by employee first name
            array.sort((a, b) => {
                const nameA = (a.employee?.user?.firstName || '').toLowerCase();
                const nameB = (b.employee?.user?.firstName || '').toLowerCase();
                return nameA.localeCompare(nameB);
            });
            setCyclePayrolls(array);
        } catch (err) {
            console.warn("Could not load sibling cycle payrolls:", err);
        } finally {
            setLoadingCycle(false);
        }
    };

    useEffect(() => {
        if (id) {
            fetchPayrollDetails(id);
        }
    }, [id, fetchPayrollDetails]);

    const formatCurrency = (amount) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount || 0);
    };

    const fmtDate = (d) => {
        if (!d) return '---';
        return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    const inclusiveDays = (start, end) => {
        if (!start || !end) return 0;
        const s = new Date(start);
        const e = new Date(end);
        const diff = e.getTime() - s.getTime();
        return Math.round(diff / (1000 * 60 * 60 * 24)) + 1;
    };

    const handleToggleWaiveLate = async (day, waived) => {

        if (!payroll?.employeeId) return;
        const key = day.attendanceId || day.date;
        setWaivingMap(prev => ({ ...prev, [key]: true }));
        try {
            if (day.attendanceId) {
                await attendanceService.toggleWaiveLate(day.attendanceId, waived);
            } else {
                await attendanceService.waiveLateByDate(payroll.employeeId, day.date, waived);
            }
            toast.success(waived ? 'Late deduction waived by admin!' : 'Late deduction restored!');
            // Recalculate payroll so numbers update live
            await financeService.bulkGenerateRealPayroll(
                payroll.month,
                payroll.year,
                payroll.companyId,
                payroll.employeeId
            );
            await fetchPayrollDetails(payroll.id);
        } catch (err) {
            console.error('Failed to toggle waiver:', err);
            toast.error('Failed to update late deduction status.');
        } finally {
            setWaivingMap(prev => ({ ...prev, [key]: false }));
        }
    };

    // --- Action Handlers ---


    // 1. Download PDF
    const handleDownloadPdf = async () => {
        if (!payroll?.id) return;
        setIsDownloadingPdf(true);
        try {
            const blob = await financeService.getPayslipPdf(payroll.id);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            const empCode = payroll.employee?.employeeCode || 'EMP';
            a.download = `payslip-${empCode}-${payroll.month}-${payroll.year}.pdf`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => window.URL.revokeObjectURL(url), 2000);
            toast.success('Payslip PDF downloaded');
        } catch (err) {
            console.error('PDF download error:', err);
            toast.error('Failed to download PDF payslip.');
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    // 2. Print / Preview PDF
    const handlePrintPdf = async () => {
        if (!payroll?.id) return;
        setIsPrintingPdf(true);
        try {
            const blob = await financeService.getPayslipPdf(payroll.id);
            const url = window.URL.createObjectURL(blob);
            window.open(url, '_blank', 'noopener');
            setTimeout(() => window.URL.revokeObjectURL(url), 60000);
        } catch (err) {
            console.error('Print error:', err);
            toast.error('Failed to preview payslip.');
        } finally {
            setIsPrintingPdf(false);
        }
    };

    // 3. Toggle Status (Paid / Draft)
    const handleTogglePaidStatus = async () => {
        if (!payroll?.id) return;
        const newStatus = payroll.status === 'paid' ? 'draft' : 'paid';
        setIsUpdatingStatus(true);
        try {
            await financeService.updatePayroll(payroll.id, { status: newStatus });
            setPayroll(prev => ({ ...prev, status: newStatus }));
            setCyclePayrolls(prev => prev.map(p => p.id === payroll.id ? { ...p, status: newStatus } : p));
            toast.success(`Payroll marked as ${newStatus.toUpperCase()}`);
        } catch (err) {
            console.error('Failed to update status:', err);
            // e.g. "This held salary is payable from 2027-01-24 ..."
            toast.error(err?.response?.data?.message || 'Failed to update payroll status.');
        } finally {
            setIsUpdatingStatus(false);
        }
    };

    // 4. Recalculate / Regenerate
    const handleRecalculate = async () => {
        if (!payroll?.id) return;
        const confirmMsg = `Recalculate payroll for ${payroll.employee?.user?.firstName || 'this employee'} (${payroll.month}/${payroll.year}) from latest attendance & leaves?`;
        if (!window.confirm(confirmMsg)) return;

        setIsRecalculating(true);
        try {
            await financeService.bulkGenerateRealPayroll(
                payroll.month,
                payroll.year,
                payroll.companyId,
                payroll.employeeId
            );
            toast.success('Payroll recalculated successfully from live attendance!');
            await fetchPayrollDetails(payroll.id);
        } catch (err) {
            console.error('Recalculate failed:', err);
            toast.error('Failed to recalculate payroll.');
        } finally {
            setIsRecalculating(false);
        }
    };

    // 5. Save Manual Edits
    const handleSaveEdit = async (e) => {
        e.preventDefault();
        if (!payroll?.id) return;
        try {
            const basic = parseFloat(editFormData.basicSalary) || 0;
            const allow = parseFloat(editFormData.allowances) || 0;
            const ded = parseFloat(editFormData.deductions) || 0;
            const ot = parseFloat(editFormData.overtime) || 0;
            const calculatedNet = Math.max(0, basic + allow + ot - ded);

            const payload = {
                basicSalary: basic,
                allowances: allow,
                deductions: ded,
                overtime: ot,
                netSalary: calculatedNet,
                status: editFormData.status,
                notes: editFormData.notes
            };

            await financeService.updatePayroll(payroll.id, payload);
            setPayroll(prev => ({ ...prev, ...payload }));
            setCyclePayrolls(prev => prev.map(p => p.id === payroll.id ? { ...p, ...payload } : p));
            setIsEditModalOpen(false);
            toast.success('Payroll details updated successfully!');
        } catch (err) {
            console.error('Failed to save payroll edits:', err);
            toast.error('Failed to save changes.');
        }
    };

    // 6. Delete Payroll
    const handleDeletePayroll = async () => {
        if (!payroll?.id) return;
        const empName = payroll.employee?.user?.firstName || 'Employee';
        if (!window.confirm(`Are you sure you want to delete the payroll record for ${empName}? This cannot be undone.`)) return;

        setIsDeleting(true);
        try {
            await financeService.deletePayroll(payroll.id);
            toast.success('Payroll record deleted');
            navigate('/payroll');
        } catch (err) {
            console.error('Delete failed:', err);
            toast.error('Failed to delete payroll record.');
            setIsDeleting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-background">
                <Header />
                <Sidebar isCollapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)} />
                <main className={`transition-all duration-300 ${sidebarCollapsed ? "lg:ml-16" : "lg:ml-60"} pt-16`}>
                    <div className="max-w-6xl mx-auto px-6 py-8">
                        <DetailSkeleton />
                    </div>
                </main>
            </div>
        );
    }

    if (!payroll) {
        return (
            <div className="min-h-screen bg-background">
                <Header />
                <Sidebar isCollapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)} />
                <main className={`transition-all duration-300 ${sidebarCollapsed ? "lg:ml-16" : "lg:ml-60"} pt-16`}>
                    <div className="max-w-4xl mx-auto px-6 py-12 text-center">
                        <Icon name="AlertCircle" className="text-muted-foreground/30 mx-auto mb-4" size={48} />
                        <h2 className="text-lg font-bold text-foreground mb-1">Payroll Record Not Found</h2>
                        <p className="text-muted-foreground text-sm mb-4">The payroll record you are looking for does not exist or you do not have permission to view it.</p>
                        <button onClick={() => navigate(-1)} className="px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl">Go Back</button>
                    </div>
                </main>
            </div>
        );
    }

    const employee = payroll.employee || {};
    const user = employee.user || {};
    const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || 'Employee';
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const monthLabel = monthNames[payroll.month - 1] || '---';
    const perDayRate = payroll.totalWorkingDays > 0 ? (payroll.basicSalary / payroll.totalWorkingDays) : 0;

    // Derived deduction details for transparent audit breakdown
    const halfPercent = Number(payroll.halfDayPercent) || 50;
    const halfDayRate = perDayRate * (halfPercent / 100);

    const rejectedDays = Number(payroll.rejectedLeaveDeductionDays) || 0;
    const rejectedAmount = Number(payroll.rejectedLeaveDeductionAmount) || (rejectedDays * perDayRate);
    const totalLeaveDeduction = Number(payroll.leaveDeduction) || 0;
    const normalUnpaidDays = Math.max(0, (Number(payroll.unpaidLeaves) || 0) - rejectedDays);
    const normalLeaveDeduction = Math.max(0, totalLeaveDeduction - rejectedAmount);

    const totalHalfDeduction = Number(payroll.halfDeduction) || 0;
    const lateDeductionCount = Number(payroll.lateDeductionCount) || 0;
    const lateDeductionAmount = Number(payroll.lateDeductionAmount) || (lateDeductionCount * halfDayRate);
    const regularHalfDeduction = Math.max(0, totalHalfDeduction - lateDeductionAmount);
    const regularHalfDaysCount = halfDayRate > 0 ? Math.round(regularHalfDeduction / halfDayRate) : 0;
    const totalPenalizedHalfDays = regularHalfDaysCount + lateDeductionCount;

    // Sibling navigation indices
    const currentIdx = cyclePayrolls.findIndex(p => p.id === payroll.id);
    const prevPayroll = currentIdx > 0 ? cyclePayrolls[currentIdx - 1] : null;
    const nextPayroll = currentIdx >= 0 && currentIdx < cyclePayrolls.length - 1 ? cyclePayrolls[currentIdx + 1] : null;

    return (
        <div className="min-h-screen bg-background">
            <Header />
            <Sidebar isCollapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)} />

            <main className={`transition-all duration-300 ${sidebarCollapsed ? "lg:ml-16" : "lg:ml-60"} pt-14 pb-6`}>
                <div className="max-w-[1100px] mx-auto px-3 sm:px-4 md:px-5 py-3 space-y-3">

                    <div className="flex items-center justify-between gap-2">
                        <button
                            onClick={() => navigate('/payroll')}
                            className="inline-flex items-center gap-1.5 h-8 px-2.5 text-xs font-medium text-foreground bg-card border border-border rounded-md hover:bg-muted transition-colors"
                        >
                            <Icon name="ArrowLeft" size={14} />
                            Payroll
                        </button>

                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => prevPayroll && navigate(`/payroll/${prevPayroll.id}`)}
                                disabled={!prevPayroll}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                title={prevPayroll ? `Previous: ${prevPayroll.employee?.user?.firstName || 'Employee'}` : 'First employee in cycle'}
                                aria-label="Previous employee"
                            >
                                <Icon name="ChevronLeft" size={15} />
                            </button>

                            <div className="relative">
                                <select
                                    value={payroll.id}
                                    onChange={(e) => navigate(`/payroll/${e.target.value}`)}
                                    className="appearance-none h-8 bg-card hover:bg-muted text-foreground text-xs font-medium pl-2.5 pr-7 rounded-md border border-border focus:outline-none focus:border-primary cursor-pointer max-w-[200px] sm:max-w-[280px]"
                                >
                                    {cyclePayrolls.length > 0 ? (
                                        cyclePayrolls.map((cp, idx) => {
                                            const u = cp.employee?.user || {};
                                            const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Employee';
                                            const code = cp.employee?.employeeCode || 'N/A';
                                            return (
                                                <option key={cp.id} value={cp.id}>
                                                    {idx + 1}. {name} ({code}) · {formatCurrency(cp.netSalary)}
                                                </option>
                                            );
                                        })
                                    ) : (
                                        <option value={payroll.id}>{fullName} ({employee.employeeCode || 'N/A'})</option>
                                    )}
                                </select>
                                <Icon name="ChevronDown" size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                            </div>

                            <button
                                onClick={() => nextPayroll && navigate(`/payroll/${nextPayroll.id}`)}
                                disabled={!nextPayroll}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                title={nextPayroll ? `Next: ${nextPayroll.employee?.user?.firstName || 'Employee'}` : 'Last employee in cycle'}
                                aria-label="Next employee"
                            >
                                <Icon name="ChevronRight" size={15} />
                            </button>

                            {cyclePayrolls.length > 0 && (
                                <span className="text-[11px] font-medium text-muted-foreground tabular-nums pl-1">
                                    {currentIdx >= 0 ? currentIdx + 1 : 1}/{cyclePayrolls.length}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="bg-card rounded-lg border border-border p-3.5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 bg-primary text-primary-foreground rounded-lg flex items-center justify-center text-xs font-semibold shrink-0">
                                    {user.firstName?.[0] || 'E'}{user.lastName?.[0] || ''}
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <h2 className="text-sm font-semibold text-foreground truncate">{fullName}</h2>
                                        {employee.department && (
                                            <span className="text-[10px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">
                                                {typeof employee.department === 'string' ? employee.department : employee.department.name}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        {employee.employeeCode || 'No ID'} · {monthLabel} {payroll.year}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 sm:text-right">
                                <div>
                                    <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Net payable</p>
                                    <p className="text-lg font-semibold text-foreground tabular-nums leading-tight">{formatCurrency(payroll.netSalary)}</p>
                                </div>
                                <span className={`inline-flex items-center h-6 px-2 text-[10px] font-semibold rounded-md uppercase tracking-wide ${STATUS_CHIP[payroll.status] || STATUS_CHIP.draft}`}>
                                    {payroll.status === 'hold' ? 'On hold' : (payroll.status || 'draft')}
                                </span>
                            </div>
                        </div>

                        {payroll.status === 'hold' && (
                            <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0">
                                    <Icon name="AlertTriangle" size={15} className="text-amber-700 shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                        <p className="font-medium text-amber-950">This salary is on hold</p>
                                        <p className="text-[11px] text-amber-800 mt-0.5">
                                            {payroll.notes || 'Disbursement is blocked. Payslip email is disabled until the hold is released.'}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setIsHoldModalOpen(true)}
                                    className={`${actionBtn} bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 self-start sm:self-auto`}
                                >
                                    <Icon name="CheckCircle2" size={14} />
                                    Release hold
                                </button>
                            </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-border">
                            <button
                                onClick={() => setIsHoldModalOpen(true)}
                                className={`${actionBtn} ${
                                    payroll.status === 'hold'
                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                                        : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                }`}
                            >
                                <Icon name={payroll.status === 'hold' ? "CheckCircle2" : "PauseCircle"} size={14} />
                                {payroll.status === 'hold' ? "Release hold" : "Put on hold"}
                            </button>

                            <button
                                onClick={handleTogglePaidStatus}
                                disabled={isUpdatingStatus}
                                className={`${actionBtn} ${
                                    payroll.status === 'paid'
                                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                        : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
                                }`}
                            >
                                <Icon name={payroll.status === 'paid' ? "RotateCcw" : "CheckCircle2"} size={14} />
                                {payroll.status === 'paid' ? "Mark as draft" : "Mark as paid"}
                            </button>

                            <button
                                onClick={() => {
                                    if (payroll.status === 'hold') {
                                        toast.error('This salary is currently ON HOLD. Please release the hold before sending payslips.');
                                        return;
                                    }
                                    setIsReviewModalOpen(true);
                                }}
                                className={`${actionBtn} ${
                                    payroll.status === 'hold'
                                        ? 'bg-muted text-muted-foreground border-border opacity-60 cursor-not-allowed'
                                        : 'bg-card hover:bg-muted text-foreground border-border'
                                }`}
                            >
                                <Icon name="Mail" size={14} />
                                Review & send
                            </button>

                            <button
                                onClick={handleDownloadPdf}
                                disabled={isDownloadingPdf}
                                className={`${actionBtn} bg-card hover:bg-muted text-foreground border-border`}
                            >
                                <Icon name={isDownloadingPdf ? "Loader2" : "Download"} size={14} className={isDownloadingPdf ? "animate-spin" : ""} />
                                {isDownloadingPdf ? "Downloading..." : "PDF"}
                            </button>

                            <button
                                onClick={handlePrintPdf}
                                disabled={isPrintingPdf}
                                className={`${actionBtn} bg-card hover:bg-muted text-foreground border-border`}
                            >
                                <Icon name="Printer" size={14} />
                                Print
                            </button>

                            <button
                                onClick={handleRecalculate}
                                disabled={isRecalculating}
                                className={`${actionBtn} bg-card hover:bg-muted text-foreground border-border`}
                                title="Recalculate from live attendance, late arrivals, half-days, and holidays"
                            >
                                <Icon name="RefreshCw" size={14} className={isRecalculating ? "animate-spin" : ""} />
                                {isRecalculating ? "Recalculating..." : "Recalculate"}
                            </button>

                            <span className="hidden sm:block flex-1" />

                            <button
                                onClick={() => setIsEditModalOpen(true)}
                                className={`${actionBtn} bg-card hover:bg-muted text-foreground border-border`}
                            >
                                <Icon name="Pencil" size={14} />
                                Edit
                            </button>

                            <button
                                onClick={handleDeletePayroll}
                                disabled={isDeleting}
                                className={`${actionBtn} bg-card hover:bg-rose-50 text-rose-600 border-border hover:border-rose-200`}
                                title="Delete this payroll record"
                            >
                                <Icon name="Trash2" size={14} />
                                Delete
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                        <section className="bg-card rounded-lg border border-border p-3.5">
                            <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-3">Earnings</h3>
                            <div className="space-y-2.5">
                                <StatRow label="Basic salary" value={formatCurrency(payroll.basicSalary)} />
                                <StatRow label="Allowances" value={`+${formatCurrency(payroll.allowances)}`} valueClass="text-emerald-600" />
                                <StatRow label="Overtime pay" value={`+${formatCurrency(payroll.overtime)}`} valueClass="text-emerald-600" />
                            </div>
                        </section>

                        <section className="bg-card rounded-lg border border-border p-3.5">
                            <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-3">Deductions</h3>
                            <div className="space-y-2.5">
                                <StatRow
                                    label="Unpaid leave"
                                    hint={`${normalUnpaidDays} day${normalUnpaidDays === 1 ? '' : 's'} × ${formatCurrency(perDayRate)}/day`}
                                    value={`-${formatCurrency(normalLeaveDeduction)}`}
                                    valueClass="text-rose-600"
                                />
                                {rejectedDays > 0 && (
                                    <StatRow
                                        label="Rejected leave penalty"
                                        hint={`${rejectedDays} unapproved day${rejectedDays === 1 ? '' : 's'} × ${formatCurrency(perDayRate)}/day`}
                                        value={`-${formatCurrency(rejectedAmount)}`}
                                        valueClass="text-rose-600"
                                    />
                                )}
                                <StatRow
                                    label="Half-day and late"
                                    hint={`${totalPenalizedHalfDays} × ${formatCurrency(halfDayRate)}`}
                                    value={`-${formatCurrency(totalHalfDeduction)}`}
                                    valueClass="text-rose-600"
                                />
                                <div className="border-t border-border pt-2.5">
                                    <StatRow
                                        label="Total deductions"
                                        value={formatCurrency(payroll.deductions)}
                                        valueClass="text-rose-600"
                                    />
                                    <p className="text-[10px] text-muted-foreground text-right mt-1 tabular-nums">
                                        {formatCurrency(normalLeaveDeduction)}
                                        {rejectedDays > 0 ? ` + ${formatCurrency(rejectedAmount)}` : ''}
                                        {` + ${formatCurrency(totalHalfDeduction)} = ${formatCurrency(payroll.deductions)}`}
                                    </p>
                                </div>
                            </div>
                        </section>

                        <section className="bg-card rounded-lg border border-border p-3.5">
                            <h3 className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mb-3">This cycle</h3>
                            <div className="space-y-2.5">
                                <StatRow label="Working days" value={`${payroll.totalWorkingDays || 22} days`} />
                                <StatRow label="Worked days" value={`${payroll.workDays || 0} days`} />
                                <StatRow label="Paid holidays" value={`${payroll.holidaysCount || 0} days`} valueClass="text-indigo-600" />
                                <StatRow
                                    label="Half days"
                                    value={`${Math.max(payroll.halfDaysCount || 0, regularHalfDaysCount, halfDaysList.filter(d => d.isScheduledHalfDay || d.isLoggedHalfDay).length)} days`}
                                    valueClass="text-amber-700"
                                    extra={halfDaysList.some(d => d.isScheduledHalfDay || d.isLoggedHalfDay) ? (
                                        <button
                                            type="button"
                                            onClick={() => document.getElementById('half-days-section')?.scrollIntoView({ behavior: 'smooth' })}
                                            className="text-[10px] font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded"
                                        >
                                            Dates
                                        </button>
                                    ) : null}
                                />
                                <StatRow
                                    label="Late arrivals"
                                    hint={payroll.lateCount > 0 ? `${payroll.lateDeductionCount || 0} deducted, ${(payroll.lateCount || 0) - (payroll.lateDeductionCount || 0)} waived` : null}
                                    value={`${payroll.lateCount || 0} days`}
                                    valueClass="text-amber-700"
                                    extra={payroll.lateCount > 0 ? (
                                        <button
                                            type="button"
                                            onClick={() => document.getElementById('half-days-section')?.scrollIntoView({ behavior: 'smooth' })}
                                            className="text-[10px] font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-1.5 py-0.5 rounded"
                                        >
                                            Dates
                                        </button>
                                    ) : null}
                                />
                                <StatRow label="Paid leave used" value={`${payroll.paidLeaves || 0} ${Number(payroll.paidLeaves) === 1 ? 'day' : 'days'}`} valueClass="text-emerald-600" />
                                <StatRow label="Unpaid leave" value={`${payroll.unpaidLeaves || 0} ${Number(payroll.unpaidLeaves) === 1 ? 'day' : 'days'}`} valueClass="text-rose-600" />
                                <div className="border-t border-border pt-2.5">
                                    <StatRow
                                        label="Daily rate"
                                        hint={`${formatCurrency(payroll.basicSalary)} ÷ ${payroll.totalWorkingDays} days`}
                                        value={`${formatCurrency(perDayRate)}/day`}
                                    />
                                </div>
                            </div>
                        </section>
                    </div>

                    {payroll.employeeId && (
                        <section className="bg-card rounded-lg border border-border p-3 w-full max-w-[460px]">
                            <h3 className="text-xs font-semibold text-foreground mb-2 flex items-center gap-1.5">
                                <Icon name="Calendar" size={14} className="text-primary" /> Attendance
                            </h3>
                            <AttendanceCalendar
                                employeeId={payroll.employeeId}
                                initialYear={Number(payroll.year)}
                                initialMonth={Number(payroll.month) - 1}
                                compact
                            />
                        </section>
                    )}

                    <div className="space-y-3">
                    {/* Detailed Half-Days & Late Penalties Breakdown */}
                    <div id="half-days-section" className="bg-card rounded-lg border border-border overflow-hidden scroll-mt-20">
                        <div className="px-3 py-2 border-b border-border">
                            <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                <Icon name="Clock" size={14} className="text-amber-600" /> Half days and late arrivals · {monthLabel} {payroll.year}
                                <span className="text-[10px] font-medium text-muted-foreground">{halfDaysList.length}</span>
                            </h3>
                        </div>

                        {loadingTimeline ? (
                            <div className="text-center py-6 text-muted-foreground/60 text-xs">
                                Loading attendance exceptions...
                            </div>
                        ) : halfDaysList.length === 0 ? (
                            <div className="text-center py-6 text-muted-foreground/60 text-xs">
                                <Icon name="CheckCircle" size={24} className="mx-auto mb-2 text-emerald-500/50" />
                                No half-day shifts or late check-in penalties registered for this calendar month.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="text-[10px] text-muted-foreground uppercase tracking-wide font-medium border-b border-border bg-muted/30">
                                            <th className="py-1.5 px-2.5 font-medium">Date</th>
                                            <th className="py-1.5 px-2.5 font-medium">Policy</th>
                                            <th className="py-1.5 px-2.5 font-medium">Punches</th>
                                            <th className="py-1.5 px-2.5 font-medium">Hours</th>
                                            <th className="py-1.5 px-2.5 font-medium">Impact</th>
                                            <th className="py-1.5 px-2.5 font-medium text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/20">
                                        {halfDaysList.map((day) => {
                                            const isLate = day.isLateArrival;
                                            const isMissingOut = day.category === 'Missing Check-Out';
                                            const canWaive = isLate || isMissingOut;
                                            const isWaived = day.lateDeductionWaived;
                                            const key = day.attendanceId || day.date;
                                            const isWaiving = Boolean(waivingMap[key]);

                                            return (
                                                <tr key={key} className="hover:bg-muted/30">
                                                    <td className="py-2 px-2.5 font-medium text-foreground whitespace-nowrap">
                                                        <div className="flex items-center gap-2">
                                                            <div className={`w-2 h-2 rounded-full ${
                                                                day.deductionType === 'deducted' ? 'bg-rose-500' :
                                                                day.deductionType === 'waived' ? 'bg-emerald-500' : 'bg-amber-500'
                                                            }`} />
                                                            <span>
                                                                {new Date(`${day.date}T00:00:00`).toLocaleDateString('en-GB', {
                                                                    weekday: 'short',
                                                                    day: '2-digit',
                                                                    month: 'short',
                                                                    year: 'numeric'
                                                                })}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5">
                                                        <div className="space-y-0.5">
                                                            <span className={`inline-block px-2 py-0.5 text-[9.5px] font-bold rounded-md uppercase border ${
                                                                day.deductionType === 'scheduled' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                                                                day.deductionType === 'deducted' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                                                                day.deductionType === 'waived' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                                'bg-muted text-muted-foreground border-border'
                                                            }`}>
                                                                {day.category}
                                                            </span>
                                                            <p className="text-[11px] text-muted-foreground font-medium">
                                                                {day.reasonLabel}
                                                            </p>
                                                        </div>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-muted-foreground whitespace-nowrap">
                                                        {day.checkInTime ? (
                                                            <span className="font-semibold text-foreground">
                                                                {formatTime(day.checkInTime)}
                                                                {day.checkOutTime ? (
                                                                    ` → ${formatTime(day.checkOutTime)}`
                                                                ) : day.isMissingCheckout ? (
                                                                    <span className="text-rose-500 font-bold text-[11px] ml-1">→ Missing Check-Out</span>
                                                                ) : ''}
                                                            </span>
                                                        ) : (
                                                            <span className="text-muted-foreground/60 italic">Official Schedule</span>
                                                        )}
                                                    </td>
                                                    <td className="py-2 px-2.5 font-medium text-foreground whitespace-nowrap">
                                                        {day.workHours != null ? `${day.workHours} hrs` : day.isScheduledHalfDay ? 'Half-Day Shift' : '---'}
                                                    </td>
                                                    <td className="py-2 px-2.5 whitespace-nowrap">
                                                        <span className={`font-bold ${
                                                            day.deductionType === 'deducted' ? 'text-rose-600' :
                                                            day.deductionType === 'waived' ? 'text-emerald-600' :
                                                            'text-indigo-600'
                                                        }`}>
                                                            {day.deductionText}
                                                        </span>
                                                    </td>
                                                    <td className="py-2 px-2.5 text-right whitespace-nowrap">
                                                        {canWaive ? (
                                                            <button
                                                                type="button"
                                                                disabled={isWaiving}
                                                                onClick={() => handleToggleWaiveLate(day, !isWaived)}
                                                                className={`px-2.5 py-1 text-[10px] font-bold rounded-lg border transition-all inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                                                    isWaived
                                                                        ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                                                }`}
                                                            >
                                                                {isWaiving ? (
                                                                    <span className="animate-spin text-xs">⟳</span>
                                                                ) : (
                                                                    <Icon name={isWaived ? 'RotateCcw' : 'Check'} size={11} />
                                                                )}
                                                                <span>{isWaived ? 'Restore Deduction' : 'Waive Deduction'}</span>
                                                            </button>
                                                        ) : (
                                                            <span className="text-[10px] font-medium text-muted-foreground/60">
                                                                Official Policy
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    <div className="bg-card rounded-lg border border-border overflow-hidden">
                        <h3 className="text-xs font-semibold text-foreground px-3 py-2 border-b border-border flex items-center gap-1.5">
                            <Icon name="Palmtree" size={14} className="text-primary" /> Leave in {monthLabel} {payroll.year}
                            <span className="text-[10px] font-medium text-muted-foreground">{leaves.length}</span>
                        </h3>

                        {leaves.length === 0 ? (
                            <div className="text-center py-6 text-muted-foreground/60 text-xs">
                                <Icon name="Info" size={18} className="mx-auto mb-1.5 text-slate-200" />
                                No leave applications registered for this calendar month.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="text-[10px] text-muted-foreground uppercase tracking-wide font-medium border-b border-border bg-muted/30">
                                            <th className="py-1.5 px-2.5 font-medium">Type</th>
                                            <th className="py-1.5 px-2.5 font-medium">From</th>
                                            <th className="py-1.5 px-2.5 font-medium">To</th>
                                            <th className="py-1.5 px-2.5 font-medium">Days</th>
                                            <th className="py-1.5 px-2.5 font-medium">Reason</th>
                                            <th className="py-1.5 px-2.5 font-medium text-right">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/40">
                                        {leaves.map((lv) => {
                                            const days = inclusiveDays(lv.startDate, lv.endDate);
                                            return (
                                            <tr key={lv.id} className="hover:bg-muted/30">
                                                <td className="py-2 px-2.5 capitalize font-medium text-foreground whitespace-nowrap">{lv.type}</td>
                                                <td className="py-2 px-2.5 text-muted-foreground whitespace-nowrap">{fmtDate(lv.startDate)}</td>
                                                <td className="py-2 px-2.5 text-muted-foreground whitespace-nowrap">{fmtDate(lv.endDate)}</td>
                                                <td className="py-2 px-2.5 font-medium text-foreground whitespace-nowrap">{days} {days === 1 ? 'day' : 'days'}</td>
                                                <td className="py-2 px-2.5 text-muted-foreground max-w-[220px]" title={lv.reason}>
                                                    <span className="line-clamp-2">{lv.reason || '—'}</span>
                                                </td>
                                                <td className="py-2 px-2.5 text-right">
                                                    <div className="flex flex-col items-end gap-0.5">
                                                        <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full uppercase border ${
                                                            lv.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                                                            lv.status === 'REJECTED' ? 'bg-rose-50 text-rose-600 border-rose-100' : 'bg-amber-50 text-amber-600 border-amber-100'
                                                        }`}>
                                                            {lv.status || 'pending'}
                                                        </span>
                                                        {lv.status === 'REJECTED' && (
                                                            <span className="text-[9.5px] text-rose-600 font-semibold italic">
                                                                {lv.adminComment ? `"${lv.adminComment}"` : 'Deduct 2 days salary'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                    </div>


                    {/* Manager Notes / Remarks */}
                    {payroll.notes && (
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 space-y-1.5">
                            <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wide flex items-center gap-1.5">
                                <Icon name="FileText" size={14} /> Manager Remarks
                            </h4>
                            <p className="text-sm text-amber-900/80 font-medium whitespace-pre-wrap">{payroll.notes}</p>
                        </div>
                    )}
                </div>
            </main>

            {/* Review & Send Email Modal */}
            {isReviewModalOpen && (
                <PayrollReviewModal
                    isOpen={isReviewModalOpen}
                    onClose={() => setIsReviewModalOpen(false)}
                    payroll={payroll}
                    mode="send"
                    onSend={async (payrollId, payslipHtml, emailBodyHtml) => {
                        await api.post(`/finance/payroll/${payrollId}/send`, {
                            payslipHtml,
                            emailBodyHtml
                        }, { timeout: LONG_TIMEOUT });
                        toast.success('Payslip email dispatched successfully!');
                        setPayroll(prev => ({ ...prev, status: 'sent' }));
                        setCyclePayrolls(prev => prev.map(p => p.id === payroll.id ? { ...p, status: 'sent' } : p));
                        setIsReviewModalOpen(false);
                    }}
                />
            )}

            {/* Edit Payroll Modal */}
            {isEditModalOpen  && <ModalBehavior onClose={() => setIsEditModalOpen(false)} />}
            {isEditModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                    <div className="bg-card border border-border rounded-2xl shadow-xl w-full max-w-lg p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between border-b border-border/50 pb-3">
                            <div>
                                <h3 className="text-base font-bold text-foreground">Edit Payroll Details</h3>
                                <p className="text-xs text-muted-foreground">{fullName} · {payroll.month}/{payroll.year} Cycle</p>
                            </div>
                            <button
                                onClick={() => setIsEditModalOpen(false)}
                                className="p-1 hover:bg-muted/70 rounded-lg text-muted-foreground hover:text-foreground"
                            >
                                <Icon name="X" size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveEdit} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Basic Salary (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={editFormData.basicSalary}
                                        onChange={(e) => setEditFormData({ ...editFormData, basicSalary: e.target.value })}
                                        className="w-full text-xs font-semibold bg-background border border-border rounded-xl px-3 py-2 focus:ring-2 focus:ring-primary/20"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Allowances (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={editFormData.allowances}
                                        onChange={(e) => setEditFormData({ ...editFormData, allowances: e.target.value })}
                                        className="w-full text-xs font-semibold bg-background border border-border rounded-xl px-3 py-2 focus:ring-2 focus:ring-primary/20"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Deductions (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={editFormData.deductions}
                                        onChange={(e) => setEditFormData({ ...editFormData, deductions: e.target.value })}
                                        className="w-full text-xs font-semibold bg-background border border-border rounded-xl px-3 py-2 focus:ring-2 focus:ring-primary/20"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Overtime Pay (₹)</label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={editFormData.overtime}
                                        onChange={(e) => setEditFormData({ ...editFormData, overtime: e.target.value })}
                                        className="w-full text-xs font-semibold bg-background border border-border rounded-xl px-3 py-2 focus:ring-2 focus:ring-primary/20"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Payroll Status</label>
                                    <select
                                        value={editFormData.status}
                                        onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                                        className="w-full text-xs font-semibold bg-background border border-border rounded-xl px-3 py-2 focus:ring-2 focus:ring-primary/20"
                                    >
                                        <option value="draft">Draft</option>
                                        <option value="sent">Sent</option>
                                        <option value="paid">Paid</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-muted-foreground block mb-1">Calculated Net Salary</label>
                                    <div className="text-xs font-bold text-foreground bg-muted/50 border border-border/50 rounded-xl px-3 py-2">
                                        {formatCurrency(
                                            Math.max(
                                                0,
                                                (parseFloat(editFormData.basicSalary) || 0) +
                                                (parseFloat(editFormData.allowances) || 0) +
                                                (parseFloat(editFormData.overtime) || 0) -
                                                (parseFloat(editFormData.deductions) || 0)
                                            )
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-muted-foreground block mb-1">Manager Remarks / Notes</label>
                                <textarea
                                    value={editFormData.notes}
                                    onChange={(e) => setEditFormData({ ...editFormData, notes: e.target.value })}
                                    rows={2}
                                    className="w-full text-xs bg-background border border-border rounded-xl px-3 py-2 focus:ring-2 focus:ring-primary/20"
                                    placeholder="Add any manual deduction reasons or remarks..."
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2 border-t border-border/50">
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted/60 rounded-xl"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl hover:bg-primary/90 shadow-xs"
                                >
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Salary Hold / Release Modal */}
            <SalaryHoldModal
                isOpen={isHoldModalOpen}
                onClose={() => setIsHoldModalOpen(false)}
                payroll={payroll}
                onUpdated={(updated) => {
                    setPayroll(prev => ({ ...prev, status: updated.status, notes: updated.notes }));
                    setCyclePayrolls(prev => prev.map(p => p.id === updated.id ? { ...p, status: updated.status } : p));
                }}
            />
        </div>
    );
};

export default PayrollDetailsPage;
