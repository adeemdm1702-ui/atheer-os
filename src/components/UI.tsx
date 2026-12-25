import React from 'react';
import { X } from 'lucide-react';

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}> = ({ title, subtitle, actions }) => (
  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 mb-6">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-[#0B1E45]">{title}</h1>
      {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'lg', children }) => {
  if (!open) return null;
  const maxW = size === 'md' ? 'max-w-lg' : size === 'xl' ? 'max-w-4xl' : 'max-w-2xl';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className={`bg-white w-full ${maxW} max-h-[90vh] overflow-y-auto border border-slate-200 rounded-lg shadow-xl animate-atheer-in`}>
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-6 py-4 bg-white border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-[#0B1E45]">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
};

export const KpiTile: React.FC<{
  label: string;
  value: string | number;
  hint?: string;
  onClick?: () => void;
  tone?: 'default' | 'royal' | 'violet' | 'danger';
}> = ({ label, value, hint, onClick, tone = 'default' }) => {
  const valueColor =
    tone === 'royal'
      ? 'text-[#1342C4]'
      : tone === 'violet'
      ? 'text-[#5B4BE0]'
      : tone === 'danger'
      ? 'text-red-700'
      : 'text-[#0B1E45]';
  const Wrapper = onClick ? 'button' : 'div';
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`text-start bg-white border border-slate-200 rounded-md p-4 transition-colors ${
        onClick ? 'hover:border-[#1342C4] hover:bg-[#F8FAFF] cursor-pointer w-full' : ''
      }`}
    >
      <div className="text-xs font-medium text-slate-500 truncate">{label}</div>
      <div className={`text-xl font-bold font-mono tabular-nums mt-1.5 ${valueColor}`}>{value}</div>
      {hint && <div className="text-[11px] text-slate-500 mt-1 truncate">{hint}</div>}
    </Wrapper>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="bg-white border border-slate-200 rounded-md py-12 px-6 text-center">
    <h3 className="text-sm font-semibold text-[#0B1E45]">{title}</h3>
    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{ message: string; onDismiss?: () => void }> = ({ message, onDismiss }) => (
  <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800 flex items-center justify-between gap-3">
    <span>{message}</span>
    {onDismiss && (
      <button type="button" onClick={onDismiss} className="text-red-600 hover:text-red-900 font-semibold cursor-pointer">
        ×
      </button>
    )}
  </div>
);

export const SuccessBanner: React.FC<{ message: string; onDismiss?: () => void }> = ({ message, onDismiss }) => (
  <div className="mb-4 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 flex items-center justify-between gap-3">
    <span>{message}</span>
    {onDismiss && (
      <button type="button" onClick={onDismiss} className="text-emerald-700 hover:text-emerald-950 font-semibold cursor-pointer">
        ×
      </button>
    )}
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
    <div className="h-10 bg-slate-50 border-b border-slate-200" />
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-11 border-b border-slate-100 last:border-0 flex items-center gap-4 px-4">
        <div className="h-3 bg-slate-200 rounded w-1/4 animate-pulse" />
        <div className="h-3 bg-slate-100 rounded w-1/5 animate-pulse" />
        <div className="h-3 bg-slate-100 rounded w-1/6 animate-pulse" />
        <div className="h-3 bg-slate-100 rounded w-1/6 animate-pulse ms-auto" />
      </div>
    ))}
  </div>
);

export const inputCls =
  'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1342C4]/20 focus:border-[#1342C4] transition-colors';

export const labelCls = 'block text-xs font-semibold text-slate-700 mb-1';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1342C4] hover:bg-[#0F35A3] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0B1E45] bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const btnDanger =
  'inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-red-700 bg-white border border-red-300 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer';
