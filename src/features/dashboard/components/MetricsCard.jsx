import React from 'react';
import Icon from '../../../components/AppIcon';

// Quiet stat tile: white surface, hairline border, muted label, tabular number.
// The `color` prop is kept for API compatibility but no longer floods the card —
// numbers and labels carry the hierarchy, not hues.
const TONE = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-success/10 text-success',
  purple: 'bg-accent text-primary',
  warning: 'bg-warning/10 text-warning',
  error: 'bg-error/10 text-error',
};

const MetricsCard = ({ 
  title, 
  value, 
  description, 
  icon, 
  color = 'primary', 
  onClick,
  cornerBadge,
  onCornerClick
}) => {
  const tone = TONE[color] || TONE.primary;

  return (
    <div
      onClick={onClick}
      className={`relative p-3 bg-card border border-border rounded-lg h-full flex items-start justify-between transition-colors ${
        onClick ? 'cursor-pointer hover:border-primary/30' : ''
      }`}
    >
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
          {title}
        </p>
        <h3 className="text-2xl font-semibold text-foreground tracking-tight leading-none mb-1 font-data">
          {value}
        </h3>
        <p className="text-[11px] text-muted-foreground">
          {description}
        </p>
      </div>

      <div className="flex flex-col items-end justify-between self-stretch shrink-0 pl-2">
        <div className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${tone}`}>
          <Icon name={icon} size={14} strokeWidth={2} />
        </div>
        {cornerBadge && (
          <span
            onClick={(e) => {
              if (onCornerClick) {
                e.stopPropagation();
                onCornerClick(e);
              }
            }}
            className={`mt-1.5 text-[10px] font-medium text-muted-foreground bg-muted/70 px-1.5 py-0.5 rounded border border-border/50 transition-colors ${
              onCornerClick ? 'hover:bg-muted hover:text-foreground cursor-pointer' : ''
            }`}
            title="Former / Inactive employees: Click to view"
          >
            {cornerBadge}
          </span>
        )}
      </div>
    </div>
  );
};

export default MetricsCard;
