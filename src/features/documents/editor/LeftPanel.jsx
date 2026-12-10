import React, { useMemo, useRef, useState } from 'react';
import Icon from '../../../components/AppIcon';
import { VARIABLES } from '../constants';
import { makeImage, makeLine, makeShape, makeText, normalizeDesign } from '../lib/design';
import { STARTER_TEMPLATES } from '../lib/templates';
import { DocumentThumbnail } from '../components/PageView';

const TABS = [
  { key: 'templates', label: 'Templates', icon: 'LayoutTemplate' },
  { key: 'text', label: 'Text', icon: 'Type' },
  { key: 'elements', label: 'Elements', icon: 'Shapes' },
  { key: 'uploads', label: 'Uploads', icon: 'Upload' },
  { key: 'fields', label: 'Fields', icon: 'Braces' },
];

const TEXT_PRESETS = [
  { label: 'Add a heading', preview: 'text-xl font-bold', make: () => makeText({ w: 520, html: 'Add a heading', style: { fontSize: 32, fontWeight: 700, fontFamily: 'Montserrat', color: '#0f172a', lineHeight: 1.2 } }) },
  { label: 'Add a subheading', preview: 'text-base font-semibold', make: () => makeText({ w: 420, html: 'Add a subheading', style: { fontSize: 20, fontWeight: 600, color: '#1e293b', lineHeight: 1.3 } }) },
  { label: 'Add body text', preview: 'text-sm', make: () => makeText({ w: 520, html: 'Write your paragraph here. Double-click to edit, and use {{name}} for the recipient’s name.', style: { fontSize: 14, lineHeight: 1.7 } }) },
  { label: 'Small print', preview: 'text-xs text-muted-foreground', make: () => makeText({ w: 520, html: 'Small print or footnote', style: { fontSize: 10, color: '#64748b' } }) },
  { label: 'Bulleted list', preview: 'text-sm', make: () => makeText({ w: 520, html: '<ul><li>First point</li><li>Second point</li><li>Third point</li></ul>', style: { fontSize: 14, lineHeight: 1.7 } }) },
];

const SCRIPT_PRESETS = [
  { label: 'Signature', font: 'Great Vibes', make: () => makeText({ w: 320, html: '{{name}}', style: { fontFamily: 'Great Vibes', fontSize: 44, color: '#1e293b', lineHeight: 1.2 } }) },
  { label: 'Elegant title', font: 'Playfair Display', make: () => makeText({ w: 600, html: 'Certificate', style: { fontFamily: 'Playfair Display', fontSize: 52, fontWeight: 700, align: 'center', color: '#1e293b', lineHeight: 1.2 } }) },
  { label: 'SPACED LABEL', font: 'Inter', make: () => makeText({ w: 400, html: 'Of appreciation', style: { fontSize: 14, fontWeight: 600, uppercase: true, letterSpacing: 6, align: 'center', color: '#c8a24a' } }) },
];

const SHAPES = [
  { label: 'Rectangle', icon: 'Square', make: () => makeShape({ fill: '#2563eb' }) },
  { label: 'Rounded', icon: 'RectangleHorizontal', make: () => makeShape({ fill: '#e0e7ff', radius: 16 }) },
  { label: 'Circle', icon: 'Circle', make: () => makeShape({ shape: 'ellipse', fill: '#f59e0b', w: 120, h: 120 }) },
  { label: 'Outline', icon: 'Square', make: () => makeShape({ fill: null, stroke: '#0f172a', strokeWidth: 2 }) },
  { label: 'Top banner', icon: 'PanelTop', keep: true, make: (W) => makeShape({ fill: '#0f172a', w: W, h: 90, x: 0, y: 0 }) },
  { label: 'Page frame', icon: 'Frame', keep: true, make: (W, H) => makeShape({ fill: null, stroke: '#c8a24a', strokeWidth: 4, x: 24, y: 24, w: W - 48, h: H - 48 }) },
];

const LINES = [
  { label: 'Line', dash: 'solid' },
  { label: 'Dashed', dash: 'dashed' },
  { label: 'Dotted', dash: 'dotted' },
];

const Tile = ({ children, onClick, title, className = '' }) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    className={`rounded-lg border border-border bg-card hover:border-primary/50 hover:bg-muted/60 transition-colors text-left ${className}`}
  >
    {children}
  </button>
);

const TemplatesTab = ({ onApplyTemplate, savedTemplates }) => {
  const starters = useMemo(() => STARTER_TEMPLATES.map((t) => ({ ...t, design: normalizeDesign(t.build()) })), []);
  return (
    <div className="space-y-4">
      {savedTemplates?.length > 0 && (
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">My templates</h3>
          <div className="grid grid-cols-2 gap-2">
            {savedTemplates.map((t) => (
              <Tile key={t.id} title={`Use “${t.title}”`} onClick={() => onApplyTemplate(normalizeDesign(t.design), t.title, t.category)} className="p-1.5">
                <DocumentThumbnail design={normalizeDesign(t.design)} className="rounded overflow-hidden bg-white border border-border/60" />
                <span className="block mt-1 text-[11px] text-foreground truncate">{t.title}</span>
              </Tile>
            ))}
          </div>
        </div>
      )}
      <div>
        <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Starter templates</h3>
        <div className="grid grid-cols-2 gap-2">
          {starters.map((t) => (
            <Tile key={t.key} title={`Use “${t.title}”`} onClick={() => onApplyTemplate(t.design, t.title, t.category)} className="p-1.5">
              <DocumentThumbnail design={t.design} className="rounded overflow-hidden bg-white border border-border/60" />
              <span className="block mt-1 text-[11px] text-foreground truncate">{t.title}</span>
            </Tile>
          ))}
        </div>
      </div>
    </div>
  );
};

const TextTab = ({ onAdd }) => (
  <div className="space-y-2">
    {TEXT_PRESETS.map((p) => (
      <Tile key={p.label} onClick={() => onAdd([p.make()])} className="w-full px-3 py-2.5">
        <span className={`text-foreground ${p.preview}`}>{p.label}</span>
      </Tile>
    ))}
    <h3 className="pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Styles</h3>
    {SCRIPT_PRESETS.map((p) => (
      <Tile key={p.label} onClick={() => onAdd([p.make()])} className="w-full px-3 py-2.5">
        <span className="text-foreground text-lg" style={{ fontFamily: `'${p.font}', serif` }}>
          {p.label}
        </span>
      </Tile>
    ))}
  </div>
);

const ElementsTab = ({ onAdd, pageW, pageH }) => (
  <div className="space-y-4">
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Shapes</h3>
      <div className="grid grid-cols-3 gap-2">
        {SHAPES.map((s) => (
          <Tile key={s.label} onClick={() => onAdd([s.make(pageW, pageH)], { keepPosition: !!s.keep })} className="h-16 flex flex-col items-center justify-center gap-1">
            <Icon name={s.icon} size={20} className="text-foreground" />
            <span className="text-[10px] text-muted-foreground">{s.label}</span>
          </Tile>
        ))}
      </div>
    </div>
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Lines</h3>
      <div className="grid grid-cols-3 gap-2">
        {LINES.map((l) => (
          <Tile key={l.label} onClick={() => onAdd([makeLine({ dash: l.dash, color: '#334155' })])} className="h-14 flex flex-col items-center justify-center gap-1.5 px-3">
            <span className="w-full border-t-2 border-foreground/70" style={{ borderTopStyle: l.dash }} />
            <span className="text-[10px] text-muted-foreground">{l.label}</span>
          </Tile>
        ))}
      </div>
    </div>
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Brand</h3>
      <div className="grid grid-cols-2 gap-2">
        <Tile onClick={() => onAdd([makeImage({ w: 170, h: 64, bind: 'company_logo' })])} className="h-16 flex flex-col items-center justify-center gap-1">
          <Icon name="Building2" size={20} className="text-foreground" />
          <span className="text-[10px] text-muted-foreground">Company logo</span>
        </Tile>
        <Tile onClick={() => onAdd([makeImage({ w: 170, h: 60, bind: 'company_signature' })])} className="h-16 flex flex-col items-center justify-center gap-1">
          <Icon name="Signature" size={20} className="text-foreground" />
          <span className="text-[10px] text-muted-foreground">Signature</span>
        </Tile>
        <Tile
          onClick={() =>
            onAdd([
              makeLine({ w: 210, color: '#94a3b8', thickness: 1, y: 140 }),
              makeText({ y: 148, w: 260, html: 'Authorised Signatory<br><b>{{company_name}}</b>', style: { fontSize: 12, color: '#334155' } }),
            ])
          }
          className="h-16 flex flex-col items-center justify-center gap-1 col-span-2"
        >
          <Icon name="PenLine" size={20} className="text-foreground" />
          <span className="text-[10px] text-muted-foreground">Signature line</span>
        </Tile>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Logo and signature come from Company Profile, so every document stays on brand.</p>
    </div>
  </div>
);

const UploadsTab = ({ onUpload, uploading, images, onAddImage }) => {
  const input = useRef(null);
  return (
    <div className="space-y-3">
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = [...(e.target.files || [])];
          e.target.value = '';
          if (files.length) onUpload(files);
        }}
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => input.current?.click()}
        className="w-full h-10 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-60 inline-flex items-center justify-center gap-2"
      >
        <Icon name={uploading ? 'Loader2' : 'Upload'} size={16} className={uploading ? 'animate-spin' : ''} />
        {uploading ? 'Uploading…' : 'Upload images'}
      </button>
      <p className="text-[11px] text-muted-foreground">PNG, JPG or WebP. You can also drag images straight onto a page.</p>
      {images.length > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          {images.map((src) => (
            <Tile key={src} onClick={() => onAddImage(src)} title="Add to page" className="aspect-square p-1.5 bg-white">
              <img src={src} alt="" className="w-full h-full object-contain" loading="lazy" />
            </Tile>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground text-center py-6">Images you upload appear here.</p>
      )}
    </div>
  );
};

const FieldsTab = ({ onInsertVariable, editing }) => {
  const groups = useMemo(() => {
    const m = new Map();
    VARIABLES.forEach((v) => {
      if (!m.has(v.group)) m.set(v.group, []);
      m.get(v.group).push(v);
    });
    return [...m.entries()];
  }, []);
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Fields are filled in for each person when you send or download. {editing ? 'Click one to insert it where your cursor is.' : 'Select or edit a text box, then click a field to add it.'}
      </p>
      {groups.map(([group, vars]) => (
        <div key={group}>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1.5">{group}</h3>
          <div className="flex flex-wrap gap-1.5">
            {vars.map((v) => (
              <button
                key={v.key}
                type="button"
                title={`{{${v.key}}}`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onInsertVariable(v.key)}
                className="px-2 py-1 rounded-md border border-border bg-card text-[11px] text-foreground hover:border-primary/50 hover:bg-primary/5"
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

const LeftPanel = ({ tab, onTab, pageW, pageH, ...props }) => {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="flex h-full shrink-0 border-r border-border bg-card">
      <nav className="w-[68px] shrink-0 flex flex-col items-stretch py-2 gap-1 border-r border-border" aria-label="Editor tools">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              if (tab === t.key) setCollapsed((c) => !c);
              else {
                onTab(t.key);
                setCollapsed(false);
              }
            }}
            aria-pressed={tab === t.key && !collapsed}
            className={`mx-1.5 py-2 rounded-lg flex flex-col items-center gap-1 text-[10px] transition-colors ${
              tab === t.key && !collapsed ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <Icon name={t.icon} size={18} />
            {t.label}
          </button>
        ))}
      </nav>
      {!collapsed && (
        <div className="w-64 overflow-y-auto p-3">
          {tab === 'templates' && <TemplatesTab onApplyTemplate={props.onApplyTemplate} savedTemplates={props.savedTemplates} />}
          {tab === 'text' && <TextTab onAdd={props.onAdd} />}
          {tab === 'elements' && <ElementsTab onAdd={props.onAdd} pageW={pageW} pageH={pageH} />}
          {tab === 'uploads' && <UploadsTab onUpload={props.onUpload} uploading={props.uploading} images={props.images} onAddImage={props.onAddImage} />}
          {tab === 'fields' && <FieldsTab onInsertVariable={props.onInsertVariable} editing={props.editing} />}
        </div>
      )}
    </div>
  );
};

export default LeftPanel;
