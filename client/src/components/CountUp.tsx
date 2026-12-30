import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

/** Counts from the old number to the new one. */
export function CountUp({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const from = useRef(shown);
  useEffect(() => {
    if (reduced) return setShown(value);
    const controls = animate(from.current, value, {
      duration: 0.7,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (n) => {
        from.current = n;
        setShown(Math.round(n));
      },
    });
    return () => controls.stop();
  }, [value, reduced]);
  return <span className="tabular-nums">{shown}</span>;
}
