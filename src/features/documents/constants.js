// Document categories. `group` drives the library tabs; `audience` the default
// recipient tab in the send dialog.
export const CATEGORIES = [
  { value: 'experience_letter', label: 'Experience letter', group: 'letters', icon: 'Award', audience: 'employee' },
  { value: 'relieving_letter', label: 'Relieving letter', group: 'letters', icon: 'LogOut', audience: 'employee' },
  { value: 'offer_letter', label: 'Offer letter', group: 'letters', icon: 'Handshake', audience: 'email' },
  { value: 'appointment_letter', label: 'Appointment letter', group: 'letters', icon: 'BadgeCheck', audience: 'employee' },
  { value: 'recommendation_letter', label: 'Letter of recommendation', group: 'letters', icon: 'ThumbsUp', audience: 'employee' },
  { value: 'certificate', label: 'Certificate', group: 'certificates', icon: 'Medal', audience: 'employee' },
  { value: 'policy', label: 'Policy', group: 'policies', icon: 'ShieldCheck', audience: 'employee' },
  { value: 'proposal', label: 'Proposal', group: 'proposals', icon: 'Presentation', audience: 'client' },
  { value: 'agreement', label: 'Agreement', group: 'proposals', icon: 'FileSignature', audience: 'client' },
  { value: 'other', label: 'Other', group: 'other', icon: 'FileText', audience: 'employee' },
];

export const CATEGORY_BY_VALUE = Object.fromEntries(CATEGORIES.map((c) => [c.value, c]));
export const categoryLabel = (v) => CATEGORY_BY_VALUE[v]?.label || 'Document';
export const categoryIcon = (v) => CATEGORY_BY_VALUE[v]?.icon || 'FileText';

export const LIBRARY_TABS = [
  { key: 'all', label: 'All' },
  { key: 'letters', label: 'Letters' },
  { key: 'certificates', label: 'Certificates' },
  { key: 'policies', label: 'Policies' },
  { key: 'proposals', label: 'Proposals' },
  { key: 'templates', label: 'My templates' },
  { key: 'branding', label: 'Branding' },
  { key: 'sent', label: 'Sent' },
];

/**
 * Merge fields. Type them in any text box as {{key}}; they are filled in for
 * each recipient when the document is previewed, downloaded or sent.
 */
export const VARIABLES = [
  { key: 'name', label: 'Full name', group: 'Recipient', sample: 'Asha Rao' },
  { key: 'first_name', label: 'First name', group: 'Recipient', sample: 'Asha' },
  { key: 'email', label: 'Email', group: 'Recipient', sample: 'asha.rao@example.com' },
  { key: 'employee_code', label: 'Employee code', group: 'Employee', sample: 'EMP-0042' },
  { key: 'designation', label: 'Designation', group: 'Employee', sample: 'Senior Software Engineer' },
  { key: 'department', label: 'Department', group: 'Employee', sample: 'Engineering' },
  { key: 'joining_date', label: 'Joining date', group: 'Employee', sample: '12 March 2022' },
  { key: 'last_working_day', label: 'Last working day', group: 'Employee', sample: '30 November 2026' },
  { key: 'client_company', label: 'Client company', group: 'Client', sample: 'Northwind Traders' },
  { key: 'client_address', label: 'Client address', group: 'Client', sample: '221 Park Street, Kolkata' },
  { key: 'company_name', label: 'Company name', group: 'Company', sample: 'Your Company Pvt Ltd' },
  { key: 'company_address', label: 'Company address', group: 'Company', sample: '4th Floor, Tech Park, Lucknow' },
  { key: 'company_email', label: 'Company email', group: 'Company', sample: 'hr@yourcompany.com' },
  { key: 'company_phone', label: 'Company phone', group: 'Company', sample: '+91 98765 43210' },
  { key: 'company_website', label: 'Company website', group: 'Company', sample: 'www.yourcompany.com' },
  { key: 'today', label: "Today's date", group: 'Other', sample: '' },
];

export const PAGE_SIZES = {
  A4: { label: 'A4', width: 794, height: 1123, mmW: 210, mmH: 297 },
  Letter: { label: 'US Letter', width: 816, height: 1056, mmW: 215.9, mmH: 279.4 },
};

export const FONTS = [
  { value: 'Inter', label: 'Inter', css: "'Inter', Arial, sans-serif" },
  { value: 'Montserrat', label: 'Montserrat', css: "'Montserrat', Arial, sans-serif" },
  { value: 'Arial', label: 'Arial', css: 'Arial, Helvetica, sans-serif' },
  { value: 'Georgia', label: 'Georgia', css: "Georgia, 'Times New Roman', serif" },
  { value: 'Playfair Display', label: 'Playfair Display', css: "'Playfair Display', Georgia, serif" },
  { value: 'Times New Roman', label: 'Times New Roman', css: "'Times New Roman', Times, serif" },
  { value: 'Great Vibes', label: 'Great Vibes (script)', css: "'Great Vibes', cursive" },
  { value: 'Courier New', label: 'Courier New', css: "'Courier New', monospace" },
];
export const fontCss = (f) => FONTS.find((x) => x.value === f)?.css || FONTS[0].css;

export const SWATCHES = [
  '#0f172a', '#334155', '#64748b', '#ffffff', '#1d4ed8', '#2563eb', '#0891b2', '#059669',
  '#16a34a', '#ca8a04', '#b45309', '#dc2626', '#be185d', '#7c3aed', '#c8a24a', '#f1f5f9',
];

export const formatDate = (v) => {
  if (!v) return '—';
  const d = new Date(String(v).length === 10 ? `${v}T00:00:00` : v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

export const formatDateTime = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
};

/** Long form used inside letters: 12 March 2022 */
export const longDate = (v) => {
  if (!v) return '';
  const d = new Date(String(v).length === 10 ? `${v}T00:00:00` : v);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};
