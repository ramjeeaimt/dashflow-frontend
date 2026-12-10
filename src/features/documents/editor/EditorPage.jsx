import React, { useLayoutEffect, useRef, useState } from 'react';
import { ElementContent, elementBoxStyle, textStyle } from '../components/PageView';
import { pageSize } from '../lib/design';
import { sanitizeHtml } from '../lib/sanitize';
import { patchElements, snapBox, updateElements } from './ops';

const HANDLES = {
  all: ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'],
  sides: ['w', 'e'],
};
const HANDLE_POS = {
  nw: { left: 0, top: 0, cursor: 'nwse-resize' },
  n: { left: '50%', top: 0, cursor: 'ns-resize' },
  ne: { left: '100%', top: 0, cursor: 'nesw-resize' },
  e: { left: '100%', top: '50%', cursor: 'ew-resize' },
  se: { left: '100%', top: '100%', cursor: 'nwse-resize' },
  s: { left: '50%', top: '100%', cursor: 'ns-resize' },
  sw: { left: 0, top: '100%', cursor: 'nesw-resize' },
  w: { left: 0, top: '50%', cursor: 'ew-resize' },
};
const MIN = 8;

/** Place the caret where the user double-clicked, else at the end. */
const placeCaret = (node, point) => {
  const sel = window.getSelection();
  if (!sel) return;
  let range = null;
  if (point) {
    if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(point.x, point.y);
    else if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(point.x, point.y);
      if (pos) {
        range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
      }
    }
    if (range && !node.contains(range.startContainer)) range = null;
  }
  if (!range) {
    range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
  }
  sel.removeAllRanges();
  sel.addRange(range);
};

const TextEditable = ({ el, caretPoint, onCommit }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const node = ref.current;
    node.innerHTML = sanitizeHtml(el.html);
    node.focus({ preventScroll: true });
    placeCaret(node, caretPoint);
    // only on entering edit mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={ref}
      data-text-editor={el.id}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      className="doc-rich"
      style={textStyle(el)}
      onBlur={() => onCommit(el.id, ref.current.innerHTML, ref.current.offsetHeight)}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') {
          e.preventDefault();
          ref.current.blur();
        }
      }}
      onPaste={(e) => {
        // Paste as plain text so outside formatting can't break the layout
        e.preventDefault();
        const text = e.clipboardData.getData('text/plain');
        document.execCommand('insertText', false, text);
      }}
    />
  );
};

/**
 * One editable page. Coordinates are page units (CSS px at 1:1); the page is
 * drawn at `zoom` with a CSS transform, so pointer deltas are divided by zoom.
 */
const EditorPage = ({
  design,
  page,
  zoom,
  vars,
  selectedIds,
  editing,
  registry,
  history,
  onSelect,
  onStartEdit,
  onCommitText,
  onActivate,
  onDropImages,
}) => {
  const { width: W, height: H } = pageSize(design);
  const innerRef = useRef(null);
  const [guides, setGuides] = useState({});
  const [marquee, setMarquee] = useState(null);
  const selected = new Set(selectedIds);

  const measure = (el) => {
    const node = registry.current.get(el.id);
    return {
      w: node?.offsetWidth || el.w,
      h: el.type === 'text' ? node?.offsetHeight || el.h : el.h,
    };
  };

  const pagePoint = (clientX, clientY) => {
    const r = innerRef.current.getBoundingClientRect();
    return { x: (clientX - r.left) / zoom, y: (clientY - r.top) / zoom };
  };

  const track = (onMove, onUp) => {
    const move = (ev) => onMove(ev);
    const up = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      onUp?.(ev);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  // ── move ──
  const onElementPointerDown = (e, el) => {
    if (e.button !== 0 || editing?.id === el.id) return;
    e.stopPropagation();
    onActivate(page.id);

    let ids = selectedIds;
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      ids = selected.has(el.id) ? ids.filter((i) => i !== el.id) : [...ids, el.id];
      onSelect(page.id, ids);
      return;
    }
    if (!selected.has(el.id)) ids = [el.id];
    onSelect(page.id, ids);
    if (el.locked) return;

    const movers = page.elements.filter((x) => ids.includes(x.id) && !x.locked);
    const startPos = Object.fromEntries(movers.map((m) => [m.id, { x: m.x, y: m.y }]));
    const size = measure(el);
    const others = page.elements.filter((x) => !ids.includes(x.id)).map((o) => ({ x: o.x, y: o.y, ...measure(o) }));
    const sx = e.clientX;
    const sy = e.clientY;
    let started = false;

    track(
      (ev) => {
        if (!started) {
          if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 3) return;
          started = true;
          history.begin();
        }
        const dx = (ev.clientX - sx) / zoom;
        const dy = (ev.clientY - sy) / zoom;
        const p0 = startPos[el.id];
        const snap = ev.altKey
          ? { dx: 0, dy: 0, guides: {} }
          : snapBox({ x: p0.x + dx, y: p0.y + dy, w: size.w, h: size.h }, others, W, H, 6 / zoom);
        setGuides(snap.guides);
        const fx = dx + snap.dx;
        const fy = dy + snap.dy;
        history.set((d) =>
          updateElements(d, page.id, Object.keys(startPos), (m) => ({
            ...m,
            x: Math.round(startPos[m.id].x + fx),
            y: Math.round(startPos[m.id].y + fy),
          })),
        );
      },
      () => {
        if (started) history.end();
        setGuides({});
      },
    );
  };

  // ── resize ──
  const onHandlePointerDown = (e, el, dir) => {
    e.stopPropagation();
    e.preventDefault();
    const m = measure(el);
    const start = { x: el.x, y: el.y, w: m.w, h: m.h };
    const ratio = start.w / Math.max(1, start.h);
    const sx = e.clientX;
    const sy = e.clientY;
    history.begin();
    track(
      (ev) => {
        const dx = (ev.clientX - sx) / zoom;
        const dy = (ev.clientY - sy) / zoom;
        let { x, y, w, h } = start;
        if (dir.includes('e')) w = start.w + dx;
        if (dir.includes('w')) w = start.w - dx;
        if (dir.includes('s')) h = start.h + dy;
        if (dir.includes('n')) h = start.h - dy;
        const corner = dir.length === 2;
        if (corner && (ev.shiftKey || el.type === 'image')) h = w / ratio;
        w = Math.max(MIN, w);
        h = Math.max(MIN, h);
        if (dir.includes('w')) x = start.x + start.w - w;
        if (dir.includes('n')) y = start.y + start.h - h;
        history.set((d) =>
          patchElements(d, page.id, [el.id], (cur) => ({
            x: Math.round(x),
            y: Math.round(y),
            w: Math.round(w),
            h: cur.type === 'text' || cur.type === 'line' ? cur.h : Math.round(h),
          })),
        );
      },
      () => history.end(),
    );
  };

  // ── marquee select on empty page area ──
  const onPagePointerDown = (e) => {
    if (e.button !== 0 || e.target !== innerRef.current) return;
    onActivate(page.id);
    onSelect(page.id, []);
    const a = pagePoint(e.clientX, e.clientY);
    track(
      (ev) => {
        const b = pagePoint(ev.clientX, ev.clientY);
        const r = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
        if (r.w < 3 && r.h < 3) return;
        setMarquee(r);
        const hit = page.elements
          .filter((el) => {
            const s = measure(el);
            return el.x < r.x + r.w && el.x + s.w > r.x && el.y < r.y + r.h && el.y + s.h > r.y;
          })
          .map((el) => el.id);
        onSelect(page.id, hit);
      },
      () => setMarquee(null),
    );
  };

  const onDrop = (e) => {
    const files = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    e.preventDefault();
    onDropImages(page.id, files, pagePoint(e.clientX, e.clientY));
  };

  const handleSize = 10 / zoom;
  const stroke = 1.5 / zoom;

  return (
    <div style={{ width: W * zoom, height: H * zoom }} className="doc-page relative bg-white">
      <div
        ref={innerRef}
        onPointerDown={onPagePointerDown}
        onDragOver={(e) => {
          if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault();
        }}
        onDrop={onDrop}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: W,
          height: H,
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
          overflow: 'hidden',
          background: page.background || design.page?.background || '#ffffff',
          touchAction: 'none',
        }}
      >
        {page.elements.map((el) => {
          const isSel = selected.has(el.id);
          const isEditing = editing?.id === el.id;
          const handles = isSel && selectedIds.length === 1 && !el.locked && !isEditing
            ? el.type === 'text' || el.type === 'line' ? HANDLES.sides : HANDLES.all
            : [];
          return (
            <div
              key={el.id}
              ref={(node) => {
                if (node) registry.current.set(el.id, node);
                else registry.current.delete(el.id);
              }}
              data-el-id={el.id}
              onPointerDown={(e) => onElementPointerDown(e, el)}
              onDoubleClick={(e) => {
                if (el.type === 'text' && !el.locked) onStartEdit(page.id, el.id, { x: e.clientX, y: e.clientY });
              }}
              className={`group ${el.locked ? '' : isEditing ? '' : 'cursor-move'}`}
              style={elementBoxStyle(el)}
            >
              {isEditing ? (
                <TextEditable el={el} caretPoint={editing.point} onCommit={(id, html, h) => onCommitText(page.id, id, html, h)} />
              ) : (
                <ElementContent el={el} vars={vars} editorHints />
              )}
              {/* hover / selection outline */}
              <div
                className={`pointer-events-none absolute inset-0 ${isSel || isEditing ? '' : 'opacity-0 group-hover:opacity-100'}`}
                style={{
                  outline: `${stroke}px ${isEditing ? 'dashed' : 'solid'} ${isSel || isEditing ? '#2563eb' : 'rgba(37,99,235,0.45)'}`,
                  outlineOffset: stroke,
                }}
              />
              {el.locked && isSel && (
                <div className="pointer-events-none absolute" style={{ right: -stroke, top: -18 / zoom, fontSize: 11 / zoom, lineHeight: 1 }}>
                  🔒
                </div>
              )}
              {handles.map((dir) => (
                <div
                  key={dir}
                  onPointerDown={(e) => onHandlePointerDown(e, el, dir)}
                  style={{
                    position: 'absolute',
                    ...HANDLE_POS[dir],
                    width: handleSize,
                    height: dir === 'e' || dir === 'w' ? handleSize * 2 : handleSize,
                    transform: 'translate(-50%, -50%)',
                    background: '#ffffff',
                    border: `${stroke}px solid #2563eb`,
                    borderRadius: 3 / zoom,
                    cursor: HANDLE_POS[dir].cursor,
                    zIndex: 2,
                  }}
                />
              ))}
            </div>
          );
        })}

        {guides.x != null && (
          <div className="pointer-events-none absolute top-0 bottom-0" style={{ left: guides.x, width: 0, borderLeft: `${1 / zoom}px solid #ec4899` }} />
        )}
        {guides.y != null && (
          <div className="pointer-events-none absolute left-0 right-0" style={{ top: guides.y, height: 0, borderTop: `${1 / zoom}px solid #ec4899` }} />
        )}
        {marquee && (
          <div
            className="pointer-events-none absolute"
            style={{
              left: marquee.x,
              top: marquee.y,
              width: marquee.w,
              height: marquee.h,
              border: `${1 / zoom}px solid #2563eb`,
              background: 'rgba(37,99,235,0.08)',
            }}
          />
        )}
      </div>
    </div>
  );
};

export default EditorPage;
