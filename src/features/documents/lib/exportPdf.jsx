import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { StaticPage } from '../components/PageView';
import { ensureFonts, pageSize } from './design';

const waitForImages = (root) => {
  // Pages draw images as CSS backgrounds; preload them so the capture has them.
  const urls = new Set();
  root.querySelectorAll('[role="img"]').forEach((n) => {
    const m = /url\("?(.*?)"?\)/.exec(n.style.backgroundImage || '');
    if (m?.[1]) urls.add(m[1]);
  });
  return Promise.all(
    [...urls].map(
      (src) =>
        new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = resolve;
          img.onerror = resolve; // a broken image shouldn't block the PDF
          img.src = src;
        }),
    ),
  );
};

const safeFileName = (s) =>
  (String(s || 'document').replace(/[^a-z0-9 _-]+/gi, '').trim().replace(/\s+/g, '_') || 'document').slice(0, 80);

/**
 * Render a design to a PDF Blob, one image per page at the page's paper size.
 * `vars` fills the merge fields for one recipient.
 */
export const designToPdf = async (design, vars, { onProgress } = {}) => {
  ensureFonts();
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const size = pageSize(design);

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  Object.assign(host.style, { position: 'fixed', left: '-20000px', top: '0', pointerEvents: 'none', zIndex: '-1' });
  document.body.appendChild(host);
  const root = createRoot(host);

  try {
    flushSync(() => {
      root.render(
        <div>
          {design.pages.map((page) => (
            <StaticPage key={page.id} design={design} page={page} vars={vars} className="doc-pdf-page" />
          ))}
        </div>,
      );
    });
    if (document.fonts?.ready) await document.fonts.ready;
    await waitForImages(host);

    const orientation = size.landscape ? 'landscape' : 'portrait';
    const pdf = new jsPDF({ orientation, unit: 'mm', format: [size.mmW, size.mmH], compress: true });
    const nodes = [...host.querySelectorAll('.doc-pdf-page')];
    for (let i = 0; i < nodes.length; i++) {
      onProgress?.(i + 1, nodes.length);
      const canvas = await html2canvas(nodes[i], {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: size.width,
        height: size.height,
        windowWidth: size.width,
      });
      if (i > 0) pdf.addPage([size.mmW, size.mmH], orientation);
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, size.mmW, size.mmH, undefined, 'FAST');
    }
    return pdf.output('blob');
  } finally {
    root.unmount();
    host.remove();
  }
};

export const downloadBlob = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileName(name)}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

export const downloadDesignPdf = async (design, vars, name, opts) => {
  const blob = await designToPdf(design, vars, opts);
  downloadBlob(blob, name);
};
