import { PAGE_SIZES, VARIABLES, longDate } from '../constants';
import { escapeHtml } from './sanitize';

/*
 * Design model (saved as JSON on the document):
 * {
 *   version: 1,
 *   page: { size: 'A4' | 'Letter', orientation: 'portrait' | 'landscape', background: '#fff' },
 *   pages: [{ id, background?, elements: [Element] }]
 * }
 * Element (positions in CSS px at 96 dpi, relative to the page):
 *   common: id, type, x, y, w, h, rotation, opacity, locked
 *   text:   html, style { fontFamily, fontSize, fontWeight, italic, underline, color,
 *           align, lineHeight, letterSpacing, uppercase }, background, padding, radius
 *           (text boxes grow with their content; h is only the last measured height)
 *   image:  src, fit ('cover' | 'contain'), anchor ('left' | 'center' | 'right'), radius,
 *           borderWidth, borderColor, bind? ('company_logo' | 'company_signature': use that
 *           value instead of src, so templates pick up each company's logo)
 *   shape:  shape ('rect' | 'ellipse'), fill, stroke, strokeWidth, radius
 *   line:   color, thickness, dash ('solid' | 'dashed' | 'dotted')
 */

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);

export const pageSize = (design) => {
  const base = PAGE_SIZES[design?.page?.size] || PAGE_SIZES.A4;
  const landscape = design?.page?.orientation === 'landscape';
  return {
    width: landscape ? base.height : base.width,
    height: landscape ? base.width : base.height,
    mmW: landscape ? base.mmH : base.mmW,
    mmH: landscape ? base.mmW : base.mmH,
    landscape,
  };
};

export const emptyDesign = (opts = {}) => ({
  version: 1,
  page: { size: opts.size || 'A4', orientation: opts.orientation || 'portrait', background: '#ffffff' },
  pages: [{ id: uid(), elements: [] }],
});

export const defaultTextStyle = {
  fontFamily: 'Inter',
  fontSize: 14,
  fontWeight: 400,
  italic: false,
  underline: false,
  color: '#1e293b',
  align: 'left',
  lineHeight: 1.5,
  letterSpacing: 0,
  uppercase: false,
};

const base = (type, props) => ({ id: uid(), type, x: 80, y: 80, w: 200, h: 40, rotation: 0, opacity: 1, locked: false, ...props });

export const makeText = (props = {}) =>
  base('text', {
    html: 'Add your text',
    background: null,
    padding: 0,
    radius: 0,
    ...props,
    style: { ...defaultTextStyle, ...(props.style || {}) },
  });

export const makeImage = (props = {}) =>
  base('image', { src: '', fit: 'contain', radius: 0, borderWidth: 0, borderColor: '#e2e8f0', w: 160, h: 120, ...props });

export const makeShape = (props = {}) =>
  base('shape', { shape: 'rect', fill: '#e2e8f0', stroke: null, strokeWidth: 0, radius: 0, w: 160, h: 100, ...props });

export const makeLine = (props = {}) =>
  base('line', { color: '#cbd5e1', thickness: 2, dash: 'solid', w: 240, h: 2, ...props });

/** Deep copy with fresh ids, for duplicating elements and pages. */
export const cloneElement = (el, dx = 0, dy = 0) => ({ ...JSON.parse(JSON.stringify(el)), id: uid(), x: el.x + dx, y: el.y + dy });
export const clonePage = (page) => ({ ...page, id: uid(), elements: page.elements.map((e) => cloneElement(e)) });

/** Make sure a design loaded from the server has everything the editor expects. */
export const normalizeDesign = (raw) => {
  const d = raw && typeof raw === 'object' ? raw : emptyDesign();
  return {
    version: 1,
    page: { size: 'A4', orientation: 'portrait', background: '#ffffff', ...(d.page || {}) },
    pages: (Array.isArray(d.pages) && d.pages.length ? d.pages : [{ elements: [] }]).map((p) => ({
      ...p,
      id: p.id || uid(),
      elements: (Array.isArray(p.elements) ? p.elements : []).map((e) => ({
        rotation: 0,
        opacity: 1,
        locked: false,
        ...e,
        id: e.id || uid(),
        ...(e.type === 'text' ? { style: { ...defaultTextStyle, ...(e.style || {}) } } : {}),
      })),
    })),
  };
};

// ── Merge fields ─────────────────────────────────────────────────────────

const VAR_RE = /\{\{\s*([a-z_]+)\s*\}\}/gi;

/**
 * Replace {{key}} with the recipient's value. Fields without a value stay
 * visible as {{key}} while designing; in a real person's copy (`vars.__final`)
 * they are left blank instead.
 */
export const resolveText = (html, vars) => {
  if (!vars) return html;
  return String(html ?? '').replace(VAR_RE, (m, key) => {
    const v = vars[key.toLowerCase()];
    if (v === undefined || v === null || v === '') return vars.__final ? '' : m;
    return escapeHtml(v);
  });
};

export const usedVariables = (design) => {
  const keys = new Set();
  (design?.pages || []).forEach((p) =>
    (p.elements || []).forEach((e) => {
      if (e.type !== 'text') return;
      String(e.html || '').replace(VAR_RE, (_, k) => {
        keys.add(k.toLowerCase());
        return _;
      });
    }),
  );
  return keys;
};

/** Variables the document uses that this recipient has no value for. */
export const missingVariables = (design, vars) =>
  [...usedVariables(design)].filter((k) => vars?.[k] === undefined || vars?.[k] === null || vars?.[k] === '');

export const variableLabel = (key) => VARIABLES.find((v) => v.key === key)?.label || key;

/** Sample values, so the editor preview reads like a real letter. */
export const sampleVariables = (company) => {
  const out = {};
  VARIABLES.forEach((v) => {
    out[v.key] = v.sample;
  });
  out.today = longDate(new Date());
  if (company) Object.assign(out, companyVariables(company));
  delete out.__final;
  return out;
};

/** Values for a real copy (download / send): missing fields print blank. */
export const companyVariables = (company) => {
  const out = { __final: true, today: longDate(new Date()) };
  if (!company) return out;
  if (company.name) out.company_name = company.name;
  if (company.address) out.company_address = company.address;
  if (company.email) out.company_email = company.email;
  if (company.phone) out.company_phone = company.phone;
  if (company.website) out.company_website = company.website;
  // Image-only values (used by logo / signature images, not by text)
  if (company.logo) out.company_logo = company.logo;
  if (company.signature) out.company_signature = company.signature;
  return out;
};

export const employeeVariables = (company, e) => {
  const out = companyVariables(company);
  if (!e) return out;
  const set = (k, v) => {
    if (v) out[k] = v;
  };
  set('name', e.name);
  set('first_name', e.firstName || String(e.name || '').split(' ')[0]);
  set('email', e.email);
  set('employee_code', e.employeeCode);
  set('designation', e.designation);
  set('department', e.department);
  set('joining_date', longDate(e.joiningDate));
  set('last_working_day', longDate(e.lastWorkingDay));
  return out;
};

export const clientVariables = (company, c) => {
  const out = companyVariables(company);
  if (!c) return out;
  if (c.name) {
    out.name = c.name;
    out.first_name = String(c.name).split(' ')[0];
  }
  if (c.email) out.email = c.email;
  if (c.company) out.client_company = c.company;
  if (c.address) out.client_address = c.address;
  return out;
};

export const emailVariables = (company, { name, email }) => {
  const out = companyVariables(company);
  if (name) {
    out.name = name;
    out.first_name = String(name).split(' ')[0];
  }
  if (email) out.email = email;
  return out;
};

// ── Fonts ───────────────────────────────────────────────────────────────

const FONT_HREF =
  'https://fonts.googleapis.com/css2?family=Great+Vibes&family=Inter:wght@300;400;500;600;700;800&family=Montserrat:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&display=swap';

export const ensureFonts = () => {
  if (typeof document === 'undefined' || document.getElementById('dashflow-doc-fonts')) return;
  const link = document.createElement('link');
  link.id = 'dashflow-doc-fonts';
  link.rel = 'stylesheet';
  link.href = FONT_HREF;
  document.head.appendChild(link);
};
