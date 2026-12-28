import React, { useState, useMemo } from 'react';
import {
  Plus, ListChecks, Network, ChevronDown, ChevronRight,
} from 'lucide-react';

const SPACE_COLORS = [
  'bg-violet-600 text-white',
  'bg-indigo-600 text-white',
  'bg-blue-600 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-600 text-white',
  'bg-rose-600 text-white',
  'bg-cyan-600 text-white',
];

const storageKey = (companyId) => `dashflow_project_groups_${companyId || 'default'}`;

export const loadCustomProjectGroups = (companyId) => {
  try {
    const raw = localStorage.getItem(storageKey(companyId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveCustomProjectGroups = (companyId, data) => {
  try {
    localStorage.setItem(storageKey(companyId), JSON.stringify(data));
  } catch {
    /* ignore quota errors */
  }
};

const ProjectSpacesPanel = ({
  workspaceName,
  companyId,
  projects = [],
  tasks = [],
  selectedProjectId = '',
  selectedGroup = '',
  onSelect,
  customGroups = {},
  onAddGroup,
}) => {
  const [expanded, setExpanded] = useState({});
  const [addingForProject, setAddingForProject] = useState(null);
  const [groupDraft, setGroupDraft] = useState('');

  const { spaces, totalCount } = useMemo(() => {
    const byProject = new Map();
    for (const p of projects) {
      byProject.set(p.id, {
        id: p.id,
        name: p.projectName || p.name || 'Untitled',
        total: 0,
        groups: new Map(),
      });
    }

    // Seed custom groups created by the user
    for (const [pid, names] of Object.entries(customGroups || {})) {
      if (!byProject.has(pid)) continue;
      for (const gName of names || []) {
        if (!byProject.get(pid).groups.has(gName)) {
          byProject.get(pid).groups.set(gName, 0);
        }
      }
    }

    // Count tasks and derive groups from task tags
    for (const t of tasks) {
      if (!t.projectId || !byProject.has(t.projectId)) continue;
      const entry = byProject.get(t.projectId);
      entry.total += 1;
      const tags = Array.isArray(t.tags) ? t.tags : [];
      for (const raw of tags) {
        const name = String(raw || '').trim();
        if (!name) continue;
        entry.groups.set(name, (entry.groups.get(name) || 0) + 1);
      }
    }

    const list = [...byProject.values()].map((s) => ({
      ...s,
      groups: [...s.groups.entries()].map(([name, count]) => ({ name, count })),
    }));
    return { spaces: list, totalCount: tasks.length };
  }, [projects, tasks, customGroups]);

  const isExpanded = (pid) => expanded[pid] !== false;

  const toggleExpand = (pid) => {
    setExpanded((prev) => ({ ...prev, [pid]: !isExpanded(pid) }));
  };

  const commitGroup = (pid) => {
    const clean = groupDraft.trim();
    if (clean && onAddGroup) {
      onAddGroup(pid, clean);
      setExpanded((prev) => ({ ...prev, [pid]: true }));
      onSelect(pid, clean);
    }
    setAddingForProject(null);
    setGroupDraft('');
  };

  return (
    <aside className="w-full lg:w-60 shrink-0 rounded-lg border border-border bg-card p-2 self-start lg:sticky lg:top-20">
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1 mb-1">
        <span className="text-xs font-semibold text-muted-foreground tracking-wide">Spaces</span>
        {projects.length > 0 && (
          <button
            type="button"
            title="Add group to selected project"
            onClick={() => {
              const targetId = selectedProjectId || projects[0]?.id;
              if (!targetId) return;
              setExpanded((prev) => ({ ...prev, [targetId]: true }));
              setAddingForProject(targetId);
            }}
            className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            <Plus size={13} />
          </button>
        )}
      </div>

      {/* All Tasks */}
      <button
        type="button"
        onClick={() => onSelect('', '')}
        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left transition-colors mb-1 ${
          !selectedProjectId && !selectedGroup
            ? 'bg-muted text-foreground font-medium'
            : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
        }`}
      >
        <span className="w-5 h-5 rounded border border-border bg-background flex items-center justify-center shrink-0">
          <Network size={12} />
        </span>
        <span className="text-xs truncate flex-1">
          All Tasks{workspaceName ? ` - ${workspaceName}` : ''}
        </span>
        <span className="text-[11px] text-muted-foreground shrink-0">{totalCount}</span>
      </button>

      {/* Project spaces */}
      <div className="space-y-0.5">
        {spaces.map((space, idx) => {
          const open = isExpanded(space.id);
          const color = SPACE_COLORS[idx % SPACE_COLORS.length];
          const projectActive = selectedProjectId === space.id && !selectedGroup;
          const hasChildren = space.groups.length > 0 || addingForProject === space.id;

          return (
            <div key={space.id}>
              <div
                className={`group flex items-center gap-1.5 px-1.5 py-1 rounded-md transition-colors ${
                  projectActive ? 'bg-muted text-foreground' : 'hover:bg-muted/60 text-foreground'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(space.id)}
                  className="p-0.5 text-muted-foreground hover:text-foreground shrink-0"
                  aria-label={open ? `Collapse ${space.name}` : `Expand ${space.name}`}
                >
                  {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                </button>
                <button
                  type="button"
                  onClick={() => onSelect(space.id, '')}
                  className="flex items-center gap-2 flex-1 min-w-0 text-left"
                >
                  <span className={`w-5 h-5 rounded text-[11px] font-bold flex items-center justify-center shrink-0 ${color}`}>
                    {space.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="text-xs font-medium truncate flex-1">{space.name}</span>
                </button>
                <button
                  type="button"
                  title={`Add group in ${space.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpanded((prev) => ({ ...prev, [space.id]: true }));
                    setAddingForProject(space.id);
                  }}
                  className="w-5 h-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted opacity-70 group-hover:opacity-100 shrink-0"
                >
                  <Plus size={12} />
                </button>
              </div>

              {/* Nested task groups */}
              {open && hasChildren && (
                <div className="ml-4 pl-2.5 border-l border-border mt-0.5 mb-1 space-y-0.5">
                  {space.groups.map((grp) => {
                    const active = selectedProjectId === space.id && selectedGroup === grp.name;
                    return (
                      <button
                        key={grp.name}
                        type="button"
                        onClick={() => onSelect(space.id, grp.name)}
                        className={`w-full flex items-center gap-2 px-2 py-1 rounded-md text-left transition-colors ${
                          active
                            ? 'bg-muted text-foreground font-medium'
                            : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                        }`}
                      >
                        <ListChecks size={13} className="shrink-0" />
                        <span className="text-xs truncate flex-1">{grp.name}</span>
                        <span className="text-[11px] text-muted-foreground shrink-0">{grp.count}</span>
                      </button>
                    );
                  })}

                  {addingForProject === space.id && (
                    <div className="flex items-center gap-1.5 px-2 py-1">
                      <ListChecks size={13} className="shrink-0 text-muted-foreground" />
                      <input
                        autoFocus
                        value={groupDraft}
                        onChange={(e) => setGroupDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitGroup(space.id);
                          if (e.key === 'Escape') {
                            setAddingForProject(null);
                            setGroupDraft('');
                          }
                        }}
                        onBlur={() => commitGroup(space.id)}
                        placeholder="e.g. App Developer"
                        className="w-full bg-background border border-border rounded px-1.5 py-0.5 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {spaces.length === 0 && (
          <p className="px-2 py-2 text-[11px] text-muted-foreground">No projects yet</p>
        )}
      </div>
    </aside>
  );
};

export default ProjectSpacesPanel;
