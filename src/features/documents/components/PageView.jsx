import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fontCss } from '../constants';
import { pageSize, resolveText } from '../lib/design';
import { safeImageSrc, sanitizeHtml } from '../lib/sanitize';
import '../documents.css';

/** Absolute box for an element on the page. Text grows with its content. */
export const elementBoxStyle = (el) => ({
  position: 'absolute',
  left: el.x,
  top: el.y,
  width: Math.max(1, el.w),
  height: el.type === 'text' ? 'auto' : Math.max(1, el.h),
  transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
  transformOrigin: 'center center',
  opacity: el.opacity ?? 1,
});

export const textStyle = (el) => {
  const s = el.style || {};
  return {
    fontFamily: fontCss(s.fontFamily),
    fontSize: s.fontSize || 14,
    fontWeight: s.fontWeight || 400,
    fontStyle: s.italic ? 'italic' : 'normal',
    textDecoration: s.underline ? 'underline' : 'none',
    color: s.color || '#1e293b',
    textAlign: s.align || 'left',
    lineHeight: s.lineHeight || 1.5,
    letterSpacing: s.letterSpacing ? `${s.letterSpacing}px` : undefined,
    textTransform: s.uppercase ? 'uppercase' : 'none',
    background: el.background || 'transparent',
    padding: el.padding || 0,
    borderRadius: el.radius || 0,
    minHeight: 8,
  };
};

/** The visual part of an element, shared by the editor, viewer and PDF export. */
export const ElementContent = ({ el, vars, editorHints = false }) => {
  if (el.type === 'text') {
    return (
      <div
        className="doc-rich"
        style={textStyle(el)}
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(resolveText(el.html, vars)) }}
      />
    );
  }
  if (el.type === 'image') {
    const src = safeImageSrc(el.bind ? vars?.[el.bind] || el.src : el.src);
    if (!src) {
      return editorHints ? (
        <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-400 border border-dashed border-slate-300 bg-slate-50 text-center px-1" style={{ borderRadius: el.radius || 0 }}>
          {el.bind === 'company_logo' ? 'Company logo' : el.bind === 'company_signature' ? 'Signature' : 'No image'}
        </div>
      ) : null;
    }
    // A background image (not <img>) so html2canvas honours cover/contain in PDFs
    return (
      <div
        role="img"
        style={{
          width: '100%',
          height: '100%',
          backgroundImage: `url("${src.replace(/"/g, '%22')}")`,
          backgroundSize: el.fit === 'cover' ? 'cover' : 'contain',
          backgroundPosition: el.anchor === 'left' ? 'left center' : el.anchor === 'right' ? 'right center' : 'center',
          backgroundRepeat: 'no-repeat',
          borderRadius: el.radius || 0,
          border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor || '#e2e8f0'}` : 'none',
          boxSizing: 'border-box',
        }}
      />
    );
  }
  if (el.type === 'shape') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          background: el.fill || 'transparent',
          border: el.strokeWidth ? `${el.strokeWidth}px solid ${el.stroke || '#0f172a'}` : 'none',
          borderRadius: el.shape === 'ellipse' ? '50%' : el.radius || 0,
          boxSizing: 'border-box',
        }}
      />
    );
  }
  if (el.type === 'line') {
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center' }}>
        <div style={{ width: '100%', borderTop: `${el.thickness || 1}px ${el.dash || 'solid'} ${el.color || '#cbd5e1'}` }} />
      </div>
    );
  }
  return null;
};

/** One page at 1:1 scale, no interaction. */
export const StaticPage = React.forwardRef(({ design, page, vars, className = '', style }, ref) => {
  const size = pageSize(design);
  return (
    <div
      ref={ref}
      className={className}
      style={{
        position: 'relative',
        width: size.width,
        height: size.height,
        overflow: 'hidden',
        background: page.background || design.page?.background || '#ffffff',
        ...style,
      }}
    >
      {(page.elements || []).map((el) => (
        <div key={el.id} style={elementBoxStyle(el)}>
          <ElementContent el={el} vars={vars} />
        </div>
      ))}
    </div>
  );
});
StaticPage.displayName = 'StaticPage';

/** Tracks an element's width (for scaling pages to fit). */
export const useWidth = () => {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (ref.current) setWidth(ref.current.clientWidth);
  }, []);
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
};

/** A page scaled down to `width` px. */
export const ScaledPage = ({ design, page, vars, width, className = '' }) => {
  const size = pageSize(design);
  const scale = width > 0 ? width / size.width : 0;
  return (
    <div className={className} style={{ width, height: size.height * scale, overflow: 'hidden', position: 'relative' }}>
      {scale > 0 && (
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: size.width, height: size.height }}>
          <StaticPage design={design} page={page} vars={vars} />
        </div>
      )}
    </div>
  );
};

/** First page as a thumbnail that fills its container's width. */
export const DocumentThumbnail = ({ design, vars, className = '' }) => {
  const [ref, width] = useWidth();
  const page = design?.pages?.[0];
  return (
    <div ref={ref} className={className}>
      {page && width > 0 && <ScaledPage design={design} page={page} vars={vars} width={width} />}
    </div>
  );
};

/** Every page, stacked and scaled to fit the container (max 1:1). */
export const DocumentViewer = ({ design, vars, maxWidth, gap = 16 }) => {
  const [ref, width] = useWidth();
  const size = pageSize(design);
  const w = Math.min(width, maxWidth || size.width);
  return (
    <div ref={ref} className="w-full flex flex-col items-center" style={{ gap }}>
      {w > 0 &&
        (design?.pages || []).map((page) => (
          <ScaledPage key={page.id} design={design} page={page} vars={vars} width={w} className="doc-page bg-white" />
        ))}
    </div>
  );
};
