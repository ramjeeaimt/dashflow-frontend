import React from 'react';
import { Link } from 'react-router-dom';
import { Clock, Lock, AlertTriangle } from 'lucide-react';
import useAuthStore from '../../store/useAuthStore';
import { isAdminUser, isPlatformSuperAdmin } from '../../config/roles';
import useSubscription from './useSubscription';

/**
 * Small header chip: trial days left, "ends in N days", the grace window, or
 * read-only. Admins click through to the Subscription page.
 */
const SubscriptionChip = () => {
  const { user } = useAuthStore();
  const platform = isPlatformSuperAdmin(user);
  const sub = useSubscription(platform ? null : user?.company?.id);
  if (!sub || platform) return null;

  const { phase, plan } = sub;
  const onTrial = plan === 'trial';
  if (!onTrial && phase === 'active') return null;

  let tone = 'bg-muted text-muted-foreground';
  let icon = <Clock size={13} />;
  let text = '';
  if (phase === 'expired') {
    tone = 'bg-error/10 text-error';
    icon = <Lock size={13} />;
    text = sub.locked ? 'Read-only · plan ended' : 'Plan ended';
  } else if (phase === 'grace') {
    tone = 'bg-error/10 text-error';
    icon = <AlertTriangle size={13} />;
    text = `Ended · read-only in ${sub.graceDaysLeft}d`;
  } else if (phase === 'ending') {
    tone = 'bg-warning/10 text-warning';
    text = `${onTrial ? 'Trial' : sub.planName} · ${sub.daysLeft}d left`;
  } else if (onTrial && sub.daysLeft != null) {
    text = `Trial · ${sub.daysLeft}d left`;
  } else {
    return null;
  }

  const cls = `hidden sm:inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md text-xs font-medium whitespace-nowrap ${tone}`;
  return isAdminUser(user) ? (
    <Link to="/subscription" className={`${cls} hover:opacity-80 transition-opacity`} title="Open Subscription">
      {icon}
      {text}
    </Link>
  ) : (
    <span className={cls} title="Ask your admin about the subscription">
      {icon}
      {text}
    </span>
  );
};

export default SubscriptionChip;
