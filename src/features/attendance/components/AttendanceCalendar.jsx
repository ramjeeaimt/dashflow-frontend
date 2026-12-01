import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import Icon from '../../../components/AppIcon';
import { Bone } from '../../../components/ui/Skeleton';
import { attendanceService } from '../../../services/attendance.service';
import useAuthStore from '../../../store/useAuthStore';
import { toast } from 'react-hot-toast';
import AttendanceDayEditModal from './AttendanceDayEditModal';

/**
 * Month-grid attendance view with rich hover inspection, check-in/out times,
 * leave reasons, holiday detection, Saturday policy badges, and admin late-deduction waiving.
 */

const DAY_STYLE = {
    present: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100/80 hover:border-emerald-400',
    late: 'bg-amber-50 text-amber-700 border-amber-200/80 hover:bg-amber-100/80 hover:border-amber-400',
    early_checkin: 'bg-blue-50 text-blue-700 border-blue-200/80 hover:bg-blue-100/80 hover:border-blue-400',
    early_departure: 'bg-amber-50 text-amber-700 border-amber-200/80 hover:bg-amber-100/80 hover:border-amber-400',
    'half-day': 'bg-orange-50 text-orange-700 border-orange-200/80 hover:bg-orange-100/80 hover:border-orange-400',
    wfh: 'bg-indigo-50 text-indigo-700 border-indigo-200/80 hover:bg-indigo-100/80 hover:border-indigo-400',
    leave: 'bg-rose-50 text-rose-700 border-rose-200/80 hover:bg-rose-100/80 hover:border-rose-400',
    absent: 'bg-rose-50/60 text-rose-600 border-rose-200/60 hover:bg-rose-100/80 hover:border-rose-400',
    holiday: 'bg-purple-50 text-purple-700 border-purple-200/80 hover:bg-purple-100/80 hover:border-purple-400',
    holiday_half: 'bg-purple-50/80 text-purple-700 border-purple-200/80 hover:bg-purple-100/80 hover:border-purple-400',
    weekend: 'bg-slate-100/80 text-slate-500 border-slate-200/80 hover:bg-slate-200/70 hover:border-slate-300',
    upcoming: 'bg-card text-muted-foreground/40 border-border/60 hover:bg-muted/40 hover:border-border',
};

const LEGEND = [
    { type: 'present', label: 'Present' },
    { type: 'late', label: 'Late' },
    { type: 'half-day', label: 'Half Day' },
    { type: 'wfh', label: 'WFH' },
    { type: 'leave', label: 'Leave' },
    { type: 'holiday', label: 'Holiday' },
    { type: 'absent', label: 'Absent' },
    { type: 'weekend', label: 'Weekend' },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n) => String(n).padStart(2, '0');
const toISO = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;

const AttendanceCalendar = ({ employeeId, initialYear, initialMonth, compact = false }) => {
    const { user } = useAuthStore();
    const now = new Date();
    const startYear = Number.isFinite(Number(initialYear)) ? Number(initialYear) : now.getFullYear();
    const startMonth = Number.isFinite(Number(initialMonth)) ? Number(initialMonth) : now.getMonth();
    const [cursor, setCursor] = useState({ year: startYear, month: startMonth });

    useEffect(() => {
        if (Number.isFinite(Number(initialYear)) && Number.isFinite(Number(initialMonth))) {
            setCursor({ year: Number(initialYear), month: Number(initialMonth) });
        }
    }, [employeeId, initialYear, initialMonth]);
    const [days, setDays] = useState([]);
    const [loading, setLoading] = useState(true);
    const [hoveredCell, setHoveredCell] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);
    const [selectedCellForEdit, setSelectedCellForEdit] = useState(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const containerRef = useRef(null);
    const hoverTimeoutRef = useRef(null);

    const isAdminOrManager =
        user?.roles?.some((r) => ['Super Admin', 'Admin', 'HR Manager', 'Manager'].includes(r.name)) ||
        ['admin@difmo.com', 'info@difmo.com', 'hello@system.com'].includes(user?.email?.toLowerCase()) ||
        Boolean(user?.isSuperAdmin) ||
        Boolean(user?.role && ['admin', 'manager', 'owner', 'superadmin'].includes(user.role.toLowerCase()));

    const handleToggleWaiveLate = async (targetCell, waived) => {
        if (!targetCell) return;
        const targetAttendanceId = targetCell.info?.attendanceId;
        const targetDate = targetCell.iso;
        const adminDisplayName = user?.firstName
            ? `${user.firstName} ${user.lastName || ''}`.trim()
            : user?.email || 'Admin';

        try {
            setActionLoading(true);
            if (targetAttendanceId) {
                await attendanceService.toggleWaiveLate(targetAttendanceId, waived);
            } else {
                await attendanceService.waiveLateByDate(employeeId, targetDate, waived);
            }
            toast.success(waived ? 'Late deduction waived by admin' : 'Late deduction restored');

            // Optimistically update days list
            setDays((prevDays) =>
                prevDays.map((d) => {
                    if (d.date === targetDate) {
                        return {
                            ...d,
                            lateDeductionWaived: waived,
                            lateDeductionWaivedBy: waived ? adminDisplayName : null,
                        };
                    }
                    return d;
                })
            );

            // Optimistically update currently hovered popover
            setHoveredCell((prev) => {
                if (!prev || prev.iso !== targetDate) return prev;
                return {
                    ...prev,
                    info: {
                        ...prev.info,
                        lateDeductionWaived: waived,
                        lateDeductionWaivedBy: waived ? adminDisplayName : null,
                    },
                };
            });
        } catch (err) {
            console.error('Failed to toggle late deduction waiver:', err);
            toast.error('Failed to update late deduction status');
        } finally {
            setActionLoading(false);
        }
    };

    const handleCellMouseEnter = (e, cellData) => {
        if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
        const rect = e.currentTarget.getBoundingClientRect();
        const parentRect = containerRef.current?.getBoundingClientRect() || { left: 0, top: 0, width: 300 };

        // Calculate cell center relative to container
        const rawX = rect.left - parentRect.left + rect.width / 2;
        const popoverHalfWidth = 144; // w-72 is 288px
        const padding = 12;

        // Clamp X so popover card never bleeds past left or right edge of container
        const minX = popoverHalfWidth + padding;
        const maxX = Math.max(minX, (parentRect.width || 300) - popoverHalfWidth - padding);
        const clampedX = Math.min(Math.max(rawX, minX), maxX);

        // Check if there is enough room above the cell (needs ~220px)
        const cellTop = rect.top - parentRect.top;
        const placeBelow = cellTop < 220;

        setHoveredCell({
            ...cellData,
            x: clampedX,
            y: placeBelow ? (rect.bottom - parentRect.top + 8) : (cellTop - 8),
            placeBelow,
        });
    };

    const handleCellMouseLeave = () => {
        hoverTimeoutRef.current = setTimeout(() => {
            setHoveredCell(null);
        }, 280);
    };

    const handlePopoverMouseEnter = () => {
        if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };

    const handlePopoverMouseLeave = () => {
        hoverTimeoutRef.current = setTimeout(() => {
            setHoveredCell(null);
        }, 150);
    };

    const { year, month } = cursor;
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = firstDay.getDay();

    const fetchTimeline = useCallback(() => {
        if (!employeeId) return;
        setLoading(true);
        attendanceService
            .getTimeline(employeeId, {
                startDate: toISO(cursor.year, cursor.month, 1),
                endDate: toISO(cursor.year, cursor.month, new Date(cursor.year, cursor.month + 1, 0).getDate()),
            })
            .then((data) => {
                setDays(Array.isArray(data?.days) ? data.days : []);
            })
            .catch(() => { setDays([]); })
            .finally(() => { setLoading(false); });
    }, [employeeId, cursor.year, cursor.month]);

    useEffect(() => {
        fetchTimeline();
    }, [fetchTimeline]);

    const handleCellClick = (cellData) => {
        if (!isAdminOrManager) return;
        if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
        setHoveredCell(null);
        setSelectedCellForEdit(cellData);
        setIsEditModalOpen(true);
    };

    const handleDaySaved = (savedData) => {
        setDays((prevDays) => {
            const exists = prevDays.some((d) => d.date === savedData.iso);
            if (exists) {
                return prevDays.map((d) => {
                    if (d.date === savedData.iso) {
                        return {
                            ...d,
                            type: savedData.status,
                            checkInTime: savedData.checkInTime,
                            checkOutTime: savedData.checkOutTime,
                            isMissingCheckout: Boolean(savedData.checkInTime && !savedData.checkOutTime && !savedData.lateDeductionWaived),
                            lateDeductionWaived: Boolean(savedData.lateDeductionWaived),
                        };
                    }
                    return d;
                });
            } else {
                return [
                    ...prevDays,
                    {
                        date: savedData.iso,
                        type: savedData.status,
                        checkInTime: savedData.checkInTime,
                        checkOutTime: savedData.checkOutTime,
                        isMissingCheckout: Boolean(savedData.checkInTime && !savedData.checkOutTime && !savedData.lateDeductionWaived),
                        lateDeductionWaived: Boolean(savedData.lateDeductionWaived),
                    },
                ];
            }
        });
        fetchTimeline();
    };

    const byDate = useMemo(() => {
        const map = new Map();
        days.forEach((d) => map.set(d.date, d));
        return map;
    }, [days]);

    const goto = (delta) => {
        setCursor((c) => {
            const d = new Date(c.year, c.month + delta, 1);
            return { year: d.getFullYear(), month: d.getMonth() };
        });
    };

    const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
    const monthLabel = firstDay.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    const cells = [
        ...Array.from({ length: leadingBlanks }, () => null),
        ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];

    const formatReadableDate = (isoStr) => {
        if (!isoStr) return '';
        const d = new Date(`${isoStr}T00:00:00`);
        return d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
    };

    return (
        <div ref={containerRef} className="relative select-none">
            <div className={`flex flex-col justify-between ${compact ? 'gap-2 mb-2' : 'sm:flex-row sm:items-center gap-3 mb-4'}`}>
                <div className="flex items-center gap-1.5">
                    <button
                        onClick={() => goto(-1)}
                        className={`${compact ? 'p-1 rounded-md' : 'p-2 rounded-xl shadow-sm'} border border-border hover:bg-muted/80 text-muted-foreground transition-all`}
                        title="Previous Month"
                    >
                        <Icon name="ChevronLeft" size={compact ? 14 : 16} />
                    </button>
                    <span className={`${compact ? 'text-xs min-w-[108px]' : 'text-sm min-w-[140px]'} font-bold text-foreground text-center`}>{monthLabel}</span>
                    <button
                        onClick={() => goto(1)}
                        disabled={isCurrentMonth}
                        className={`${compact ? 'p-1 rounded-md' : 'p-2 rounded-xl shadow-sm'} border border-border hover:bg-muted/80 text-muted-foreground disabled:opacity-40 transition-all`}
                        title="Next Month"
                    >
                        <Icon name="ChevronRight" size={compact ? 14 : 16} />
                    </button>
                </div>
                <div className={`flex flex-wrap items-center ${compact ? 'gap-x-2 gap-y-1' : 'gap-2.5'}`}>
                    {LEGEND.map((l) => (
                        <span key={l.type} className={`flex items-center gap-1 font-semibold text-muted-foreground/80 ${compact ? 'text-[9px]' : 'text-[10px] gap-1.5'}`}>
                            <span className={`${compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} rounded-sm border ${DAY_STYLE[l.type]}`} /> {l.label}
                        </span>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className={`grid grid-cols-7 ${compact ? 'gap-1' : 'gap-2 p-4'}`}>
                    {Array.from({ length: 35 }).map((_, i) => (
                        <Bone key={i} className={compact ? 'h-10 rounded-md' : 'h-16 rounded-lg'} />
                    ))}
                </div>
            ) : (
                <>
                    {/* Weekday headers */}
                    <div className={`grid grid-cols-7 ${compact ? 'gap-1 mb-1' : 'gap-1.5 mb-1.5'}`}>
                        {WEEKDAYS.map((w) => (
                            <div key={w} className="text-center text-[10px] font-bold text-muted-foreground/70 uppercase tracking-wide py-1">
                                {w}
                            </div>
                        ))}
                    </div>

                    {/* Month grid */}
                    <div className={`grid grid-cols-7 relative ${compact ? 'gap-1' : 'gap-1.5'}`}>
                        {cells.map((day, idx) => {
                            if (day === null) return <div key={`b${idx}`} className={compact ? 'h-9' : 'h-11'} />;
                            const iso = toISO(year, month, day);
                            const info = byDate.get(iso);
                            const type = info?.type || 'upcoming';
                            const style = DAY_STYLE[type] || DAY_STYLE.upcoming;

                            const isHoliday = !!info?.holiday;
                            const isHalfDayPolicy = info?.saturdayInfo?.policy === 'half_day';

                            return (
                                <div
                                    key={iso}
                                    onClick={() => handleCellClick({ day, iso, info, type })}
                                    onMouseEnter={(e) => handleCellMouseEnter(e, { day, iso, info, type })}
                                    onMouseLeave={handleCellMouseLeave}
                                    title={isAdminOrManager ? "Click to edit attendance" : undefined}
                                    className={`group border flex flex-col items-center justify-center relative cursor-pointer transition-colors ${compact ? 'h-9 rounded-md' : 'h-11 rounded-md'} ${style} ${
                                        info?.isToday ? 'ring-2 ring-primary ring-offset-1 font-black' : ''
                                    }`}
                                >
                                    <span className={`${compact ? 'text-[11px]' : 'text-sm'} font-bold leading-none`}>{day}</span>

                                    {/* Sub-label: Check-in time or Holiday / Half-day indicator */}
                                    {info?.isMissingCheckout ? (
                                        <span className="text-[7.5px] font-bold mt-1 text-orange-700 tracking-tighter">
                                            No Out (Half)
                                        </span>
                                    ) : info?.checkInTime ? (
                                        <span className="text-[8px] font-semibold mt-1 opacity-90 tracking-tight">
                                            {String(info.checkInTime).slice(0, 5)}
                                        </span>
                                    ) : isHoliday ? (
                                        <span className="text-[7.5px] font-bold mt-1 text-purple-700 tracking-tighter truncate max-w-[90%] text-center">
                                            {info.holiday.name}
                                        </span>
                                    ) : isHalfDayPolicy ? (
                                        <span className="text-[7.5px] font-bold mt-1 text-orange-700 tracking-tighter">
                                            Half Day
                                        </span>
                                    ) : null}

                                    {/* Edit pencil indicator on hover for admins */}
                                    {isAdminOrManager && (
                                        <span className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity text-slate-500 hover:text-foreground">
                                            <Icon name="Edit3" size={8} />
                                        </span>
                                    )}

                                    {/* Icons badges */}
                                    {info?.isMissingCheckout && (
                                        <span className="absolute top-1 left-1 text-orange-600 flex items-center justify-center font-bold text-[8px] bg-orange-100 rounded-full w-3.5 h-3.5 border border-orange-300" title="Missing Check-out: Penalized as Half Day">
                                            ½
                                        </span>
                                    )}
                                    {info?.isWfh && (
                                        <span className="absolute top-1 right-1 text-indigo-600" title="Work From Home">
                                            <Icon name="Home" size={9} />
                                        </span>
                                    )}
                                    {isHoliday && (
                                        <span className="absolute top-1 left-1 text-purple-600" title={`Holiday: ${info.holiday.name}`}>
                                            <Icon name="Sparkles" size={9} />
                                        </span>
                                    )}
                                    {type === 'late' && info?.lateDeductionWaived && (
                                        <span className="absolute top-1 left-1 text-emerald-600" title="Late Deduction Waived by Admin">
                                            <Icon name="CheckCircle" size={9} />
                                        </span>
                                    )}
                                    {info?.rejectedLeave && (
                                        <span className="absolute top-1 left-1 text-rose-600 flex items-center justify-center font-bold text-[8px] bg-rose-100 rounded-full w-3.5 h-3.5 border border-rose-300" title={`Leave Rejected: ${info.rejectedLeave.adminComment || 'Deduct two days of salary'}`}>
                                            ✕
                                        </span>
                                    )}
                                </div>

                            );
                        })}
                    </div>

                    {/* Rich Floating Popover Card on Hover */}
                    {hoveredCell && (
                        <div
                            onMouseEnter={handlePopoverMouseEnter}
                            onMouseLeave={handlePopoverMouseLeave}
                            className={`absolute z-50 pointer-events-auto transition-all duration-150 transform -translate-x-1/2 ${
                                hoveredCell.placeBelow ? 'translate-y-0 mt-1' : '-translate-y-full mb-2'
                            } w-72`}
                            style={{
                                left: `${hoveredCell.x}px`,
                                top: `${hoveredCell.y}px`,
                            }}
                        >
                            <div className="bg-slate-900/95 text-white p-3.5 rounded-2xl shadow-xl backdrop-blur-md border border-slate-700/80 text-xs space-y-2 animate-in fade-in zoom-in-95 duration-150">
                                {/* Top Header: Date & Status Badge */}
                                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                                    <span className="font-bold text-slate-100 text-[11px]">
                                        {formatReadableDate(hoveredCell.iso)}
                                    </span>
                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                        hoveredCell.type === 'present' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                                        hoveredCell.type === 'late' ? (
                                            hoveredCell.info?.lateDeductionWaived
                                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                        ) :
                                        hoveredCell.type === 'half-day' ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30' :
                                        hoveredCell.type === 'wfh' ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' :
                                        hoveredCell.type === 'holiday' || hoveredCell.type === 'holiday_half' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' :
                                        hoveredCell.type === 'leave' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                                        hoveredCell.type === 'weekend' ? 'bg-slate-700/40 text-slate-400 border border-slate-600' :
                                        hoveredCell.type === 'upcoming' ? 'bg-slate-800 text-slate-400' :
                                        'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                    }`}>
                                        {hoveredCell.type === 'late' ? (
                                            hoveredCell.info?.lateDeductionWaived ? 'Late (Waived)' : 'Late (Half-Day)'
                                        ) : (
                                            hoveredCell.info?.policyLabel || hoveredCell.type.replace('_', ' ')
                                        )}
                                    </span>
                                </div>

                                {/* Punch Information */}
                                {(hoveredCell.info?.checkInTime || hoveredCell.info?.checkOutTime) ? (
                                    <div className="space-y-1.5 pt-0.5">
                                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                                            <div className="bg-slate-800/80 p-1.5 rounded-lg border border-slate-700/50">
                                                <span className="text-slate-400 block text-[9px]">Check In</span>
                                                <span className="text-emerald-400 font-bold">
                                                    {hoveredCell.info.checkInTime || '---'}
                                                </span>
                                            </div>
                                            <div className="bg-slate-800/80 p-1.5 rounded-lg border border-slate-700/50">
                                                <span className="text-slate-400 block text-[9px]">Check Out</span>
                                                <span className={`font-bold ${hoveredCell.info?.isMissingCheckout ? 'text-rose-400' : 'text-blue-400'}`}>
                                                    {hoveredCell.info?.isMissingCheckout
                                                        ? 'Missing Check-out'
                                                        : (hoveredCell.info?.checkOutTime || 'Not Out Yet')}
                                                </span>
                                            </div>
                                        </div>
                                        {hoveredCell.info?.workHours != null && (
                                            <div className="flex justify-between text-[10px] text-slate-300 pt-1 border-t border-slate-800/60">
                                                <span>Work Duration:</span>
                                                <span className="font-semibold text-slate-100">{hoveredCell.info.workHours} hrs</span>
                                            </div>
                                        )}
                                        {hoveredCell.info?.overtime > 0 && (
                                            <div className="flex justify-between text-[10px] text-emerald-400 font-semibold">
                                                <span>Overtime:</span>
                                                <span>+{hoveredCell.info.overtime} hrs</span>
                                            </div>
                                        )}
                                    </div>
                                ) : null}

                                {/* Missing Check-Out Penalty Alert Card */}
                                {hoveredCell.info?.isMissingCheckout && (
                                    <div className="p-2.5 rounded-xl border border-orange-700/60 bg-orange-950/50 text-[10px] space-y-1.5">
                                        <div className="flex items-center justify-between text-orange-300 font-bold">
                                            <span className="flex items-center gap-1.5">
                                                <Icon name="AlertTriangle" size={13} className="text-orange-400" />
                                                Missing Check-Out Penalty
                                            </span>
                                            <span className="text-[8.5px] px-1.5 py-0.5 bg-orange-500/20 text-orange-300 border border-orange-500/30 rounded font-bold uppercase tracking-wider">
                                                Half-Day Pay
                                            </span>
                                        </div>
                                        <p className="text-[9.5px] text-slate-300 leading-relaxed">
                                            Employee checked in at <strong className="text-white">{String(hoveredCell.info?.checkInTime || '').slice(0, 5)}</strong> but did not check out. Penalized as a <strong className="text-orange-300">Half Day</strong> (50% daily pay deducted).
                                        </p>
                                    </div>
                                )}

                                {/* Late Arrival Deduction Status & Admin Waiver Action */}
                                {(hoveredCell.type === 'late' || hoveredCell.info?.isLate) && (
                                    <div className={`p-2.5 rounded-xl border text-[10px] space-y-1.5 ${
                                        hoveredCell.info?.lateDeductionWaived
                                            ? 'bg-emerald-950/40 border-emerald-700/50 text-emerald-200'
                                            : 'bg-amber-950/40 border-amber-700/50 text-amber-200'
                                    }`}>
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold flex items-center gap-1">
                                                <Icon
                                                    name={hoveredCell.info?.lateDeductionWaived ? 'CheckCircle' : 'AlertCircle'}
                                                    size={12}
                                                    className={hoveredCell.info?.lateDeductionWaived ? 'text-emerald-400' : 'text-amber-400'}
                                                />
                                                {hoveredCell.info?.lateDeductionWaived ? 'Late (Deduction Waived)' : 'Late: Half-Day Deducted'}
                                            </span>
                                            <span className={`px-1.5 py-0.2 rounded text-[8.5px] font-bold uppercase tracking-wider ${
                                                hoveredCell.info?.lateDeductionWaived ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                                            }`}>
                                                {hoveredCell.info?.lateDeductionWaived ? 'Waived' : 'Deducted'}
                                            </span>
                                        </div>

                                        <p className="text-[9px] text-slate-300 leading-relaxed">
                                            {hoveredCell.info?.lateDeductionWaived
                                                ? `Salary deduction cancelled by ${hoveredCell.info?.lateDeductionWaivedBy || 'Admin'}. Full day will be credited.`
                                                : 'Arrived after grace period. 50% half-day pay will be deducted in payroll unless waived.'}
                                        </p>

                                        {isAdminOrManager && (
                                            <div className="pt-1 border-t border-slate-700/60 flex items-center justify-end">
                                                {hoveredCell.info?.lateDeductionWaived ? (
                                                    <button
                                                        type="button"
                                                        disabled={actionLoading}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleToggleWaiveLate(hoveredCell, false);
                                                        }}
                                                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-lg text-[9.5px] font-semibold transition-all border border-slate-600 flex items-center gap-1 shadow-sm disabled:opacity-50"
                                                    >
                                                        <Icon name="RotateCcw" size={10} />
                                                        <span>Re-apply Deduction</span>
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        disabled={actionLoading}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleToggleWaiveLate(hoveredCell, true);
                                                        }}
                                                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[9.5px] font-bold transition-all shadow-sm flex items-center gap-1 disabled:opacity-50"
                                                    >
                                                        <Icon name="Check" size={10} />
                                                        <span>Cancel Late Deduction</span>
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Leave details if on leave */}
                                {hoveredCell.info?.leave && (
                                    <div className="bg-rose-950/40 border border-rose-800/40 rounded-xl p-2 text-[10px] space-y-1">
                                        <div className="flex justify-between items-center text-rose-300 font-bold capitalize">
                                            <span>{hoveredCell.info.leave.type} Leave</span>
                                            <span className="text-[9px] px-1.5 py-0.2 bg-rose-500/20 rounded">Approved</span>
                                        </div>
                                        <p className="text-slate-300 italic line-clamp-2">
                                            "{hoveredCell.info.leave.reason || 'No reason provided'}"
                                        </p>
                                        {hoveredCell.info.leave.adminComment && (
                                            <p className="text-[9px] text-slate-400 border-t border-rose-900/40 pt-1">
                                                Note: {hoveredCell.info.leave.adminComment}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* Rejected Leave details if leave was rejected */}
                                {hoveredCell.info?.rejectedLeave && (
                                    <div className="bg-rose-950/60 border border-rose-700/60 rounded-xl p-2.5 text-[10px] space-y-1.5 shadow-sm">
                                        <div className="flex justify-between items-center text-rose-300 font-bold capitalize">
                                            <span>{hoveredCell.info.rejectedLeave.type} Leave Request</span>
                                            <span className="text-[8.5px] px-1.5 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded font-bold uppercase">
                                                REJECTED
                                            </span>
                                        </div>
                                        <p className="text-slate-300 italic text-[9.5px] line-clamp-2">
                                            "{hoveredCell.info.rejectedLeave.reason || 'No reason provided'}"
                                        </p>
                                        <div className="pt-1 border-t border-rose-900/50 space-y-1">
                                            <div className="flex items-center justify-between text-slate-300 text-[9.5px]">
                                                <span>Rejected By:</span>
                                                <span className="font-bold text-white">{hoveredCell.info.rejectedLeave.reviewedByName || 'Admin'}</span>
                                            </div>
                                            <div className="flex items-start justify-between gap-2 text-rose-200 bg-rose-900/40 p-1.5 rounded-lg border border-rose-800/50 text-[9.5px]">
                                                <span className="font-bold uppercase tracking-wider text-[8.5px]">Message:</span>
                                                <span className="font-semibold text-right">"{hoveredCell.info.rejectedLeave.adminComment || 'Deduct two days of salary'}"</span>
                                            </div>
                                            <p className="text-[9px] text-amber-300 font-bold flex items-center gap-1 mt-1">
                                                <Icon name="AlertCircle" size={11} className="text-amber-400" />
                                                <span>Penalty: 2 Days Salary Deducted for Unauthorized Absence</span>
                                            </p>
                                        </div>
                                    </div>
                                )}


                                {/* Holiday / Festival info if holiday */}
                                {hoveredCell.info?.holiday && (
                                    <div className="bg-purple-950/40 border border-purple-800/40 rounded-xl p-2 text-[10px] space-y-1">
                                        <div className="flex items-center gap-1.5 text-purple-300 font-bold">
                                            <Icon name="Sparkles" size={12} className="text-purple-400" />
                                            <span>{hoveredCell.info.holiday.name}</span>
                                        </div>
                                        <p className="text-slate-300 text-[9px]">
                                            {hoveredCell.info.holiday.type === 'half' ? 'Half Day Festival / Celebration' : 'Official Paid Company Holiday'}
                                        </p>
                                        {hoveredCell.info.holiday.description && (
                                            <p className="text-[9px] text-slate-400 italic">
                                                {hoveredCell.info.holiday.description}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* Saturday Office Policy note */}
                                {hoveredCell.info?.saturdayInfo && (
                                    <div className="text-[9px] text-amber-300/90 flex items-center gap-1">
                                        <Icon name="Info" size={10} />
                                        <span>
                                            {hoveredCell.info.saturdayInfo.isSecondSaturday ? 'Office Rule: 2nd Saturday is Half Day' :
                                             hoveredCell.info.saturdayInfo.policy === 'half_day' ? 'Office Rule: Saturday Half Day' :
                                             'Saturday Office Schedule'}
                                        </span>
                                    </div>
                                )}

                                {/* WFH request details if any */}
                                {hoveredCell.info?.wfh?.reason && (
                                    <div className="text-[9px] text-indigo-300/90 pt-1 border-t border-slate-800 flex items-start gap-1">
                                        <Icon name="Home" size={10} className="mt-0.5 flex-shrink-0" />
                                        <span>WFH: "{hoveredCell.info.wfh.reason}"</span>
                                    </div>
                                )}

                                {/* Admin Edit Day Button in Popover */}
                                {isAdminOrManager && (
                                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                                        <span className="text-[9px] text-slate-400">Click cell or button to edit</span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleCellClick(hoveredCell);
                                            }}
                                            className="px-2.5 py-1 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-[10px] font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                                        >
                                            <Icon name="Edit3" size={10} />
                                            <span>Edit Day</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* Attendance Day Edit Modal */}
            <AttendanceDayEditModal
                isOpen={isEditModalOpen}
                onClose={() => setIsEditModalOpen(false)}
                cellData={selectedCellForEdit}
                employeeId={employeeId}
                onSaved={handleDaySaved}
            />
        </div>
    );
};

export default AttendanceCalendar;
