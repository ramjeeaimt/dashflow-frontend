// What each package includes (shown on the Subscription and Companies pages).
// Prices and employee limits come from the API (`plans`), which enforces them.
export const TRIAL_DAYS = 15;

export const PACKAGE_POINTS = {
  basic: ['Up to 10 active employees', 'Attendance, leave and payroll', 'Projects, tasks and clients', 'Email support'],
  business: ['Unlimited employees', 'Everything in Basic', 'Full HR: performance, hiring, assets', 'Roles and permissions'],
  enterprise: ['Everything in Business', 'Dedicated setup and training', 'Custom integrations', 'Account manager'],
};

export const PACKAGES = [
  { id: 'basic', name: 'Basic', monthlyPrice: 1999 },
  { id: 'business', name: 'Business', monthlyPrice: 4999 },
  { id: 'enterprise', name: 'Enterprise', monthlyPrice: null },
];

export const PACKAGE_LABELS = {
  trial: 'Free trial',
  basic: 'Basic',
  business: 'Business',
  enterprise: 'Enterprise',
};

export const HISTORY_LABELS = {
  extend_trial: 'Trial extended',
  activate: 'Package activated',
  set_end: 'End date changed',
  end_now: 'Ended',
  requested: 'Package requested',
  request_cancelled: 'Request cancelled',
};

export const rupees = (n) =>
  n == null || n === '' ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const priceLabel = (monthly) => (monthly == null ? 'Custom' : `${rupees(monthly)}`);

export function formatEnds(iso) {
  if (!iso) return 'Not set';
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}
