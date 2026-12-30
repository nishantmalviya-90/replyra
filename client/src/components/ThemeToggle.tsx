import { Moon, Sun } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { toggleTheme, useIsDark } from '../lib/theme.ts';

export function ThemeToggle() {
  const dark = useIsDark();
  const Icon = dark ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect();
        toggleTheme({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
      }}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="grid size-11 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-sunk hover:text-ink"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={String(dark)} initial={{ rotate: -90, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }} exit={{ rotate: 90, scale: 0.4 }} transition={{ duration: 0.15 }}>
          <Icon aria-hidden className="size-5" />
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
