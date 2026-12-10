import React from 'react';
import Icon from '../../../components/AppIcon';
import { FONTS, PAGE_SIZES } from '../constants';
import { pageSize } from '../lib/design';
import { ColorField, IconToggle, NumberInput, Row, Section, Segmented, Select, Slider } from './controls';

const exec = (cmd, value) => document.execCommand(cmd, false, value);

const WEIGHTS = [
  { value: 300, label: 'Light' },
  { value: 400, label: 'Regular' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'Semibold' },
  { value: 700, label: 'Bold' },
  { value: 800, label: 'Extra bold' },
];

const SHORTCUTS = [
  ['Double-click', 'Edit text'],
  ['Shift + click', 'Select several'],
  ['Drag on page', 'Select an area'],
  ['Alt while dragging', 'Turn off snapping'],
  ['Arrows / Shift', 'Nudge 1 / 10 px'],
  ['⌘/Ctrl + D', 'Duplicate'],
  ['⌘/Ctrl + C / V', 'Copy / paste'],
  ['⌘/Ctrl + Z / ⇧Z', 'Undo / redo'],
  ['⌘/Ctrl + S', 'Save'],
  ['Delete', 'Remove'],
];

const PageSettings = ({ design, page, pageIndex, onPageFormat, onPageBackground, onDesignBackground }) => {
  const size = pageSize(design);
  return (
    <>
      <Section title="Document">
        <Row label="Paper">
          <Select
            ariaLabel="Paper size"
            value={design.page.size}
            onChange={(v) => onPageFormat({ size: v })}
            options={Object.entries(PAGE_SIZES).map(([k, v]) => ({ value: k, label: v.label }))}
          />
        </Row>
        <Row label="Orientation">
          <Segmented
            value={design.page.orientation}
            onChange={(v) => onPageFormat({ orientation: v })}
            options={[
              { value: 'portrait', label: 'Portrait' },
              { value: 'landscape', label: 'Landscape' },
            ]}
          />
        </Row>
        <p className="text-[11px] text-muted-foreground">
          {Math.round(size.mmW)} × {Math.round(size.mmH)} mm · {design.pages.length} page{design.pages.length === 1 ? '' : 's'}
        </p>
        <div>
          <span className="block text-xs text-muted-foreground mb-1.5">Background (all pages)</span>
          <ColorField value={design.page.background} onChange={(c) => onDesignBackground(c || '#ffffff')} />
        </div>
      </Section>
      {page && (
        <Section title={`Page ${pageIndex + 1} background`}>
          <ColorField value={page.background || null} allowNone onChange={(c) => onPageBackground(page.id, c)} />
          <p className="text-[11px] text-muted-foreground">“None” uses the document background.</p>
        </Section>
      )}
      <Section title="Shortcuts">
        <dl className="grid grid-cols-[auto,1fr] gap-x-3 gap-y-1 text-[11px]">
          {SHORTCUTS.map(([k, v]) => (
            <React.Fragment key={k}>
              <dt className="font-medium text-foreground whitespace-nowrap">{k}</dt>
              <dd className="text-muted-foreground">{v}</dd>
            </React.Fragment>
          ))}
        </dl>
      </Section>
    </>
  );
};

const TextProps = ({ el, editing, onStyle, onPatch }) => {
  const s = el.style || {};
  return (
    <>
      <Section title="Text">
        <Select
          ariaLabel="Font"
          value={s.fontFamily}
          onChange={(v) => onStyle({ fontFamily: v })}
          options={FONTS.map((f) => ({ value: f.value, label: f.label }))}
        />
        <div className="flex gap-1.5">
          <NumberInput ariaLabel="Font size" value={s.fontSize} min={6} max={200} onChange={(v) => onStyle({ fontSize: v })} suffix="px" className="w-20" />
          <Select
            ariaLabel="Font weight"
            value={s.fontWeight}
            onChange={(v) => onStyle({ fontWeight: Number(v) })}
            options={WEIGHTS}
          />
        </div>
        {editing ? (
          <div>
            <span className="block text-[11px] text-muted-foreground mb-1.5">Selected words</span>
            <div className="flex flex-wrap gap-1">
              <IconToggle keepFocus icon="Bold" label="Bold" onClick={() => exec('bold')} />
              <IconToggle keepFocus icon="Italic" label="Italic" onClick={() => exec('italic')} />
              <IconToggle keepFocus icon="Underline" label="Underline" onClick={() => exec('underline')} />
              <IconToggle keepFocus icon="List" label="Bulleted list" onClick={() => exec('insertUnorderedList')} />
              <IconToggle keepFocus icon="ListOrdered" label="Numbered list" onClick={() => exec('insertOrderedList')} />
              <IconToggle keepFocus icon="RemoveFormatting" label="Clear formatting" onClick={() => exec('removeFormat')} />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-1">
            <IconToggle icon="Bold" label="Bold" active={s.fontWeight >= 700} onClick={() => onStyle({ fontWeight: s.fontWeight >= 700 ? 400 : 700 })} />
            <IconToggle icon="Italic" label="Italic" active={s.italic} onClick={() => onStyle({ italic: !s.italic })} />
            <IconToggle icon="Underline" label="Underline" active={s.underline} onClick={() => onStyle({ underline: !s.underline })} />
            <IconToggle icon="CaseUpper" label="Uppercase" active={s.uppercase} onClick={() => onStyle({ uppercase: !s.uppercase })} />
          </div>
        )}
        <div className="flex gap-1">
          {[
            ['left', 'AlignLeft'],
            ['center', 'AlignCenter'],
            ['right', 'AlignRight'],
            ['justify', 'AlignJustify'],
          ].map(([v, icon]) => (
            <IconToggle key={v} icon={icon} label={`Align ${v}`} active={s.align === v} keepFocus={editing} onClick={() => onStyle({ align: v })} />
          ))}
        </div>
        <Row label="Line height">
          <Slider value={s.lineHeight || 1.5} min={0.8} max={3} step={0.05} onChange={(v) => onStyle({ lineHeight: v })} format={(v) => v.toFixed(2)} />
        </Row>
        <Row label="Spacing">
          <Slider value={s.letterSpacing || 0} min={-2} max={12} step={0.5} onChange={(v) => onStyle({ letterSpacing: v })} />
        </Row>
      </Section>
      <Section title={editing ? 'Colour of selected words' : 'Text colour'}>
        {editing ? (
          <ColorField keepFocus value={null} onPickSwatch={(c) => c && exec('foreColor', c)} onChange={() => {}} />
        ) : (
          <ColorField value={s.color} onChange={(c) => onStyle({ color: c || '#000000' })} />
        )}
      </Section>
      {!editing && (
        <Section title="Box">
          <span className="block text-xs text-muted-foreground">Background</span>
          <ColorField value={el.background} allowNone onChange={(c) => onPatch({ background: c })} />
          <Row label="Padding">
            <NumberInput ariaLabel="Padding" value={el.padding || 0} min={0} max={200} onChange={(v) => onPatch({ padding: v })} suffix="px" />
          </Row>
          <Row label="Corners">
            <NumberInput ariaLabel="Corner radius" value={el.radius || 0} min={0} max={400} onChange={(v) => onPatch({ radius: v })} suffix="px" />
          </Row>
        </Section>
      )}
    </>
  );
};

const ImageProps = ({ el, onPatch, onReplaceImage }) => (
  <Section title="Image">
    {el.bind ? (
      <p className="text-xs text-muted-foreground">
        Shows the company {el.bind === 'company_logo' ? 'logo' : 'signature'} from Company Profile.{' '}
        <button type="button" className="text-primary hover:underline" onClick={() => onPatch({ bind: null })}>
          Use my own image
        </button>
      </p>
    ) : (
      <button
        type="button"
        onClick={onReplaceImage}
        className="w-full h-8 rounded-md border border-border text-xs text-foreground hover:bg-muted inline-flex items-center justify-center gap-1.5"
      >
        <Icon name="Upload" size={14} /> {el.src ? 'Replace image' : 'Upload image'}
      </button>
    )}
    <Row label="Fit">
      <Segmented value={el.fit || 'contain'} onChange={(v) => onPatch({ fit: v })} options={[{ value: 'contain', label: 'Fit' }, { value: 'cover', label: 'Fill' }]} />
    </Row>
    <Row label="Position">
      <Segmented
        value={el.anchor || 'center'}
        onChange={(v) => onPatch({ anchor: v })}
        options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' }]}
      />
    </Row>
    <Row label="Corners">
      <NumberInput ariaLabel="Corner radius" value={el.radius || 0} min={0} max={500} onChange={(v) => onPatch({ radius: v })} suffix="px" />
    </Row>
    <Row label="Border">
      <NumberInput ariaLabel="Border width" value={el.borderWidth || 0} min={0} max={40} onChange={(v) => onPatch({ borderWidth: v })} suffix="px" />
    </Row>
    {el.borderWidth > 0 && <ColorField value={el.borderColor} onChange={(c) => onPatch({ borderColor: c || '#e2e8f0' })} />}
  </Section>
);

const ShapeProps = ({ el, onPatch }) => (
  <Section title="Shape">
    <Segmented value={el.shape || 'rect'} onChange={(v) => onPatch({ shape: v })} options={[{ value: 'rect', label: 'Rectangle' }, { value: 'ellipse', label: 'Ellipse' }]} />
    <span className="block text-xs text-muted-foreground">Fill</span>
    <ColorField value={el.fill} allowNone onChange={(c) => onPatch({ fill: c })} />
    <Row label="Border">
      <NumberInput ariaLabel="Border width" value={el.strokeWidth || 0} min={0} max={60} onChange={(v) => onPatch({ strokeWidth: v, stroke: el.stroke || '#0f172a' })} suffix="px" />
    </Row>
    {el.strokeWidth > 0 && <ColorField value={el.stroke} onChange={(c) => onPatch({ stroke: c || '#0f172a' })} />}
    {el.shape !== 'ellipse' && (
      <Row label="Corners">
        <NumberInput ariaLabel="Corner radius" value={el.radius || 0} min={0} max={500} onChange={(v) => onPatch({ radius: v })} suffix="px" />
      </Row>
    )}
  </Section>
);

const LineProps = ({ el, onPatch }) => (
  <Section title="Line">
    <Row label="Thickness">
      <NumberInput ariaLabel="Thickness" value={el.thickness || 1} min={1} max={40} onChange={(v) => onPatch({ thickness: v })} suffix="px" />
    </Row>
    <Row label="Style">
      <Segmented value={el.dash || 'solid'} onChange={(v) => onPatch({ dash: v })} options={[{ value: 'solid', label: 'Solid' }, { value: 'dashed', label: 'Dashed' }, { value: 'dotted', label: 'Dotted' }]} />
    </Row>
    <ColorField value={el.color} onChange={(c) => onPatch({ color: c || '#cbd5e1' })} />
  </Section>
);

const ArrangeProps = ({ els, single, onPatch, onAlign, onLayer, onDuplicate, onDelete, onToggleLock, measure }) => {
  const anyLocked = els.some((e) => e.locked);
  const allLocked = els.every((e) => e.locked);
  const m = single ? measure(single) : null;
  return (
    <>
      {single && (
        <Section title="Position & size">
          <div className="grid grid-cols-2 gap-1.5">
            <NumberInput ariaLabel="X" value={single.x} onChange={(v) => onPatch({ x: v })} suffix="X" />
            <NumberInput ariaLabel="Y" value={single.y} onChange={(v) => onPatch({ y: v })} suffix="Y" />
            <NumberInput ariaLabel="Width" value={Math.round(m.w)} min={8} onChange={(v) => onPatch({ w: v })} suffix="W" />
            {single.type === 'text' || single.type === 'line' ? (
              <div className="h-8 flex items-center px-2 text-[11px] text-muted-foreground rounded-md border border-dashed border-border">
                H {Math.round(m.h)} auto
              </div>
            ) : (
              <NumberInput ariaLabel="Height" value={single.h} min={8} onChange={(v) => onPatch({ h: v })} suffix="H" />
            )}
          </div>
          <Row label="Rotate">
            <Slider value={single.rotation || 0} min={-180} max={180} step={1} onChange={(v) => onPatch({ rotation: v })} format={(v) => `${v}°`} />
          </Row>
        </Section>
      )}
      <Section title="Arrange">
        <Row label="Opacity">
          <Slider value={single ? single.opacity ?? 1 : 1} min={0.05} max={1} step={0.05} onChange={(v) => onPatch({ opacity: v })} format={(v) => `${Math.round(v * 100)}%`} />
        </Row>
        <div>
          <span className="block text-[11px] text-muted-foreground mb-1.5">Align to page</span>
          <div className="grid grid-cols-6 gap-1">
            <IconToggle icon="AlignStartVertical" label="Align left" onClick={() => onAlign('left')} disabled={allLocked} />
            <IconToggle icon="AlignCenterVertical" label="Centre horizontally" onClick={() => onAlign('center')} disabled={allLocked} />
            <IconToggle icon="AlignEndVertical" label="Align right" onClick={() => onAlign('right')} disabled={allLocked} />
            <IconToggle icon="AlignStartHorizontal" label="Align top" onClick={() => onAlign('top')} disabled={allLocked} />
            <IconToggle icon="AlignCenterHorizontal" label="Centre vertically" onClick={() => onAlign('middle')} disabled={allLocked} />
            <IconToggle icon="AlignEndHorizontal" label="Align bottom" onClick={() => onAlign('bottom')} disabled={allLocked} />
          </div>
        </div>
        <div>
          <span className="block text-[11px] text-muted-foreground mb-1.5">Layer</span>
          <div className="grid grid-cols-4 gap-1">
            <IconToggle icon="BringToFront" label="Bring to front" onClick={() => onLayer('front')} />
            <IconToggle icon="ArrowUp" label="Bring forward" onClick={() => onLayer('forward')} />
            <IconToggle icon="ArrowDown" label="Send backward" onClick={() => onLayer('backward')} />
            <IconToggle icon="SendToBack" label="Send to back" onClick={() => onLayer('back')} />
          </div>
        </div>
        <div className="flex gap-1">
          <IconToggle icon={anyLocked ? 'Unlock' : 'Lock'} label={anyLocked ? 'Unlock' : 'Lock position'} active={anyLocked} onClick={onToggleLock} />
          <IconToggle icon="Copy" label="Duplicate (⌘/Ctrl + D)" onClick={onDuplicate} />
          <IconToggle icon="Trash2" label="Delete" danger onClick={onDelete} disabled={allLocked} />
        </div>
      </Section>
    </>
  );
};

const PropertiesPanel = (props) => {
  const { selected, editing, measure } = props;
  const single = selected.length === 1 ? selected[0] : null;

  if (!selected.length) return <PageSettings {...props} />;

  const title = single
    ? { text: 'Text', image: 'Image', shape: 'Shape', line: 'Line' }[single.type] || 'Element'
    : `${selected.length} elements`;

  return (
    <>
      <div className="px-4 py-2.5 border-b border-border flex items-center justify-between">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <button type="button" onClick={props.onClearSelection} className="text-xs text-muted-foreground hover:text-foreground">
          Done
        </button>
      </div>
      {single?.type === 'text' && <TextProps el={single} editing={editing} onStyle={props.onStyle} onPatch={props.onPatch} />}
      {single?.type === 'image' && <ImageProps el={single} onPatch={props.onPatch} onReplaceImage={props.onReplaceImage} />}
      {single?.type === 'shape' && <ShapeProps el={single} onPatch={props.onPatch} />}
      {single?.type === 'line' && <LineProps el={single} onPatch={props.onPatch} />}
      {!editing && (
        <ArrangeProps
          els={selected}
          single={single}
          measure={measure}
          onPatch={props.onPatch}
          onAlign={props.onAlign}
          onLayer={props.onLayer}
          onDuplicate={props.onDuplicate}
          onDelete={props.onDelete}
          onToggleLock={props.onToggleLock}
        />
      )}
      {editing && (
        <p className="px-4 py-3 text-[11px] text-muted-foreground">
          Press Esc or click outside the box to finish editing. Type {'{{'}name{'}}'} or pick from <b>Fields</b> to add details that change per person.
        </p>
      )}
    </>
  );
};

export default PropertiesPanel;
