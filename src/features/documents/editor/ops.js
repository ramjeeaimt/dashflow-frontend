import { cloneElement, clonePage, pageSize, uid } from '../lib/design';

// Pure design updates. Each returns a new design object (or the same one when
// nothing changed) so history and React see a clean change.

export const mapPage = (design, pageId, fn) => ({
  ...design,
  pages: design.pages.map((p) => (p.id === pageId ? fn(p) : p)),
});

export const updateElements = (design, pageId, ids, fn) => {
  const set = new Set(ids);
  return mapPage(design, pageId, (p) => ({
    ...p,
    elements: p.elements.map((e) => (set.has(e.id) ? fn(e) : e)),
  }));
};

export const patchElements = (design, pageId, ids, patch) =>
  updateElements(design, pageId, ids, (e) => ({ ...e, ...(typeof patch === 'function' ? patch(e) : patch) }));

export const patchStyle = (design, pageId, ids, stylePatch) =>
  updateElements(design, pageId, ids, (e) => (e.type === 'text' ? { ...e, style: { ...e.style, ...stylePatch } } : e));

export const addElements = (design, pageId, elements) =>
  mapPage(design, pageId, (p) => ({ ...p, elements: [...p.elements, ...elements] }));

export const removeElements = (design, pageId, ids) => {
  const set = new Set(ids);
  return mapPage(design, pageId, (p) => ({ ...p, elements: p.elements.filter((e) => !set.has(e.id) || e.locked) }));
};

export const duplicateElements = (design, pageId, ids, offset = 16) => {
  const page = design.pages.find((p) => p.id === pageId);
  if (!page) return { design, ids: [] };
  const copies = page.elements.filter((e) => ids.includes(e.id)).map((e) => ({ ...cloneElement(e, offset, offset), locked: false }));
  return { design: addElements(design, pageId, copies), ids: copies.map((c) => c.id) };
};

/** Layer order: 'front' | 'back' | 'forward' | 'backward' */
export const reorder = (design, pageId, ids, where) =>
  mapPage(design, pageId, (p) => {
    const set = new Set(ids);
    const els = [...p.elements];
    if (where === 'front') return { ...p, elements: [...els.filter((e) => !set.has(e.id)), ...els.filter((e) => set.has(e.id))] };
    if (where === 'back') return { ...p, elements: [...els.filter((e) => set.has(e.id)), ...els.filter((e) => !set.has(e.id))] };
    if (where === 'forward') {
      for (let i = els.length - 2; i >= 0; i--) {
        if (set.has(els[i].id) && !set.has(els[i + 1].id)) [els[i], els[i + 1]] = [els[i + 1], els[i]];
      }
    } else if (where === 'backward') {
      for (let i = 1; i < els.length; i++) {
        if (set.has(els[i].id) && !set.has(els[i - 1].id)) [els[i], els[i - 1]] = [els[i - 1], els[i]];
      }
    }
    return { ...p, elements: els };
  });

/** Align elements to the page. `measure(el)` gives the live {w, h} (text height is content-driven). */
export const alignToPage = (design, pageId, ids, how, measure) => {
  const { width: W, height: H } = pageSize(design);
  return updateElements(design, pageId, ids, (e) => {
    if (e.locked) return e;
    const { w, h } = measure(e);
    switch (how) {
      case 'left': return { ...e, x: 0 };
      case 'center': return { ...e, x: Math.round((W - w) / 2) };
      case 'right': return { ...e, x: Math.round(W - w) };
      case 'top': return { ...e, y: 0 };
      case 'middle': return { ...e, y: Math.round((H - h) / 2) };
      case 'bottom': return { ...e, y: Math.round(H - h) };
      default: return e;
    }
  });
};

// ── Pages ────────────────────────────────────────────────────────────────

export const addPage = (design, afterPageId) => {
  const page = { id: uid(), elements: [] };
  const i = design.pages.findIndex((p) => p.id === afterPageId);
  const pages = [...design.pages];
  pages.splice(i < 0 ? pages.length : i + 1, 0, page);
  return { design: { ...design, pages }, pageId: page.id };
};

export const duplicatePage = (design, pageId) => {
  const i = design.pages.findIndex((p) => p.id === pageId);
  if (i < 0) return { design, pageId };
  const copy = clonePage(design.pages[i]);
  const pages = [...design.pages];
  pages.splice(i + 1, 0, copy);
  return { design: { ...design, pages }, pageId: copy.id };
};

export const deletePage = (design, pageId) => {
  if (design.pages.length <= 1) return design;
  return { ...design, pages: design.pages.filter((p) => p.id !== pageId) };
};

export const movePage = (design, pageId, delta) => {
  const i = design.pages.findIndex((p) => p.id === pageId);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= design.pages.length) return design;
  const pages = [...design.pages];
  [pages[i], pages[j]] = [pages[j], pages[i]];
  return { ...design, pages };
};

/** Change paper size/orientation, keeping elements inside the new page. */
export const setPageFormat = (design, patch) => {
  const next = { ...design, page: { ...design.page, ...patch } };
  const { width: W, height: H } = pageSize(next);
  return {
    ...next,
    pages: next.pages.map((p) => ({
      ...p,
      elements: p.elements.map((e) => ({
        ...e,
        x: Math.max(0, Math.min(e.x, W - Math.min(e.w, W))),
        y: Math.max(0, Math.min(e.y, H - 20)),
        w: Math.min(e.w, W),
      })),
    })),
  };
};

// ── Snapping ─────────────────────────────────────────────────────────────

/**
 * Snap a moving box to the page edges/centre and to other elements' edges and
 * centres. Returns the extra offset to apply and the guide lines to draw.
 */
export const snapBox = (box, others, W, H, threshold) => {
  const xs = [0, W / 2, W];
  const ys = [0, H / 2, H];
  others.forEach((o) => {
    xs.push(o.x, o.x + o.w / 2, o.x + o.w);
    ys.push(o.y, o.y + o.h / 2, o.y + o.h);
  });
  const best = (edges, targets) => {
    let d = 0;
    let at = null;
    let min = threshold;
    edges.forEach((edge) =>
      targets.forEach((t) => {
        const diff = t - edge;
        if (Math.abs(diff) < min) {
          min = Math.abs(diff);
          d = diff;
          at = t;
        }
      }),
    );
    return { d, at };
  };
  const bx = best([box.x, box.x + box.w / 2, box.x + box.w], xs);
  const by = best([box.y, box.y + box.h / 2, box.y + box.h], ys);
  return { dx: bx.d, dy: by.d, guides: { x: bx.at, y: by.at } };
};
