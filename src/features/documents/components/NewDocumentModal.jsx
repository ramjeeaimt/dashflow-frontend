import React, { useMemo, useState } from 'react';
import Modal from './Modal';
import Icon from '../../../components/AppIcon';
import { DocumentThumbnail } from './PageView';
import { STARTER_TEMPLATES } from '../lib/templates';
import { normalizeDesign } from '../lib/design';
import { categoryLabel } from '../constants';

const Card = ({ title, subtitle, design, onClick, creating }) => (
  <button
    type="button"
    disabled={creating}
    onClick={onClick}
    className="group text-left rounded-xl border border-border bg-card p-2 hover:border-primary/50 hover:shadow-md transition-all disabled:opacity-60"
  >
    <div className="rounded-lg overflow-hidden bg-white border border-border/60">
      <DocumentThumbnail design={design} />
    </div>
    <p className="mt-2 px-1 text-sm font-medium text-foreground truncate group-hover:text-primary">{title}</p>
    <p className="px-1 text-xs text-muted-foreground truncate">{subtitle}</p>
  </button>
);

/** Pick a starting point: a starter template, one of your templates, or blank. */
const NewDocumentModal = ({ open, onClose, onCreate, savedTemplates = [], creating }) => {
  const starters = useMemo(() => STARTER_TEMPLATES.map((t) => ({ ...t, design: normalizeDesign(t.build()) })), []);
  const [filter, setFilter] = useState('all');
  const groups = [
    { key: 'all', label: 'All' },
    { key: 'letters', label: 'Letters', match: (c) => c.endsWith('_letter') },
    { key: 'certificate', label: 'Certificates', match: (c) => c === 'certificate' },
    { key: 'policy', label: 'Policies', match: (c) => c === 'policy' },
    { key: 'proposal', label: 'Proposals', match: (c) => c === 'proposal' || c === 'agreement' },
  ];
  const match = groups.find((g) => g.key === filter)?.match;
  const shown = starters.filter((t) => !match || match(t.category) || t.key.startsWith('blank'));


  return (
    <Modal open={open} onClose={onClose} title="Create a document" subtitle="Start from a template. Everything can be changed in the editor." size="2xl" bodyClassName="p-5">
      <div className="flex flex-wrap gap-1.5 mb-4">
        {groups.map((g) => (
          <button
            key={g.key}
            type="button"
            onClick={() => setFilter(g.key)}
            className={`h-8 px-3 rounded-full text-xs border transition-colors ${filter === g.key ? 'border-primary/40 bg-primary/10 text-primary font-medium' : 'border-border text-muted-foreground hover:text-foreground'}`}
          >
            {g.label}
          </button>
        ))}
        {creating && (
          <span className="ml-auto inline-flex items-center gap-2 text-xs text-muted-foreground">
            <Icon name="Loader2" size={14} className="animate-spin" /> Creating…
          </span>
        )}
      </div>

      {savedTemplates.length > 0 && filter === 'all' && (
        <>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">My templates</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-6">
            {savedTemplates.map((t) => (
              <Card
                creating={creating}
                key={t.id}
                title={t.title}
                subtitle={categoryLabel(t.category)}
                design={normalizeDesign(t.design)}
                onClick={() => onCreate({ title: t.title, category: t.category, design: t.design })}
              />
            ))}
          </div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Starter templates</h3>
        </>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {shown.map((t) => (
          <Card
            creating={creating}
            key={t.key}
            title={t.title}
            subtitle={t.key.startsWith('blank') ? 'Start from scratch' : categoryLabel(t.category)}
            design={t.design}
            onClick={() => onCreate({ title: t.key.startsWith('blank') ? 'Untitled document' : t.title, category: t.category, design: t.design })}
          />
        ))}
      </div>
    </Modal>
  );
};

export default NewDocumentModal;
