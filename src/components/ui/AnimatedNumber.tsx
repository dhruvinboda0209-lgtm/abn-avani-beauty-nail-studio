import { useEffect, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  durationMs?: number;
}

/**
 * Subtle luxury KPI count-up for numeric dashboard statistics.
 * Immediately displays the exact value when prefers-reduced-motion is enabled.
 */
export function AnimatedNumber({
  value,
  durationMs = 480,
}: AnimatedNumberProps) {
  const safeTarget = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const [displayState, setDisplayState] = useState<{
    target: number;
    current: number;
  }>({ target: safeTarget, current: safeTarget });

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof requestAnimationFrame === 'undefined' ||
      safeTarget === 0 ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(safeTarget * eased);
      setDisplayState({ target: safeTarget, current: nextVal });

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs, safeTarget]);

  const renderedValue =
    displayState.target === safeTarget ? displayState.current : safeTarget;

  return <>{renderedValue}</>;
}
