// Small allow-list sanitizer for the rich text inside document text boxes.
// Documents are shown to employees and to clients on a public link, so every
// piece of stored HTML goes through here before it reaches the DOM.

const ALLOWED_TAGS = new Set([
  'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'DIV', 'P', 'SPAN',
  'UL', 'OL', 'LI', 'A', 'FONT', 'SUB', 'SUP', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE',
]);
const DROP_WITH_CONTENT = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH']);
const ALLOWED_STYLE_PROPS = new Set([
  'color', 'background-color', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line',
  'font-size', 'text-align', 'font-family',
]);
const SAFE_URL = /^(https?:|mailto:|tel:|#)/i;

const cleanStyle = (style) => {
  const out = [];
  String(style || '')
    .split(';')
    .forEach((decl) => {
      const i = decl.indexOf(':');
      if (i < 0) return;
      const prop = decl.slice(0, i).trim().toLowerCase();
      const value = decl.slice(i + 1).trim();
      if (!ALLOWED_STYLE_PROPS.has(prop)) return;
      if (/url\(|expression|javascript:|[<>]/i.test(value)) return;
      out.push(`${prop}: ${value}`);
    });
  return out.join('; ');
};

const cleanNode = (node, doc) => {
  [...node.childNodes].forEach((child) => {
    if (child.nodeType === 3) return; // text
    if (child.nodeType !== 1) {
      child.remove();
      return;
    }
    const tag = child.tagName;
    if (DROP_WITH_CONTENT.has(tag)) {
      child.remove();
      return;
    }
    if (!ALLOWED_TAGS.has(tag)) {
      // Keep the text, lose the wrapper
      cleanNode(child, doc);
      const frag = doc.createDocumentFragment();
      while (child.firstChild) frag.appendChild(child.firstChild);
      child.replaceWith(frag);
      return;
    }
    [...child.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (name === 'style') {
        const s = cleanStyle(attr.value);
        if (s) child.setAttribute('style', s);
        else child.removeAttribute('style');
      } else if (tag === 'A' && name === 'href') {
        if (!SAFE_URL.test(attr.value.trim())) child.removeAttribute('href');
      } else if (tag === 'FONT' && (name === 'color' || name === 'face' || name === 'size')) {
        if (/[<>"]/.test(attr.value)) child.removeAttribute(name);
      } else {
        child.removeAttribute(attr.name);
      }
    });
    if (tag === 'A') {
      child.setAttribute('target', '_blank');
      child.setAttribute('rel', 'noopener noreferrer');
    }
    cleanNode(child, doc);
  });
};

const cache = new Map();

export const sanitizeHtml = (html) => {
  const input = String(html ?? '');
  if (!input) return '';
  if (cache.has(input)) return cache.get(input);
  const doc = new DOMParser().parseFromString(`<body>${input}</body>`, 'text/html');
  cleanNode(doc.body, doc);
  const out = doc.body.innerHTML;
  if (cache.size > 500) cache.clear();
  cache.set(input, out);
  return out;
};

export const escapeHtml = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Plain text from stored HTML (search, previews). */
export const htmlToText = (html) => {
  const doc = new DOMParser().parseFromString(`<body>${String(html ?? '')}</body>`, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
};

/** Only allow image sources that can't run code. */
export const safeImageSrc = (src) => {
  const s = String(src || '').trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(s)) return s;
  return '';
};
