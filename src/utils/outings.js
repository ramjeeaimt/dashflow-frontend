// Mid-day outing reasons. Must match OUTING_REASONS in the backend's
// attendance-outing.entity.ts. Official reasons count as work time;
// personal ones are cut from work hours. Lunch is not listed because a
// 1-hour lunch is already auto-deducted on days over 6 hours.
export const OUTING_REASONS = [
    { value: 'client_visit', label: 'Client visit', official: true, icon: 'Briefcase' },
    { value: 'field_work', label: 'Field work', official: true, icon: 'MapPinned' },
    { value: 'office_errand', label: 'Office errand', official: true, icon: 'Package' },
    { value: 'personal', label: 'Personal work', official: false, icon: 'User' },
    { value: 'bank', label: 'Bank', official: false, icon: 'Landmark' },
    { value: 'medical', label: 'Medical', official: false, icon: 'Stethoscope' },
    { value: 'other', label: 'Other', official: false, icon: 'MoreHorizontal' },
];

export const outingReasonLabel = (value) =>
    OUTING_REASONS.find((r) => r.value === value)?.label || value || 'Out';

/** 95 -> "1h 35m", 20 -> "20m", 0 -> "0m". */
export const formatMinutes = (minutes) => {
    const m = Math.max(0, Math.round(Number(minutes) || 0));
    if (m < 60) return `${m}m`;
    return `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
};

/** The outing still open on a record (no inTime), if any. */
export const getOpenOuting = (record) =>
    (record?.outings || []).find((o) => !o.inTime) || null;
