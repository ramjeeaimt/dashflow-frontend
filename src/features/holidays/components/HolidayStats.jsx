import React from 'react';
import { Calendar, Sparkles, Clock, PartyPopper, CheckCircle2 } from 'lucide-react';

const HolidayStats = ({ holidays = [], selectedYear }) => {
  const todayStr = new Date().toISOString().split('T')[0];

  const yearHolidays = holidays.filter((h) => h.date && h.date.startsWith(`${selectedYear}-`));
  const totalCount = yearHolidays.length;

  const fullDayCount = yearHolidays.filter((h) => h.type !== 'half').length;
  const halfDayCount = yearHolidays.filter((h) => h.type === 'half').length;

  const upcomingHolidays = yearHolidays
    .filter((h) => h.date >= todayStr)
    .sort((a, b) => (a.date > b.date ? 1 : -1));

  const nextHoliday = upcomingHolidays[0] || null;

  const getDaysUntil = (targetDate) => {
    const today = new Date(todayStr + 'T00:00:00');
    const target = new Date(targetDate + 'T00:00:00');
    const diffTime = target - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today! 🎉';
    if (diffDays === 1) return 'Tomorrow! ✨';
    return `In ${diffDays} days`;
  };

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
      {/* Next Upcoming Holiday Highlight Card */}
      <div className="bg-gradient-to-br from-indigo-500/10 via-purple-500/5 to-transparent border border-indigo-200/60 dark:border-indigo-800/40 rounded-lg px-3 py-2.5 relative overflow-hidden flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
            <PartyPopper className="w-3.5 h-3.5" />
            Next
          </span>
          {nextHoliday && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-500 text-white shadow-xs">
              {getDaysUntil(nextHoliday.date)}
            </span>
          )}
        </div>
        {nextHoliday ? (
          <div>
            <h3 className="text-sm font-semibold text-foreground truncate" title={nextHoliday.name}>
              {nextHoliday.name}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {new Date(nextHoliday.date + 'T00:00:00').toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              })}
              {' • '}
              <span className="font-medium text-foreground">
                {nextHoliday.type === 'half' ? 'Half-Day' : 'Full-Day Paid'}
              </span>
            </p>
          </div>
        ) : (
          <div>
            <p className="text-sm font-medium text-muted-foreground">No upcoming holidays this year</p>
            <p className="text-xs text-muted-foreground/80 mt-0.5">All declared holidays have passed</p>
          </div>
        )}
      </div>

      {/* Total Holidays */}
      <div className="bg-card border border-border rounded-lg px-3 py-2.5 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Total ({selectedYear})</p>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-semibold font-data text-foreground leading-none">{totalCount}</span>
            <span className="text-[10px] text-muted-foreground">days</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">
            {upcomingHolidays.length} upcoming · {totalCount - upcomingHolidays.length} passed
          </p>
        </div>
        <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center text-primary shrink-0">
          <Calendar className="w-3.5 h-3.5" />
        </div>
      </div>

      {/* Full-Day Paid Holidays */}
      <div className="bg-card border border-border rounded-lg px-3 py-2.5 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Full day</p>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-semibold font-data text-emerald-600 dark:text-emerald-400 leading-none">
              {fullDayCount}
            </span>
            <span className="text-[10px] text-muted-foreground">paid</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">Full company holiday</p>
        </div>
        <div className="w-7 h-7 rounded-md bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5" />
        </div>
      </div>

      {/* Half-Day Festival Holidays */}
      <div className="bg-card border border-border rounded-lg px-3 py-2.5 flex items-center justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Half day</p>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-semibold font-data text-amber-600 dark:text-amber-400 leading-none">
              {halfDayCount}
            </span>
            <span className="text-[10px] text-muted-foreground">days</span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-1">Festival or optional</p>
        </div>
        <div className="w-7 h-7 rounded-md bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
          <Sparkles className="w-3.5 h-3.5" />
        </div>
      </div>
    </div>
  );
};

export default HolidayStats;

