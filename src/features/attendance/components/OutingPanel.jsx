import React, { useEffect, useState } from 'react';
import Icon from '../../../components/AppIcon';
import attendanceService from '../../../services/attendance.service';
import { formatTime12h } from '../../../utils/dateUtils';
import {
    OUTING_REASONS,
    outingReasonLabel,
    formatMinutes,
    getOpenOuting,
} from '../../../utils/outings';

/** Best-effort GPS: resolves to null rather than blocking the action. */
const getCoords = () =>
    new Promise((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            () => resolve(null),
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
        );
    });

/** Minutes since an 'HH:mm:ss' time today. */
const minutesSince = (time, now) => {
    if (!time) return 0;
    const [h, m] = String(time).split(':').map(Number);
    const start = new Date(now);
    start.setHours(h, m || 0, 0, 0);
    return Math.max(0, Math.floor((now - start) / 60000));
};

/**
 * "Going Out" / "I'm Back" for an employee who is checked in.
 * Shows today's outings and how much time was away.
 */
const OutingPanel = ({ attendance, onChange }) => {
    const [showForm, setShowForm] = useState(false);
    const [reason, setReason] = useState('');
    const [description, setDescription] = useState('');
    const [busy, setBusy] = useState(false);
    const [now, setNow] = useState(new Date());

    const openOuting = getOpenOuting(attendance);
    const isOut = Boolean(attendance?.isOut || openOuting);
    const outings = attendance?.outings || [];
    const canAct = attendance && attendance.checkInTime && !attendance.checkOutTime;

    // Tick every 30 seconds so the "out for N min" counter stays current.
    useEffect(() => {
        if (!isOut) return undefined;
        const t = setInterval(() => setNow(new Date()), 30000);
        return () => clearInterval(t);
    }, [isOut]);

    if (!attendance) return null;

    const handleStepOut = async () => {
        if (!reason) {
            alert('Please choose where you are going.');
            return;
        }
        try {
            setBusy(true);
            const coords = await getCoords();
            const updated = await attendanceService.stepOut(
                attendance.id,
                reason,
                description.trim(),
                coords?.lat ?? null,
                coords?.lng ?? null
            );
            setShowForm(false);
            setReason('');
            setDescription('');
            onChange?.(updated);
        } catch (err) {
            alert('Could not mark you as out. ' + (err.response?.data?.message || ''));
        } finally {
            setBusy(false);
        }
    };

    const handleStepIn = async () => {
        try {
            setBusy(true);
            const coords = await getCoords();
            const updated = await attendanceService.stepIn(
                attendance.id,
                coords?.lat ?? null,
                coords?.lng ?? null
            );
            onChange?.(updated);
        } catch (err) {
            alert('Could not mark you as back. ' + (err.response?.data?.message || ''));
        } finally {
            setBusy(false);
        }
    };

    const personal = attendance.personalAwayMinutes || 0;
    const official = attendance.officialAwayMinutes || 0;

    return (
        <div className="bg-card rounded-xl shadow-sm border border-border p-6">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold flex items-center">
                    <Icon name="DoorOpen" size={18} className="mr-2 text-primary" />
                    Going Out During Work
                </h2>
                {isOut && (
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-700">
                        Out now
                    </span>
                )}
            </div>

            {/* Currently out */}
            {canAct && isOut && openOuting && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 mb-4">
                    <p className="text-sm font-semibold text-amber-800">
                        {outingReasonLabel(openOuting.reason)} · out since {formatTime12h(openOuting.outTime)}
                    </p>
                    <p className="text-xs text-amber-700 mt-1">
                        {formatMinutes(minutesSince(openOuting.outTime, now))} so far
                        {openOuting.isOfficial ? ' · counts as work time' : ' · will be cut from work hours'}
                    </p>
                    {openOuting.description && (
                        <p className="text-xs text-amber-700 mt-1 italic">"{openOuting.description}"</p>
                    )}
                    <button
                        onClick={handleStepIn}
                        disabled={busy}
                        className="mt-3 w-full bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-xl transition font-semibold text-xs tracking-wider uppercase flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        <Icon name="Undo2" size={16} />
                        <span>{busy ? 'Saving...' : "I'm Back"}</span>
                    </button>
                </div>
            )}

            {/* Not out: button, then reason form */}
            {canAct && !isOut && !showForm && (
                <button
                    onClick={() => setShowForm(true)}
                    className="w-full bg-amber-500 hover:bg-amber-600 text-white py-2.5 rounded-xl transition font-semibold text-xs tracking-wider uppercase flex items-center justify-center gap-2 mb-4"
                >
                    <Icon name="DoorOpen" size={16} />
                    <span>Going Out</span>
                </button>
            )}

            {canAct && !isOut && showForm && (
                <div className="rounded-lg border border-border p-4 mb-4 space-y-3">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">Where are you going?</p>
                    {[true, false].map((official) => (
                        <div key={String(official)}>
                            <p className="text-[11px] text-muted-foreground mb-1.5">
                                {official ? 'Official work (counts as work time)' : 'Personal (cut from work hours)'}
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {OUTING_REASONS.filter((r) => r.official === official).map((r) => (
                                    <button
                                        key={r.value}
                                        type="button"
                                        onClick={() => setReason(r.value)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                                            reason === r.value
                                                ? 'bg-primary text-white border-primary'
                                                : 'bg-background text-foreground border-border hover:bg-muted'
                                        }`}
                                    >
                                        <Icon name={r.icon} size={13} />
                                        {r.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Details (optional), e.g. client name or place"
                        rows={2}
                        className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                    />
                    <div className="flex gap-2">
                        <button
                            onClick={() => { setShowForm(false); setReason(''); setDescription(''); }}
                            disabled={busy}
                            className="flex-1 py-2 rounded-xl border border-border text-xs font-semibold uppercase hover:bg-muted"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleStepOut}
                            disabled={busy || !reason}
                            className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold uppercase disabled:opacity-50"
                        >
                            {busy ? 'Saving...' : 'Mark Me Out'}
                        </button>
                    </div>
                </div>
            )}

            {/* Today's outings */}
            {outings.length > 0 ? (
                <>
                    <ul className="divide-y divide-border">
                        {outings.map((o) => (
                            <li key={o.id} className="py-2 flex items-center justify-between text-sm">
                                <div>
                                    <span className="font-medium">{outingReasonLabel(o.reason)}</span>
                                    <span
                                        className={`ml-2 text-[10px] px-1.5 py-0.5 rounded ${
                                            o.isOfficial ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                                        }`}
                                    >
                                        {o.isOfficial ? 'Official' : 'Personal'}
                                    </span>
                                    {o.description && (
                                        <p className="text-xs text-muted-foreground">{o.description}</p>
                                    )}
                                </div>
                                <div className="text-right text-xs text-muted-foreground whitespace-nowrap">
                                    {formatTime12h(o.outTime)} – {o.inTime ? formatTime12h(o.inTime) : 'now'}
                                    {o.durationMinutes != null && (
                                        <p className="font-semibold text-foreground">{formatMinutes(o.durationMinutes)}</p>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                    {(personal > 0 || official > 0) && (
                        <p className="mt-3 text-xs text-muted-foreground">
                            Away today: <span className="font-semibold text-foreground">{formatMinutes(personal + official)}</span>
                            {' '}({formatMinutes(official)} official, {formatMinutes(personal)} personal)
                        </p>
                    )}
                </>
            ) : (
                <p className="text-xs text-muted-foreground">
                    {canAct
                        ? 'Tap "Going Out" when you leave during work hours, and "I\'m Back" when you return.'
                        : 'No outings recorded today.'}
                </p>
            )}
        </div>
    );
};

export default OutingPanel;
