import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Header from '../../../components/ui/Header';
import Sidebar from '../../../components/ui/Sidebar';
import Icon from '../../../components/AppIcon';
import financeService from '../../../services/finance.service';
import AttendanceCalendar from '../../attendance/components/AttendanceCalendar';
import { DetailSkeleton } from '../../../components/ui/Skeleton';
import { toast } from 'react-hot-toast';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const PayrollAttendancePage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
    const [loading, setLoading] = useState(true);
    const [payroll, setPayroll] = useState(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            setLoading(true);
            try {
                const data = await financeService.getPayrollById(id);
                if (!cancelled) setPayroll(data || null);
            } catch (err) {
                console.error('Failed to open payroll attendance:', err);
                if (!cancelled) {
                    setPayroll(null);
                    toast.error('Could not open this attendance calendar.');
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [id]);

    const person = payroll?.employee?.user || {};
    const name = `${person.firstName || ''} ${person.lastName || ''}`.trim() || 'Employee';
    const monthLabel = payroll?.month ? MONTHS[Number(payroll.month) - 1] : '';

    return (
        <div className="min-h-screen bg-background">
            <Header onToggleSidebar={() => setIsMobileSidebarOpen((v) => !v)} />
            <Sidebar
                isCollapsed={sidebarCollapsed}
                onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
                isMobileOpen={isMobileSidebarOpen}
                onMobileClose={() => setIsMobileSidebarOpen(false)}
            />
            <main className={`transition-all duration-300 ${sidebarCollapsed ? 'lg:ml-16' : 'lg:ml-60'} pt-14 pb-6`}>
                <div className="max-w-[400px] mx-auto p-3 sm:p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                        <button
                            type="button"
                            onClick={() => navigate(`/payroll/${id}`)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <Icon name="ArrowLeft" size={14} />
                            Payslip
                        </button>
                        {payroll && (
                            <p className="text-xs text-muted-foreground truncate">
                                {name} · {monthLabel} {payroll.year}
                            </p>
                        )}
                    </div>

                    <div className="bg-card rounded-lg border border-border p-3 sm:p-4">
                        {loading ? (
                            <DetailSkeleton />
                        ) : payroll?.employeeId ? (
                            <AttendanceCalendar
                                employeeId={payroll.employeeId}
                                initialYear={Number(payroll.year)}
                                initialMonth={Number(payroll.month) - 1}
                                compact
                            />
                        ) : (
                            <p className="text-sm text-muted-foreground py-8 text-center">No attendance for this payroll.</p>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
};

export default PayrollAttendancePage;
