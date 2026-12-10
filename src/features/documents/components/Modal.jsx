import React from 'react';
import Icon from '../../../components/AppIcon';
import useModalBehavior from '../../../hooks/useModalBehavior';

const WIDTHS = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-6xl',
};

/** Centered dialog with header, scrollable body and optional footer. */
const Modal = ({ open, onClose, title, subtitle, size = 'md', footer, children, bodyClassName = '' }) => {
  useModalBehavior(open, onClose);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-3 sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        onClick={(e) => e.stopPropagation()}
        className={`bg-card w-full ${WIDTHS[size] || WIDTHS.md} max-h-full flex flex-col rounded-xl border border-border shadow-xl animate-in fade-in zoom-in-95 duration-150`}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground truncate">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 -m-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted">
            <Icon name="X" size={18} />
          </button>
        </div>
        <div className={`flex-1 min-h-0 overflow-y-auto ${bodyClassName}`}>{children}</div>
        {footer && <div className="px-5 py-3 border-t border-border flex items-center justify-end gap-2 flex-wrap">{footer}</div>}
      </div>
    </div>
  );
};

export const Btn = ({ variant = 'outline', icon, children, loading, className = '', ...props }) => {
  const styles = {
    primary: 'bg-primary text-primary-foreground hover:bg-primary/90 border-transparent',
    outline: 'bg-card text-foreground border-border hover:bg-muted',
    ghost: 'bg-transparent text-foreground border-transparent hover:bg-muted',
    danger: 'bg-destructive text-destructive-foreground hover:bg-destructive/90 border-transparent',
  };
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || loading}
      className={`h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-md border text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    >
      {(loading || icon) && <Icon name={loading ? 'Loader2' : icon} size={16} className={loading ? 'animate-spin' : ''} />}
      {children}
    </button>
  );
};

export default Modal;
