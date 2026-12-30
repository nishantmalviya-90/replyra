import { useSyncExternalStore } from 'react';

const root = document.documentElement;
const listeners = new Set<() => void>();

/** Changes between dark and light. The new colors open as a circle from the point the person clicked. */
export function toggleTheme(origin?: { x: number; y: number }) {
  const dark = !root.classList.contains('dark');
  const apply = () => {
    root.classList.toggle('dark', dark);
    listeners.forEach((listener) => listener());
  };
  try {
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  } catch {
    // Storage can be blocked in private mode. The theme still changes for this visit.
  }

  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return apply();
  const { x, y } = origin ?? { x: innerWidth / 2, y: 0 };
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document
    .startViewTransition(apply)
    .ready.then(() =>
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
    )
    .catch(() => {}); // a second click can cancel the first animation, which is fine
}

export const useIsDark = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => root.classList.contains('dark'),
  );
