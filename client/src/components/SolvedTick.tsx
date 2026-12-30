import { motion } from 'motion/react';

/** A tick that draws itself when a ticket is solved. */
export function SolvedTick() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-14 shrink-0 text-good">
      <motion.circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="3.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, ease: 'easeOut' }} />
      <motion.path d="m14.500 24.500 6.500 6.500 13-14" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: 0.4, duration: 0.3 }} />
    </svg>
  );
}
