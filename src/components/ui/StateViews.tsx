import type { ReactNode } from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface LoadingStateProps {
  title?: string;
  description?: string;
}

export function LoadingState({
  title = 'Loading Studio Collection',
  description = 'Preparing ABN designs and details...',
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-sm border border-brand-hairline bg-white px-5 py-12 text-center shadow-soft sm:px-6 sm:py-16"
    >
      <Loader2 className="h-7 w-7 animate-spin text-champagne" aria-hidden="true" />
      <h3 className="mt-4 font-editorial text-xl font-semibold text-mocha sm:text-2xl">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-mocha-light">{description}</p>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-sm border border-brand-hairline bg-white px-5 py-10 text-center shadow-soft sm:px-6 sm:py-14">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-ivory text-champagne ring-1 ring-champagne/30">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="mt-4 font-editorial text-xl font-semibold text-mocha sm:text-2xl">{title}</h3>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-mocha-light">{description}</p>
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to Load Content',
  description = 'Something went wrong while displaying this studio section. Please try again.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-sm border border-dusty-rose/40 bg-white px-6 py-14 text-center shadow-soft"
    >
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-dusty-rose-soft text-mocha">
        <AlertCircle className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="mt-4 font-editorial text-2xl font-semibold text-mocha">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-mocha-light">{description}</p>
      {onRetry && (
        <div className="mt-6">
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try Again
          </Button>
        </div>
      )}
    </div>
  );
}
