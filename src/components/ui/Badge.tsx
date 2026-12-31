import type { ReactNode } from 'react';

type BadgeTone = 'mocha' | 'rose' | 'gold' | 'ivory' | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  mocha: 'bg-mocha/10 text-mocha border-mocha/20',
  rose: 'bg-dusty-rose-soft text-mocha border-dusty-rose/35',
  gold: 'bg-champagne-soft text-mocha border-champagne/45',
  ivory: 'bg-ivory text-mocha border-mocha/15',
  neutral: 'bg-white text-mocha-light border-mocha/15',
};

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}

export function Badge({
  children,
  tone = 'ivory',
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.12em] ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
