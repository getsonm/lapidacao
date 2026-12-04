import {useEffect, useRef, useState} from 'react';

interface AnimatedNumberProps {
  value: number;
  formatter: (val: number) => string;
  className?: string;
}

export function AnimatedNumber({value, formatter, className}: AnimatedNumberProps) {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const previousRef = useRef<number>(value);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const startVal = previousRef.current;
    const targetVal = value;

    if (Math.abs(targetVal - startVal) < 0.001) {
      setDisplayValue(targetVal);
      previousRef.current = targetVal;
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setDisplayValue(targetVal);
      previousRef.current = targetVal;
      return;
    }

    const duration = 380;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // ease-out-quint
      const eased = 1 - Math.pow(1 - progress, 5);
      const current = startVal + (targetVal - startVal) * eased;
      setDisplayValue(current);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        previousRef.current = targetVal;
        setDisplayValue(targetVal);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      previousRef.current = targetVal;
    };
  }, [value]);

  return <span className={className}>{formatter(displayValue)}</span>;
}
