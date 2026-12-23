import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';

interface LoadingStateProps {
  message: string;
}

export const PageLoadingState: React.FC<LoadingStateProps> = ({ message }) => (
  <div
    role="status"
    aria-live="polite"
    className="rounded-2xl border-2 border-warmborder bg-white p-6 space-y-4"
  >
    <div className="flex items-center gap-3">
      <RefreshCw className="size-5 text-terracotta animate-spin shrink-0" aria-hidden="true" />
      <p className="text-base font-bold text-espresso">{message}</p>
    </div>
    <div className="space-y-3" aria-hidden="true">
      <div className="h-14 rounded-xl bg-sandstone animate-pulse" />
      <div className="h-14 rounded-xl bg-sandstone animate-pulse" />
    </div>
  </div>
);

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const PageEmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
}) => (
  <div className="rounded-2xl border-2 border-warmborder bg-white p-6 text-center space-y-3">
    <div className="mx-auto size-12 rounded-xl bg-sandstone grid place-items-center text-warmmuted">
      <Inbox className="size-6" aria-hidden="true" />
    </div>
    <div className="space-y-1 max-w-md mx-auto">
      <h3 className="text-lg font-extrabold text-espresso">{title}</h3>
      <p className="text-base text-warmmuted leading-relaxed">{description}</p>
    </div>
    {actionLabel && onAction && (
      <div className="pt-1">
        <button
          type="button"
          onClick={onAction}
          className="min-h-[48px] px-5 rounded-xl bg-terracotta text-white text-base font-bold hover:opacity-95 active:scale-[0.99] transition-transform"
        >
          {actionLabel}
        </button>
      </div>
    )}
  </div>
);

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export const PageErrorState: React.FC<ErrorStateProps> = ({
  title = 'Data belum bisa dimuat',
  message,
  onRetry,
  retryLabel = 'Coba Muat Ulang',
}) => (
  <div
    role="alert"
    className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-5 space-y-3"
  >
    <div className="flex items-start gap-3">
      <AlertCircle className="size-6 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="space-y-1 min-w-0">
        <h3 className="text-base font-extrabold text-rose-900">{title}</h3>
        <p className="text-sm text-rose-800 leading-relaxed">{message}</p>
      </div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[48px] px-4 rounded-xl bg-rose-700 text-white text-sm font-bold inline-flex items-center gap-2 hover:bg-rose-800"
      >
        <RefreshCw className="size-4" aria-hidden="true" />
        <span>{retryLabel}</span>
      </button>
    )}
  </div>
);
