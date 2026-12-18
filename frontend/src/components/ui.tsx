import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ChevronRight, Loader2 } from 'lucide-react';
import { EduvanceLatticeLoader, EmptyConstellationArt } from './visuals/EduvanceArtwork';

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <div className={`glass-card rounded-xl p-5 relative overflow-hidden ${className}`}>
    {children}
  </div>
);

export const Breadcrumbs: React.FC<{ items: { label: string; to?: string }[] }> = ({ items }) => (
  <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-400 overflow-hidden">
    {items.map((item, idx) => (
      <React.Fragment key={item.label}>
        {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />}
        {item.to ? (
          <Link to={item.to} className="hover:text-white transition-colors truncate">
            {item.label}
          </Link>
        ) : (
          <span className="font-medium text-white truncate">{item.label}</span>
        )}
      </React.Fragment>
    ))}
  </nav>
);

export const PageHeader: React.FC<{
  title: string;
  subtitle: string;
  badge?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6 pb-4 border-b border-[var(--edv-border)]">
    <div>
      <div className="flex items-center gap-2.5 flex-wrap">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white font-display">{title}</h1>
        {badge && (
          <span className="rounded-md border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-2 py-0.5 text-[11px] font-medium text-[#A99EFF]">
            {badge}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-400 max-w-2xl leading-relaxed">{subtitle}</p>
    </div>
    {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
  </div>
);

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'violet' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'slate';
}> = ({ children, tone = 'slate' }) => {
  const tones = {
    violet: 'border-[#8B7CFF]/30 bg-[#8B7CFF]/10 text-[#A99EFF]',
    cyan: 'border-[#56C7F2]/30 bg-[#56C7F2]/10 text-[#56C7F2]',
    emerald: 'border-[#35C98B]/30 bg-[#35C98B]/10 text-[#35C98B]',
    amber: 'border-[#F2B45D]/30 bg-[#F2B45D]/10 text-[#F2B45D]',
    rose: 'border-[#F27685]/30 bg-[#F27685]/10 text-[#F27685]',
    slate: 'border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] text-slate-300',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
};

export const StatusPill: React.FC<{ active: boolean; activeText: string; idleText: string }> = ({
  active,
  activeText,
  idleText,
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium ${
      active
        ? 'border-[#35C98B]/30 bg-[#35C98B]/10 text-[#35C98B]'
        : 'border-[var(--edv-border)] bg-[var(--edv-surface)] text-slate-400'
    }`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#35C98B]' : 'bg-slate-500'}`} />
    {active ? activeText : idleText}
  </span>
);

export const Tabs: React.FC<{
  items: { id: string; label: string; icon?: React.ReactNode }[];
  activeId: string;
  onChange: (id: string) => void;
}> = ({ items, activeId, onChange }) => (
  <div className="flex flex-wrap gap-1.5 border-b border-[var(--edv-border)] pb-3" role="tablist">
    {items.map((tab) => {
      const active = tab.id === activeId;
      return (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(tab.id)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            active
              ? 'bg-[#8B7CFF]/15 text-white border border-[#8B7CFF]/35'
              : 'text-slate-400 hover:text-white border border-transparent hover:bg-white/5'
          }`}
        >
          {tab.icon}
          {tab.label}
        </button>
      );
    })}
  </div>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    loading?: boolean;
  }
> = ({ children, variant = 'primary', loading = false, className = '', disabled, ...props }) => {
  const styles = {
    primary: 'bg-[#635BFF] hover:bg-[#736BFF] text-white shadow-sm shadow-[#635BFF]/20 active:scale-[0.99]',
    secondary:
      'border border-[var(--edv-border)] bg-[var(--edv-surface-alt)] text-slate-200 hover:border-[#8B7CFF]/40 hover:bg-white/10',
    ghost: 'text-slate-300 hover:bg-white/5 hover:text-white',
    danger: 'border border-[#F27685]/30 bg-[#F27685]/15 text-[#F27685] hover:bg-[#F27685]/25',
  };
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B7CFF]/70 disabled:opacity-50 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
};

export const StatTile: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  accent?: 'violet' | 'cyan' | 'emerald' | 'amber';
}> = ({ label, value, hint, icon, accent = 'violet' }) => {
  const accentRing = {
    violet: 'text-[#8B7CFF] bg-[#8B7CFF]/10 border-[#8B7CFF]/20',
    cyan: 'text-[#56C7F2] bg-[#56C7F2]/10 border-[#56C7F2]/20',
    emerald: 'text-[#35C98B] bg-[#35C98B]/10 border-[#35C98B]/20',
    amber: 'text-[#F2B45D] bg-[#F2B45D]/10 border-[#F2B45D]/20',
  };
  return (
    <Card className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
        <p className="mt-1.5 text-2xl font-semibold tracking-tight text-white tabular-nums font-display">{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-400 truncate">{hint}</p>}
      </div>
      {icon && <div className={`rounded-lg border p-2 shrink-0 ${accentRing[accent]}`}>{icon}</div>}
    </Card>
  );
};

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--edv-border)] bg-white/[0.02] p-10 text-center">
    <EmptyConstellationArt className="w-24 h-20 mb-2" />
    {icon && <div className="mb-2 text-[#8B7CFF]">{icon}</div>}
    <h3 className="text-base font-semibold text-white font-display">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-slate-400 leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#F27685]/30 bg-[#F27685]/10 px-4 py-3 text-sm text-rose-200">
    <div className="flex items-center gap-2">
      <AlertCircle className="h-4 w-4 shrink-0 text-[#F27685]" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button onClick={onRetry} className="text-xs font-semibold underline hover:text-white">
        Retry
      </button>
    )}
  </div>
);

export const LoadingBlock: React.FC<{ label?: string }> = ({ label = 'Synchronizing academic intelligence...' }) => (
  <EduvanceLatticeLoader label={label} />
);

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="glass-card rounded-xl p-5 space-y-3 animate-pulse">
    <div className="h-4 w-1/3 rounded bg-white/10" />
    {Array.from({ length: lines }).map((_, idx) => (
      <div key={idx} className="h-3 rounded bg-white/5" style={{ width: `${90 - idx * 14}%` }} />
    ))}
  </div>
);
