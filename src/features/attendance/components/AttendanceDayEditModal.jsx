import React, { useState, useEffect } from 'react';
import Icon from '../../../components/AppIcon';
import { toast } from 'react-hot-toast';
import { attendanceService } from '../../../services/attendance.service';
import useModalBehavior from '../../../hooks/useModalBehavior';

const STATUS_OPTIONS = [
    { value: 'present', label: 'Present (Full Day)', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    { value: 'late', label: 'Late Arrival', color: 'text-amber-700 bg-amber-50 border-amber-200' },
    { value: 'half-day', label: 'Half Day', color: 'text-orange-700 bg-orange-50 border-orange-200' },
    { value: 'wfh', label: 'Work From Home (WFH)', color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
    { value: 'leave', label: 'Approved Leave', color: 'text-rose-700 bg-rose-50 border-rose-200' },
    { value: 'holiday', label: 'Company Holiday', color: 'text-purple-700 bg-purple-50 border-purple-200' },
    { value: 'absent', label: 'Absent', color: 'text-red-700 bg-red-50 border-red-200' },
    { value: 'weekend', label: 'Weekend / Weekly Off', color: 'text-muted-foreground bg-muted border-border' },
];

const formatTimeForInput = (timeStr) => {
    if (!timeStr || timeStr === '--' || timeStr === 'null') return '';
    return String(timeStr).split(':').slice(0, 2).join(':');
};

const AttendanceDayEditModal = ({ isOpen, onClose, cellData, employeeId, onSaved }) => {
  useModalBehavior(isOpen, onClose);
    const { iso, info, type } = cellData || {};

    const [status, setStatus] = useState(type || 'present');
    const [checkInTime, setCheckInTime] = useState(formatTimeForInput(info?.checkInTime));
    const [checkOutTime, setCheckOutTime] = useState(formatTimeForInput(info?.checkOutTime));
    const [lateDeductionWaived, setLateDeductionWaived] = useState(Boolean(info?.lateDeductionWaived));
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);

    // Synchronize form when cellData changes
    useEffect(() => {
        let defaultStatus = type;
        if (info?.isMissingCheckout) defaultStatus = 'half-day';
        else if (type === 'holiday_half') defaultStatus = 'holiday';
        else if (!type || type === 'upcoming') defaultStatus = 'present';

        setStatus(defaultStatus);
        setCheckInTime(formatTimeForInput(info?.checkInTime));
        setCheckOutTime(formatTimeForInput(info?.checkOutTime));
        setLateDeductionWaived(Boolean(info?.lateDeductionWaived));
        setNotes('');
    }, [cellData]);

    if (!isOpen || !cellData) return null;

    const formattedDate = new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric',
    });

    // Compute live duration
    let liveDuration = null;
    let liveOvertime = 0;
    if (checkInTime && checkOutTime && status !== 'absent' && status !== 'leave') {
        const [inH, inM] = checkInTime.split(':').map(Number);
        const [outH, outM] = checkOutTime.split(':').map(Number);
        let diffMinutes = (outH * 60 + outM) - (inH * 60 + inM);
        if (diffMinutes < 0) diffMinutes += 24 * 60;
        let hours = diffMinutes / 60;
        if (hours > 6) hours -= 1; // 1 hr lunch deduction
        hours = Math.round(hours * 100) / 100;
        liveDuration = hours;
        if (hours > 8) {
            liveOvertime = Math.round((hours - 8) * 100) / 100;
        }
    }

    // Quick Presets
    const handlePresetFullDay = () => {
        setStatus('present');
        setCheckInTime('10:00');
        setCheckOutTime('18:30');
        setLateDeductionWaived(false);
        setNotes('Adjusted to standard full working day (10:00 AM - 06:30 PM)');
    };

    const handlePresetFixMissingOut = () => {
        if (!checkInTime) setCheckInTime('10:00');
        setCheckOutTime('18:30');
        setStatus('present');
        setLateDeductionWaived(true);
        setNotes('Resolved missing check-out: standard 06:30 PM out recorded, half-day penalty waived.');
    };

    const handlePresetWaivePenalty = () => {
        setLateDeductionWaived(true);
        if (!notes) setNotes('Late arrival / half-day penalty waived by Admin');
    };

    const handlePresetWFH = () => {
        setStatus('wfh');
        setCheckInTime('10:00');
        setCheckOutTime('18:30');
        setNotes('Approved Work From Home (WFH)');
    };

    const handlePresetHoliday = () => {
        setStatus('holiday');
        setCheckInTime('');
        setCheckOutTime('');
        setLateDeductionWaived(false);
        setNotes('Official Paid Company Holiday');
    };

    const handlePresetAbsent = () => {
        setStatus('absent');
        setCheckInTime('');
        setCheckOutTime('');
        setLateDeductionWaived(false);
        setNotes('Marked Absent');
    };

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();

        // If absent or leave or holiday, empty the times unless user specifically filled them
        let finalCheckIn = checkInTime;
        let finalCheckOut = checkOutTime;
        if (['absent', 'holiday', 'weekend'].includes(status) && !checkInTime && !checkOutTime) {
            finalCheckIn = null;
            finalCheckOut = null;
        }

        try {
            setSaving(true);
            await attendanceService.adminSaveDay({
                employeeId,
                date: iso,
                status,
                checkInTime: finalCheckIn ? `${finalCheckIn}:00` : null,
                checkOutTime: finalCheckOut ? `${finalCheckOut}:00` : null,
                lateDeductionWaived,
                notes: notes || 'Admin attendance edit',
            });

            toast.success(`Attendance updated for ${formattedDate}`);
            if (onSaved) onSaved({ iso, status, checkInTime: finalCheckIn, checkOutTime: finalCheckOut, lateDeductionWaived });
            onClose();
        } catch (err) {
            console.error('Failed to save attendance day:', err);
            toast.error(err?.response?.data?.message || 'Failed to update attendance record');
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteRecord = async () => {
        if (!window.confirm(`Are you sure you want to completely clear and delete the punch record for ${formattedDate}?`)) {
            return;
        }

        try {
            setSaving(true);
            await attendanceService.adminSaveDay({
                employeeId,
                date: iso,
                deleteRecord: true,
            });

            toast.success(`Punch record cleared for ${formattedDate}`);
            if (onSaved) onSaved({ iso, status: 'absent', checkInTime: null, checkOutTime: null, cleared: true });
            onClose();
        } catch (err) {
            console.error('Failed to clear punch record:', err);
            toast.error('Failed to clear punch record');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-150">
            <div className="bg-card w-full max-w-xl rounded-2xl shadow-2xl border border-border flex flex-col overflow-hidden max-h-[92vh]">
                
                {/* Header */}
                <div className="px-6 py-4 border-b border-border bg-muted/20 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                            <Icon name="Calendar" size={20} />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-foreground">Edit Day Attendance</h3>
                            <p className="text-xs font-semibold text-muted-foreground flex items-center gap-2 mt-0.5">
                                <span>{formattedDate}</span>
                                {info?.isMissingCheckout && (
                                    <span className="px-2 py-0.5 text-[10px] font-bold bg-orange-100 text-orange-700 rounded-full border border-orange-200">
                                        No Out (Half Day)
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
                        title="Close"
                    >
                        <Icon name="X" size={18} />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto space-y-5">
                    {/* One-Click Quick Presets */}
                    <div>
                        <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">
                            Quick One-Click Adjustments
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                onClick={handlePresetFullDay}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-all flex items-center gap-1.5 shadow-sm"
                            >
                                <Icon name="CheckCircle2" size={13} />
                                <span>Standard Full Day (10am–6:30pm)</span>
                            </button>

                            {info?.isMissingCheckout && (
                                <button
                                    type="button"
                                    onClick={handlePresetFixMissingOut}
                                    className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-100 transition-all flex items-center gap-1.5 shadow-sm"
                                >
                                    <Icon name="Clock" size={13} />
                                    <span>Fix Missing Out (Set 6:30pm)</span>
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={handlePresetWaivePenalty}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition-all flex items-center gap-1.5 shadow-sm"
                            >
                                <Icon name="ShieldCheck" size={13} />
                                <span>Waive Penalty (Full Pay)</span>
                            </button>

                            <button
                                type="button"
                                onClick={handlePresetWFH}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-all flex items-center gap-1.5 shadow-sm"
                            >
                                <Icon name="Home" size={13} />
                                <span>Mark WFH</span>
                            </button>

                            <button
                                type="button"
                                onClick={handlePresetHoliday}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 transition-all flex items-center gap-1.5 shadow-sm"
                            >
                                <Icon name="Sparkles" size={13} />
                                <span>Mark Holiday</span>
                            </button>

                            <button
                                type="button"
                                onClick={handlePresetAbsent}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-all flex items-center gap-1.5 shadow-sm"
                            >
                                <Icon name="XCircle" size={13} />
                                <span>Mark Absent</span>
                            </button>
                        </div>
                    </div>

                    {/* Status Selector */}
                    <div>
                        <label className="text-xs font-bold text-foreground block mb-1.5">
                            Attendance Status
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {STATUS_OPTIONS.map((opt) => {
                                const selected = status === opt.value;
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setStatus(opt.value)}
                                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all text-left flex items-center justify-between ${
                                            selected
                                                ? `${opt.color} ring-2 ring-primary ring-offset-1 shadow-sm`
                                                : 'bg-card text-muted-foreground border-border hover:bg-muted/50'
                                        }`}
                                    >
                                        <span className="truncate">{opt.label}</span>
                                        {selected && <Icon name="Check" size={14} className="text-primary flex-shrink-0 ml-1" />}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Time Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl border border-border/80">
                        <div>
                            <label className="text-xs font-bold text-foreground flex items-center justify-between mb-1.5">
                                <span>Check-In Time</span>
                                <button
                                    type="button"
                                    onClick={() => setCheckInTime('10:00')}
                                    className="text-[10px] text-primary hover:underline font-semibold"
                                >
                                    Default 10:00 AM
                                </button>
                            </label>
                            <input
                                type="time"
                                value={checkInTime}
                                onChange={(e) => setCheckInTime(e.target.value)}
                                disabled={['absent', 'holiday', 'weekend'].includes(status)}
                                className="w-full px-3 py-2 rounded-lg border border-border bg-card text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-40"
                            />
                        </div>

                        <div>
                            <label className="text-xs font-bold text-foreground flex items-center justify-between mb-1.5">
                                <span>Check-Out Time</span>
                                <button
                                    type="button"
                                    onClick={() => setCheckOutTime('18:30')}
                                    className="text-[10px] text-primary hover:underline font-semibold"
                                >
                                    Default 06:30 PM
                                </button>
                            </label>
                            <input
                                type="time"
                                value={checkOutTime}
                                onChange={(e) => setCheckOutTime(e.target.value)}
                                disabled={['absent', 'holiday', 'weekend'].includes(status)}
                                className="w-full px-3 py-2 rounded-lg border border-border bg-card text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-40"
                            />
                        </div>

                        {/* Live calculation banner */}
                        {liveDuration != null && (
                            <div className="col-span-full pt-1 text-xs font-semibold text-muted-foreground flex items-center justify-between border-t border-border/60">
                                <span className="flex items-center gap-1.5">
                                    <Icon name="Clock" size={13} className="text-primary" />
                                    Calculated Duration: <strong className="text-foreground">{liveDuration} hrs</strong>
                                </span>
                                {liveOvertime > 0 ? (
                                    <span className="text-emerald-600 font-bold">Overtime: +{liveOvertime} hrs</span>
                                ) : (
                                    <span className="text-muted-foreground/80">Standard shift (8 hrs)</span>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Waive Penalty Switch */}
                    <div className="p-3.5 rounded-xl border border-border bg-muted/20 flex items-start gap-3">
                        <input
                            type="checkbox"
                            id="waivePenaltyToggle"
                            checked={lateDeductionWaived}
                            onChange={(e) => setLateDeductionWaived(e.target.checked)}
                            className="mt-1 w-4 h-4 rounded text-primary focus:ring-primary border-border cursor-pointer"
                        />
                        <label htmlFor="waivePenaltyToggle" className="cursor-pointer text-xs select-none">
                            <span className="font-bold text-foreground block">
                                Waive Late Arrival / Missing Check-Out Penalty (Credit Full Day)
                            </span>
                            <span className="text-[11px] text-muted-foreground block mt-0.5 leading-relaxed">
                                When enabled, Dashflow payroll engine will cancel the 50% half-day deduction and disburse 100% full daily salary for this date.
                            </span>
                        </label>
                    </div>

                    {/* Reason / Admin Notes */}
                    <div>
                        <label className="text-xs font-bold text-foreground block mb-1.5">
                            Reason / Adjustment Notes
                        </label>
                        <input
                            type="text"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="e.g. Employee visited client site, Admin corrected punch, etc."
                            className="w-full px-3 py-2 rounded-lg border border-border bg-card text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                        {info?.notes && (
                            <p className="text-[10px] text-muted-foreground mt-1 truncate">
                                Previous log: {info.notes}
                            </p>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-3.5 border-t border-border bg-muted/20 flex items-center justify-between">
                    <div>
                        {info?.attendanceId && (
                            <button
                                type="button"
                                disabled={saving}
                                onClick={handleDeleteRecord}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-all flex items-center gap-1 disabled:opacity-50"
                            >
                                <Icon name="Trash2" size={13} />
                                <span>Clear Punch</span>
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="px-4 py-2 rounded-xl text-xs font-bold border border-border bg-card hover:bg-muted text-foreground transition-all disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSubmit}
                            disabled={saving}
                            className="px-5 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm transition-all flex items-center gap-1.5 disabled:opacity-50"
                        >
                            {saving ? (
                                <>
                                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    <span>Saving...</span>
                                </>
                            ) : (
                                <>
                                    <Icon name="Save" size={14} />
                                    <span>Save Attendance</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AttendanceDayEditModal;
