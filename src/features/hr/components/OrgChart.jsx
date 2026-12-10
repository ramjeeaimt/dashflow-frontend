import React, { useMemo, useState } from 'react';
import { Avatar, Empty, Icon, Input, Loading } from '../ui';

/** Builds the reporting tree; people whose manager is missing become roots. */
const buildTree = (people) => {
  const byId = new Map(people.map((p) => [p.id, { ...p, children: [] }]));
  const roots = [];
  for (const node of byId.values()) {
    const parent = node.reportingManagerId && byId.get(node.reportingManagerId);
    if (parent && parent.id !== node.id) parent.children.push(node);
    else roots.push(node);
  }
  const sort = (list) => {
    list.sort((a, b) => b.children.length - a.children.length || a.name.localeCompare(b.name));
    list.forEach((n) => sort(n.children));
  };
  sort(roots);
  return roots;
};

const countAll = (n) => n.children.reduce((s, c) => s + 1 + countAll(c), 0);

const Node = ({ node, depth, expanded, toggle, highlight }) => {
  const open = expanded.has(node.id);
  const hit = highlight && node.name.toLowerCase().includes(highlight);
  return (
    <li>
      <div
        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 bg-card ${hit ? 'border-primary ring-2 ring-primary/20' : 'border-border'}`}
        style={{ marginLeft: depth * 20 }}
      >
        {node.children.length ? (
          <button type="button" onClick={() => toggle(node.id)} aria-label={open ? 'Collapse' : 'Expand'} aria-expanded={open} className="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted">
            <Icon name={open ? 'ChevronDown' : 'ChevronRight'} size={16} />
          </button>
        ) : <span className="w-5" />}
        <Avatar name={node.name} />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-foreground truncate">{node.name}</div>
          <div className="text-xs text-muted-foreground truncate">{[node.designation, node.department].filter(Boolean).join(' · ') || node.employeeCode}</div>
        </div>
        {node.children.length > 0 && (
          <span className="text-[11px] text-muted-foreground whitespace-nowrap">{node.children.length} direct · {countAll(node)} total</span>
        )}
      </div>
      {open && node.children.length > 0 && (
        <ul className="mt-1.5 space-y-1.5 border-l border-dashed border-border" style={{ marginLeft: depth * 20 + 14 }}>
          {node.children.map((c) => <Node key={c.id} node={c} depth={1} expanded={expanded} toggle={toggle} highlight={highlight} />)}
        </ul>
      )}
    </li>
  );
};

const OrgChart = ({ people, loading }) => {
  const tree = useMemo(() => buildTree(people || []), [people]);
  const [expanded, setExpanded] = useState(() => new Set());
  const [q, setQ] = useState('');
  const toggle = (id) => setExpanded((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const expandAll = () => setExpanded(new Set((people || []).map((p) => p.id)));
  const search = (value) => {
    setQ(value);
    if (!value) return;
    // Open the path to every match
    const byId = new Map((people || []).map((p) => [p.id, p]));
    const open = new Set(expanded);
    for (const p of people || []) {
      if (!p.name.toLowerCase().includes(value.toLowerCase())) continue;
      let m = p.reportingManagerId && byId.get(p.reportingManagerId);
      for (let i = 0; m && i < 50; i++) { open.add(m.id); m = m.reportingManagerId && byId.get(m.reportingManagerId); }
    }
    setExpanded(open);
  };
  if (loading) return <Loading />;
  if (!tree.length) return <Empty icon="Network" title="No one here yet" />;
  const noLines = (people || []).every((p) => !p.reportingManagerId);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input placeholder="Find a person" value={q} onChange={(e) => search(e.target.value)} className="w-60" />
        <button type="button" onClick={expandAll} className="text-xs text-primary hover:underline">Expand all</button>
        <button type="button" onClick={() => setExpanded(new Set())} className="text-xs text-muted-foreground hover:underline">Collapse all</button>
      </div>
      {noLines && (
        <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 rounded-md px-3 py-2">
          No reporting managers are set yet, so everyone shows at the top. HR can set them from each employee's HR record.
        </p>
      )}
      <ul className="space-y-1.5">
        {tree.map((n) => <Node key={n.id} node={n} depth={0} expanded={expanded} toggle={toggle} highlight={q.toLowerCase()} />)}
      </ul>
    </div>
  );
};

export default OrgChart;
