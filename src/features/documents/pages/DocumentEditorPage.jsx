import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import Icon from '../../../components/AppIcon';
import uploadService from '../../upload/uploadService';
import documentsService, { apiErrorMessage } from '../../../services/documents.service';
import { CATEGORIES } from '../constants';
import {
  companyVariables,
  employeeVariables,
  ensureFonts,
  makeImage,
  makeText,
  normalizeDesign,
  pageSize,
  sampleVariables,
  usedVariables,
  cloneElement,
} from '../lib/design';
import { htmlToText, sanitizeHtml } from '../lib/sanitize';
import { downloadDesignPdf } from '../lib/exportPdf';
import useDesignHistory from '../editor/useDesignHistory';
import EditorPage from '../editor/EditorPage';
import LeftPanel from '../editor/LeftPanel';
import PropertiesPanel from '../editor/PropertiesPanel';
import {
  addElements,
  addPage,
  alignToPage,
  deletePage,
  duplicateElements,
  duplicatePage,
  mapPage,
  movePage,
  patchElements,
  patchStyle,
  removeElements,
  reorder,
  setPageFormat,
  updateElements,
} from '../editor/ops';
import Modal, { Btn } from '../components/Modal';
import { DocumentViewer } from '../components/PageView';
import SendDocumentModal from '../components/SendDocumentModal';
import PublishModal from '../components/PublishModal';

const COMPANY_KEYS = new Set(['company_name', 'company_address', 'company_email', 'company_phone', 'company_website', 'today']);

const isTypingTarget = (t) =>
  t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

const loadImageSize = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 300, h: img.naturalHeight || 200 });
    img.onerror = () => resolve({ w: 300, h: 200 });
    img.src = src;
  });

const fitBox = ({ w, h }, max = 320) => {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * s), h: Math.round(h * s) };
};

const SaveStatus = ({ state }) => {
  const map = {
    saved: { icon: 'CheckCircle2', text: 'Saved', cls: 'text-muted-foreground' },
    dirty: { icon: 'Clock', text: 'Unsaved changes', cls: 'text-muted-foreground' },
    saving: { icon: 'Loader2', text: 'Saving…', cls: 'text-muted-foreground', spin: true },
    error: { icon: 'AlertTriangle', text: 'Not saved', cls: 'text-destructive' },
  };
  const s = map[state] || map.saved;
  return (
    <span className={`hidden md:inline-flex items-center gap-1 text-xs ${s.cls}`} aria-live="polite">
      <Icon name={s.icon} size={13} className={s.spin ? 'animate-spin' : ''} /> {s.text}
    </span>
  );
};

const ToolbarButton = ({ icon, label, onClick, disabled, active }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    disabled={disabled}
    className={`h-8 w-8 inline-flex items-center justify-center rounded-md transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
      active ? 'bg-primary/10 text-primary' : 'text-foreground hover:bg-muted'
    }`}
  >
    <Icon name={icon} size={17} />
  </button>
);

const DocumentEditorPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const forEmployeeId = searchParams.get('for');

  const history = useDesignHistory(null);
  const { design } = history;

  const [doc, setDoc] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [meta, setMeta] = useState({ title: '', category: 'other', isTemplate: false });
  const [metaVersion, setMetaVersion] = useState(0);
  const [saveState, setSaveState] = useState('saved');

  const [selection, setSelection] = useState({ pageId: null, ids: [] });
  const [editing, setEditing] = useState(null); // { pageId, id, point }
  const [activePageId, setActivePageId] = useState(null);
  const [zoom, setZoom] = useState(0.75);
  const [autoFit, setAutoFit] = useState(true);
  const [leftTab, setLeftTab] = useState('text');
  const [showData, setShowData] = useState(false);
  const [modal, setModal] = useState(null); // 'send' | 'download' | 'preview' | 'publish'
  const [people, setPeople] = useState(null);
  const [savedTemplates, setSavedTemplates] = useState([]);
  const [uploads, setUploads] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const registry = useRef(new Map());
  const clipboard = useRef(null);
  const scrollRef = useRef(null);
  const replaceInput = useRef(null);
  const savedMark = useRef({ v: 0, m: 0 });
  const saving = useRef(null);
  const latest = useRef({});
  latest.current = { design, meta, version: history.version, metaVersion };

  // ── load ──
  useEffect(() => {
    ensureFonts();
    let alive = true;
    documentsService
      .getById(id)
      .then((d) => {
        if (!alive) return;
        const nd = normalizeDesign(d.design);
        setDoc(d);
        setMeta({ title: d.title, category: d.category, isTemplate: !!d.isTemplate });
        history.reset(nd);
        setActivePageId(nd.pages[0]?.id);
        savedMark.current = { v: 0, m: 0 };
        setLeftTab(nd.pages.some((p) => p.elements.length) ? 'text' : 'templates');
      })
      .catch((err) => alive && setLoadError(apiErrorMessage(err, 'Could not open this document')));
    documentsService.recipients().then((p) => alive && setPeople(p)).catch(() => {});
    documentsService
      .getAll({ templates: 'true' })
      .then((t) => alive && setSavedTemplates(t.filter((x) => x.id !== id)))
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // ── saving ──
  const save = useCallback(async () => {
    if (saving.current) return saving.current;
    const run = (async () => {
      const { design: d, meta: m, version, metaVersion: mv } = latest.current;
      if (!d) return;
      if (version === savedMark.current.v && mv === savedMark.current.m) {
        setSaveState('saved');
        return;
      }
      if (!m.title.trim()) {
        setSaveState('error');
        return;
      }
      setSaveState('saving');
      try {
        const updated = await documentsService.update(id, { design: d, title: m.title.trim(), category: m.category, isTemplate: m.isTemplate });
        savedMark.current = { v: version, m: mv };
        setDoc((prev) => ({ ...prev, ...updated, design: undefined }));
        const cur = latest.current;
        setSaveState(cur.version === version && cur.metaVersion === mv ? 'saved' : 'dirty');
      } catch (err) {
        setSaveState('error');
        toast.error(apiErrorMessage(err, 'Could not save'), { id: 'doc-save' });
        throw err;
      }
    })();
    saving.current = run;
    try {
      await run;
    } finally {
      saving.current = null;
    }
    // Changes made while saving get their own save
    const cur = latest.current;
    if (cur.version !== savedMark.current.v || cur.metaVersion !== savedMark.current.m) return save();
    return undefined;
  }, [id]);

  const dirty = !!design && (history.version !== savedMark.current.v || metaVersion !== savedMark.current.m);

  useEffect(() => {
    if (!dirty) return undefined;
    setSaveState((s) => (s === 'saving' ? s : 'dirty'));
    const t = setTimeout(() => save().catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [history.version, metaVersion, dirty, save]);

  useEffect(() => {
    const warn = (e) => {
      if (latest.current.version !== savedMark.current.v || latest.current.metaVersion !== savedMark.current.m) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const flushSave = useCallback(async () => {
    // Finish any text being edited so it is part of the save
    if (document.activeElement?.isContentEditable) document.activeElement.blur();
    await new Promise((r) => setTimeout(r, 0));
    await save();
  }, [save]);

  const setMetaField = (patch) => {
    setMeta((m) => ({ ...m, ...patch }));
    setMetaVersion((v) => v + 1);
  };

  // ── derived ──
  const size = design ? pageSize(design) : { width: 794, height: 1123 };
  const company = people?.company || null;
  const forEmployee = forEmployeeId ? people?.employees?.find((e) => e.id === forEmployeeId) : null;
  const imageVars = useMemo(() => {
    const v = companyVariables(company);
    return { company_logo: v.company_logo, company_signature: v.company_signature };
  }, [company]);
  const dataVars = useMemo(
    () => (forEmployee ? employeeVariables(company, forEmployee) : sampleVariables(company)),
    [company, forEmployee],
  );
  const canvasVars = showData ? dataVars : imageVars;

  const activePage = design?.pages.find((p) => p.id === activePageId) || design?.pages[0];
  const selPage = design?.pages.find((p) => p.id === selection.pageId);
  const selectedEls = selPage ? selPage.elements.filter((e) => selection.ids.includes(e.id)) : [];
  const selPageIndex = design?.pages.findIndex((p) => p.id === (selPage || activePage)?.id) ?? 0;

  const recipientFields = useMemo(
    () => (design ? [...usedVariables(design)].filter((k) => !COMPANY_KEYS.has(k)) : []),
    [design],
  );

  const measure = useCallback((el) => {
    const node = registry.current.get(el.id);
    return { w: node?.offsetWidth || el.w, h: el.type === 'text' ? node?.offsetHeight || el.h : el.h };
  }, []);

  // ── zoom to fit ──
  useLayoutEffect(() => {
    if (!autoFit || !scrollRef.current) return undefined;
    const fit = () => {
      const w = scrollRef.current?.clientWidth || 800;
      setZoom(Math.max(0.25, Math.min(1.25, (w - 96) / size.width)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(scrollRef.current);
    return () => ro.disconnect();
  }, [autoFit, size.width, !!design]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomBy = (f) => {
    setAutoFit(false);
    setZoom((z) => Math.max(0.25, Math.min(3, Math.round(z * f * 100) / 100)));
  };

  // ── selection helpers ──
  const select = useCallback((pageId, ids) => {
    setSelection({ pageId, ids });
    setEditing((e) => (e && !ids.includes(e.id) ? null : e));
  }, []);
  const clearSelection = () => {
    if (document.activeElement?.isContentEditable) document.activeElement.blur();
    setEditing(null);
    setSelection({ pageId: null, ids: [] });
  };

  // ── element actions ──
  const addToPage = useCallback(
    (els, { keepPosition = false, at } = {}) => {
      if (!design || !els.length) return;
      const page = activePage || design.pages[0];
      let placed = els;
      if (!keepPosition) {
        const minX = Math.min(...els.map((e) => e.x));
        const minY = Math.min(...els.map((e) => e.y));
        const maxX = Math.max(...els.map((e) => e.x + e.w));
        const maxY = Math.max(...els.map((e) => e.y + (e.type === 'text' ? 40 : e.h)));
        const bw = maxX - minX;
        const bh = maxY - minY;
        const cx = at ? at.x - bw / 2 : (size.width - bw) / 2;
        // Stagger repeated adds so new items don't stack exactly
        const stagger = (page.elements.length % 6) * 12;
        const cy = at ? at.y - bh / 2 : Math.max(40, size.height * 0.3 - bh / 2) + stagger;
        placed = els.map((e) => ({ ...e, x: Math.round(e.x - minX + cx), y: Math.round(e.y - minY + cy) }));
      }
      history.set((d) => addElements(d, page.id, placed));
      setSelection({ pageId: page.id, ids: placed.map((e) => e.id) });
      setEditing(null);
    },
    [design, activePage, size.width, size.height, history],
  );

  const patchSelected = (patch) => selPage && history.set((d) => patchElements(d, selPage.id, selection.ids, patch));
  const styleSelected = (patch) => selPage && history.set((d) => patchStyle(d, selPage.id, selection.ids, patch));

  const deleteSelected = () => {
    if (!selPage || !selection.ids.length) return;
    history.set((d) => removeElements(d, selPage.id, selection.ids));
    setSelection({ pageId: selPage.id, ids: selectedEls.filter((e) => e.locked).map((e) => e.id) });
    setEditing(null);
  };

  const duplicateSelected = () => {
    if (!selPage || !selection.ids.length) return;
    let newIds = [];
    history.set((d) => {
      const r = duplicateElements(d, selPage.id, selection.ids);
      newIds = r.ids;
      return r.design;
    });
    setTimeout(() => setSelection({ pageId: selPage.id, ids: newIds }), 0);
  };

  const toggleLock = () => {
    const lock = !selectedEls.some((e) => e.locked);
    history.set((d) => patchElements(d, selPage.id, selection.ids, { locked: lock }));
  };

  const commitText = (pageId, elId, html, height) => {
    const clean = sanitizeHtml(html);
    if (!htmlToText(clean)) {
      history.set((d) => removeElements(d, pageId, [elId]));
      setSelection({ pageId, ids: [] });
    } else {
      history.set((d) =>
        updateElements(d, pageId, [elId], (e) => (e.html === clean && e.h === Math.round(height) ? e : { ...e, html: clean, h: Math.round(height) })),
      );
    }
    setEditing((e) => (e?.id === elId ? null : e));
  };

  const insertVariable = (key) => {
    const token = `{{${key}}}`;
    if (editing && document.activeElement?.dataset?.textEditor === editing.id) {
      document.execCommand('insertText', false, token);
      return;
    }
    const single = selectedEls.length === 1 ? selectedEls[0] : null;
    if (single?.type === 'text') {
      history.set((d) => patchElements(d, selPage.id, [single.id], (e) => ({ html: `${e.html} ${token}` })));
      return;
    }
    addToPage([makeText({ w: 260, html: token })]);
  };

  const applyTemplate = (tplDesign, title, category) => {
    const hasContent = design?.pages.some((p) => p.elements.length);
    if (hasContent && !window.confirm(`Replace the current design with “${title}”? You can undo this.`)) return;
    const nd = normalizeDesign(JSON.parse(JSON.stringify(tplDesign)));
    history.set(nd);
    setActivePageId(nd.pages[0].id);
    setSelection({ pageId: null, ids: [] });
    setEditing(null);
    if (/^untitled/i.test(meta.title.trim()) || !meta.title.trim()) setMetaField({ title, ...(category ? { category } : {}) });
  };

  // ── images ──
  const uploadFiles = async (files) => {
    setUploading(true);
    const urls = [];
    try {
      for (const f of files) {
        if (!f.type.startsWith('image/')) continue;
        if (f.size > 8 * 1024 * 1024) {
          toast.error(`${f.name} is larger than 8 MB`);
          continue;
        }
        // eslint-disable-next-line no-await-in-loop
        const res = await uploadService.uploadImage(f);
        const url = res?.url || res?.data?.url;
        if (url) urls.push(url);
      }
      if (urls.length) setUploads((u) => [...urls, ...u.filter((x) => !urls.includes(x))]);
      return urls;
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Upload failed'));
      return urls;
    } finally {
      setUploading(false);
    }
  };

  const addImage = async (src, at) => {
    const box = fitBox(await loadImageSize(src));
    addToPage([makeImage({ src, ...box })], { at });
  };

  const uploadAndAdd = async (files) => {
    const urls = await uploadFiles(files);
    for (const u of urls) await addImage(u); // eslint-disable-line no-await-in-loop
  };

  const onDropImages = async (pageId, files, point) => {
    setActivePageId(pageId);
    const urls = await uploadFiles(files);
    for (let i = 0; i < urls.length; i++) {
      // eslint-disable-next-line no-await-in-loop
      const box = fitBox(await loadImageSize(urls[i]));
      const el = makeImage({ src: urls[i], ...box, x: Math.round(point.x - box.w / 2 + i * 16), y: Math.round(point.y - box.h / 2 + i * 16) });
      history.set((d) => addElements(d, pageId, [el]));
      setSelection({ pageId, ids: [el.id] });
    }
  };

  const replaceImage = async (file) => {
    const target = selectedEls[0];
    if (!target || target.type !== 'image') return;
    const [url] = await uploadFiles([file]);
    if (!url) return;
    const nat = await loadImageSize(url);
    history.set((d) =>
      patchElements(d, selPage.id, [target.id], (e) => ({ src: url, bind: null, h: Math.round((e.w * nat.h) / Math.max(1, nat.w)) })),
    );
  };

  const designImages = useMemo(() => {
    const set = new Set(uploads);
    design?.pages.forEach((p) => p.elements.forEach((e) => e.type === 'image' && e.src && /^https?:/.test(e.src) && set.add(e.src)));
    return [...set];
  }, [design, uploads]);

  // ── pages ──
  const pageAction = (pageId, action) => {
    if (action === 'add') {
      let nid;
      history.set((d) => {
        const r = addPage(d, pageId);
        nid = r.pageId;
        return r.design;
      });
      setTimeout(() => setActivePageId(nid), 0);
    } else if (action === 'duplicate') {
      let nid;
      history.set((d) => {
        const r = duplicatePage(d, pageId);
        nid = r.pageId;
        return r.design;
      });
      setTimeout(() => setActivePageId(nid), 0);
    } else if (action === 'delete') {
      const page = design.pages.find((p) => p.id === pageId);
      if (page?.elements.length && !window.confirm('Delete this page and everything on it? You can undo this.')) return;
      history.set((d) => deletePage(d, pageId));
      if (selection.pageId === pageId) setSelection({ pageId: null, ids: [] });
      if (activePageId === pageId) setActivePageId(design.pages.find((p) => p.id !== pageId)?.id);
    } else if (action === 'up' || action === 'down') {
      history.set((d) => movePage(d, pageId, action === 'up' ? -1 : 1));
    }
  };

  // ── keyboard ──
  useEffect(() => {
    const onKey = (e) => {
      if (modal || isTypingTarget(e.target)) return;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && k === 's') {
        e.preventDefault();
        save().catch(() => {});
        return;
      }
      if (mod && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
        return;
      }
      if (mod && k === 'y') {
        e.preventDefault();
        history.redo();
        return;
      }
      if (mod && (k === '=' || k === '+')) {
        e.preventDefault();
        zoomBy(1.15);
        return;
      }
      if (mod && k === '-') {
        e.preventDefault();
        zoomBy(1 / 1.15);
        return;
      }
      if (mod && k === 'a' && activePage) {
        e.preventDefault();
        setSelection({ pageId: activePage.id, ids: activePage.elements.map((x) => x.id) });
        return;
      }
      if (mod && k === 'v' && clipboard.current?.length) {
        e.preventDefault();
        const els = clipboard.current.map((x) => cloneElement(x, 16, 16));
        clipboard.current = els;
        const page = activePage || design.pages[0];
        history.set((d) => addElements(d, page.id, els));
        setSelection({ pageId: page.id, ids: els.map((x) => x.id) });
        return;
      }
      if (!selection.ids.length || !selPage) {
        if (k === 'escape') clearSelection();
        return;
      }
      if (mod && k === 'c') {
        e.preventDefault();
        clipboard.current = JSON.parse(JSON.stringify(selectedEls));
        return;
      }
      if (mod && k === 'd') {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      if (k === 'delete' || k === 'backspace') {
        e.preventDefault();
        deleteSelected();
        return;
      }
      if (k === 'escape') {
        clearSelection();
        return;
      }
      if (k === 'enter' && selectedEls.length === 1 && selectedEls[0].type === 'text' && !selectedEls[0].locked) {
        e.preventDefault();
        setEditing({ pageId: selPage.id, id: selectedEls[0].id, point: null });
        return;
      }
      const step = e.shiftKey ? 10 : 1;
      const delta = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[k];
      if (delta) {
        e.preventDefault();
        history.set((d) =>
          updateElements(d, selPage.id, selection.ids, (x) => (x.locked ? x : { ...x, x: x.x + delta[0], y: x.y + delta[1] })),
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ── downloads ──
  const download = async () => {
    if (recipientFields.length) {
      setModal('download');
      return;
    }
    setDownloading(true);
    try {
      await downloadDesignPdf(design, companyVariables(company), meta.title || 'document');
    } catch {
      toast.error('Could not create the PDF');
    } finally {
      setDownloading(false);
    }
  };

  const openSend = async () => {
    try {
      await flushSave();
      setModal('send');
    } catch {
      /* save error already shown */
    }
  };

  // ── render ──
  if (loadError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background text-foreground p-6 text-center">
        <Icon name="FileX" size={40} className="text-muted-foreground" />
        <p className="text-sm">{loadError}</p>
        <Btn onClick={() => navigate('/documents')} icon="ChevronLeft">Back to documents</Btn>
      </div>
    );
  }
  if (!design || !doc) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
        <Icon name="Loader2" size={28} className="animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background text-foreground overflow-hidden">
      {/* top bar */}
      <header className="h-14 shrink-0 flex items-center gap-2 px-2 sm:px-3 border-b border-border bg-card">
        <button
          type="button"
          onClick={async () => {
            try {
              await flushSave();
            } catch {
              if (!window.confirm('Your latest changes are not saved. Leave anyway?')) return;
            }
            navigate('/documents');
          }}
          className="h-9 w-9 inline-flex items-center justify-center rounded-md hover:bg-muted"
          aria-label="Back to documents"
          title="Back to documents"
        >
          <Icon name="ChevronLeft" size={20} />
        </button>
        <div className="min-w-0 flex items-center gap-2">
          <input
            value={meta.title}
            onChange={(e) => setMetaField({ title: e.target.value.slice(0, 200) })}
            aria-label="Document title"
            placeholder="Untitled document"
            className="min-w-0 w-40 sm:w-64 h-9 rounded-md bg-transparent px-2 text-sm font-semibold text-foreground hover:bg-muted focus:bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <select
            value={meta.category}
            onChange={(e) => setMetaField({ category: e.target.value })}
            aria-label="Document type"
            className="hidden lg:block h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <SaveStatus state={saveState} />
        </div>

        <div className="ml-auto flex items-center gap-0.5">
          <ToolbarButton icon="Undo2" label="Undo (⌘/Ctrl + Z)" onClick={history.undo} disabled={!history.canUndo} />
          <ToolbarButton icon="Redo2" label="Redo (⌘/Ctrl + Shift + Z)" onClick={history.redo} disabled={!history.canRedo} />
          <span className="mx-1 h-5 w-px bg-border hidden sm:block" />
          <div className="hidden sm:flex items-center">
            <ToolbarButton icon="ZoomOut" label="Zoom out" onClick={() => zoomBy(1 / 1.15)} />
            <button
              type="button"
              onClick={() => setAutoFit(true)}
              title="Fit to screen"
              className={`h-8 px-1.5 rounded-md text-xs tabular-nums hover:bg-muted ${autoFit ? 'text-primary' : 'text-foreground'}`}
            >
              {Math.round(zoom * 100)}%
            </button>
            <ToolbarButton icon="ZoomIn" label="Zoom in" onClick={() => zoomBy(1.15)} />
          </div>
          <span className="mx-1 h-5 w-px bg-border hidden sm:block" />
          <button
            type="button"
            onClick={() => setShowData((v) => !v)}
            title={showData ? 'Showing sample details. Click to show the {{fields}}.' : 'Showing {{fields}}. Click to fill them with sample details.'}
            className={`hidden md:inline-flex h-8 items-center gap-1.5 px-2.5 rounded-md text-xs border ${showData ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border text-foreground hover:bg-muted'}`}
          >
            <Icon name="Braces" size={14} />
            {showData ? (forEmployee ? forEmployee.name : 'Sample data') : 'Fields'}
          </button>
          <ToolbarButton icon="Eye" label="Preview" onClick={() => setModal('preview')} />
          <ToolbarButton
            icon={meta.isTemplate ? 'BookmarkCheck' : 'Bookmark'}
            label={meta.isTemplate ? 'Saved as a template (click to remove)' : 'Save as a template'}
            active={meta.isTemplate}
            onClick={() => {
              setMetaField({ isTemplate: !meta.isTemplate });
              toast.success(meta.isTemplate ? 'Removed from your templates' : 'Added to your templates');
            }}
          />
          <Btn icon="Download" onClick={download} loading={downloading} className="hidden sm:inline-flex h-8 ml-1">
            PDF
          </Btn>
          {meta.category === 'policy' && (
            <Btn icon="Globe" onClick={async () => { await flushSave().catch(() => {}); setModal('publish'); }} className="h-8 ml-1">
              {doc.isPublished ? 'Published' : 'Publish'}
            </Btn>
          )}
          <Btn variant="primary" icon="Send" onClick={openSend} className="h-8 ml-1">
            Send
          </Btn>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex">
        <LeftPanel
          tab={leftTab}
          onTab={setLeftTab}
          pageW={size.width}
          pageH={size.height}
          onAdd={(els, opts) => addToPage(els, opts)}
          onApplyTemplate={applyTemplate}
          savedTemplates={savedTemplates}
          onUpload={uploadAndAdd}
          uploading={uploading}
          images={designImages}
          onAddImage={(src) => addImage(src)}
          onInsertVariable={insertVariable}
          editing={!!editing}
        />

        {/* canvas */}
        <div
          ref={scrollRef}
          className="flex-1 min-w-0 overflow-auto bg-muted/50"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget || e.target.dataset?.canvasBg) clearSelection();
          }}
        >
          <div data-canvas-bg="1" className="min-w-max flex flex-col items-center gap-3 px-12 py-8">
            {forEmployee && (
              <div data-canvas-bg="1" className="w-full max-w-xl rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs text-foreground flex items-center gap-2">
                <Icon name="UserCheck" size={15} className="text-primary" />
                Preparing this for <b>{forEmployee.name}</b>. Turn on “Fields” to see their details filled in, then press Send.
              </div>
            )}
            {design.pages.map((page, i) => (
              <div key={page.id} data-canvas-bg="1" className="flex flex-col gap-1.5">
                <div data-canvas-bg="1" className="flex items-center justify-between gap-2" style={{ width: size.width * zoom }}>
                  <button
                    type="button"
                    onClick={() => setActivePageId(page.id)}
                    className={`text-xs ${page.id === activePage?.id ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
                  >
                    Page {i + 1}
                    {design.pages.length > 1 ? ` of ${design.pages.length}` : ''}
                  </button>
                  <div className="flex items-center gap-0.5 text-muted-foreground">
                    <ToolbarButton icon="ChevronUp" label="Move page up" onClick={() => pageAction(page.id, 'up')} disabled={i === 0} />
                    <ToolbarButton icon="ChevronDown" label="Move page down" onClick={() => pageAction(page.id, 'down')} disabled={i === design.pages.length - 1} />
                    <ToolbarButton icon="Copy" label="Duplicate page" onClick={() => pageAction(page.id, 'duplicate')} />
                    <ToolbarButton icon="Trash2" label="Delete page" onClick={() => pageAction(page.id, 'delete')} disabled={design.pages.length === 1} />
                    <ToolbarButton icon="FilePlus2" label="Add a page after this one" onClick={() => pageAction(page.id, 'add')} />
                  </div>
                </div>
                <div className={`rounded-sm ${page.id === activePage?.id && design.pages.length > 1 ? 'ring-1 ring-primary/40' : ''}`}>
                  <EditorPage
                    design={design}
                    page={page}
                    zoom={zoom}
                    vars={canvasVars}
                    selectedIds={selection.pageId === page.id ? selection.ids : []}
                    editing={editing?.pageId === page.id ? editing : null}
                    registry={registry}
                    history={history}
                    onSelect={select}
                    onStartEdit={(pageId, elId, point) => {
                      setSelection({ pageId, ids: [elId] });
                      setEditing({ pageId, id: elId, point });
                    }}
                    onCommitText={commitText}
                    onActivate={setActivePageId}
                    onDropImages={onDropImages}
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => pageAction(design.pages[design.pages.length - 1].id, 'add')}
              className="mt-1 h-10 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:text-foreground hover:border-primary/50 hover:bg-card inline-flex items-center justify-center gap-2"
              style={{ width: size.width * zoom }}
            >
              <Icon name="Plus" size={16} /> Add page
            </button>
          </div>
        </div>

        {/* properties */}
        <aside className="hidden md:block w-72 shrink-0 border-l border-border bg-card overflow-y-auto" aria-label="Properties">
          <PropertiesPanel
            design={design}
            page={selPage || activePage}
            pageIndex={selPageIndex < 0 ? 0 : selPageIndex}
            selected={selectedEls}
            editing={!!editing && selectedEls.length === 1 && editing.id === selectedEls[0].id}
            measure={measure}
            onClearSelection={clearSelection}
            onPatch={patchSelected}
            onStyle={styleSelected}
            onAlign={(how) => history.set((d) => alignToPage(d, selPage.id, selection.ids, how, measure))}
            onLayer={(where) => history.set((d) => reorder(d, selPage.id, selection.ids, where))}
            onDuplicate={duplicateSelected}
            onDelete={deleteSelected}
            onToggleLock={toggleLock}
            onReplaceImage={() => replaceInput.current?.click()}
            onPageFormat={(patch) => history.set((d) => setPageFormat(d, patch))}
            onDesignBackground={(c) => history.set((d) => ({ ...d, page: { ...d.page, background: c } }))}
            onPageBackground={(pageId, c) => history.set((d) => mapPage(d, pageId, (p) => ({ ...p, background: c || undefined })))}
          />
        </aside>
      </div>

      <input
        ref={replaceInput}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) replaceImage(f);
        }}
      />

      <Modal open={modal === 'preview'} onClose={() => setModal(null)} title={meta.title || 'Preview'} subtitle={forEmployee ? `With ${forEmployee.name}'s details` : 'With sample details'} size="xl" bodyClassName="bg-muted/40 p-4 sm:p-6">
        <DocumentViewer design={design} vars={{ ...dataVars, __final: true }} maxWidth={860} />
      </Modal>

      {(modal === 'send' || modal === 'download') && (
        <SendDocumentModal
          open
          mode={modal}
          onClose={() => setModal(null)}
          doc={{ ...doc, title: meta.title, category: meta.category }}
          design={design}
          initialEmployeeIds={forEmployeeId ? [forEmployeeId] : []}
          beforeSend={flushSave}
        />
      )}

      <PublishModal
        open={modal === 'publish'}
        onClose={() => setModal(null)}
        doc={{ ...doc, title: meta.title }}
        beforePublish={flushSave}
        onChanged={(u) => setDoc((d) => ({ ...d, ...u, design: undefined }))}
      />
    </div>
  );
};

export default DocumentEditorPage;
