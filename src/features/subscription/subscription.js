export const TRIAL_DAYS = 15;

export const PACKAGES = [
  {
    id: 'basic',
    name: 'Basic',
    price: '₹1,999',
    note: 'per month',
    points: ['Up to 10 employees', 'Projects and clients', 'Email support'],
  },
  {
    id: 'business',
    name: 'Business',
    price: '₹4,999',
    note: 'per month',
    points: ['Unlimited employees', 'Payroll and expenses', 'Roles and permissions'],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 'Custom',
    note: 'shaped around your setup',
    points: ['Dedicated setup', 'Custom API access', 'Account manager'],
  },
];

export const PACKAGE_LABELS = {
  trial: 'Free trial',
  basic: 'Basic',
  business: 'Business',
  enterprise: 'Enterprise',
};

export function formatEnds(iso) {
  if (!iso) return 'Not set';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
