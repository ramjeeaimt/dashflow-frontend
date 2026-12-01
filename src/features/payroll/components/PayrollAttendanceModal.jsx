import React, { useEffect } from 'react';
import Icon from '../../../components/AppIcon';
import AttendanceCalendar from '../../attendance/components/AttendanceCalendar';

const PayrollAttendanceModal = ({ open, onClose, employeeId, year, month, label }) => {
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (event) => {
            if (event.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open || !employeeId) return null;

    return (
        <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 animate-in fade-in duration-200"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-label="Attendance calendar"
                className="w-full max-w-[400px] bg-card border border-border rounded-xl shadow-lg p-3 animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-300"
                onClick={(event) => event.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-2 mb-2">
                    <p className="text-xs font-semibold text-foreground truncate">{label || 'Attendance'}</p>
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-7 w-7 inline-flex items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label="Close"
                    >
                        <Icon name="X" size={14} />
                    </button>
                </div>
                <AttendanceCalendar
                    employeeId={employeeId}
                    initialYear={year}
                    initialMonth={month}
                    compact
                />
            </div>
        </div>
    );
};

export default PayrollAttendanceModal;
