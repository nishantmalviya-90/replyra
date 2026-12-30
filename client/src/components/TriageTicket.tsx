import { useMutation } from '@tanstack/react-query';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { useState, type FormEvent, type PointerEvent } from 'react';
import { api } from '../lib/api.ts';
import { duration, LABELS, SLA_HOURS } from '../lib/format.ts';
import type { TryResult } from '../lib/types.ts';
import { Button, PriorityBadge } from './ui.tsx';

const EXAMPLES: [label: string, text: string][] = [
  ['Double payment', 'I was charged twice for order 48213. Please refund the extra payment, I need the money back today!'],
  ['Forgot password', 'Hi, I forgot my password. How do I reset it?'],
  ['OTP problem', 'Subah se login nahi ho pa raha, OTP nahi aaya. Jaldi check kijiye.'],
];
const FIRST_RESULT: TryResult = { category: 'billing', priority: 'urgent', summary: '', source: 'rules', article: null };

/** The hero demo: a paper ticket. Sorting the message prints its stub. */
export function TriageTicket() {
  const [text, setText] = useState(EXAMPLES[0]![1]);
  const [result, setResult] = useState<TryResult | null>(FIRST_RESULT);
  const sort = useMutation({
    mutationFn: (message: string) => api.post<TryResult>('/try-triage', { text: message }),
    onSuccess: setResult,
  });

  // The ticket leans a little towards the mouse. Touch screens and reduced motion skip this.
  const reduced = useReducedMotion();
  const spring = { stiffness: 140, damping: 18 };
  const rotateX = useSpring(useMotionValue(0), spring);
  const rotateY = useSpring(useMotionValue(0), spring);
  function lean(e: PointerEvent<HTMLDivElement>) {
    if (reduced || e.pointerType !== 'mouse') return;
    const box = e.currentTarget.getBoundingClientRect();
    rotateY.set(((e.clientX - box.x) / box.width - 0.5) * 9);
    rotateX.set((0.5 - (e.clientY - box.y) / box.height) * 7);
  }
  function rest() {
    rotateX.set(0);
    rotateY.set(0);
  }

  function change(value: string) {
    setText(value);
    setResult(null);
    sort.reset();
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    setResult(null);
    sort.mutate(text);
  }

  return (
    <div className="w-full max-w-md md:max-lg:max-w-none text-paper-ink [perspective:900px]" onPointerMove={lean} onPointerLeave={rest}>
      <motion.div style={{ rotateX, rotateY }}>
      <form onSubmit={submit} className="notch-bottom rounded-t-xl bg-white p-5 pb-7 sm:p-6 sm:pb-8">
        <label htmlFor="try-message" className="text-lg font-bold">Write to support as a customer</label>
        <textarea
          id="try-message"
          value={text}
          onChange={(e) => change(e.target.value)}
          minLength={10}
          maxLength={600}
          required
          rows={4}
          className="mt-3 w-full resize-none rounded-lg bg-paper-soft p-3.5 text-paper-ink"
        />
        <div className="mt-2 flex flex-wrap gap-x-4">
          {EXAMPLES.map(([label, example]) => (
            <button key={label} type="button" onClick={() => change(example)} aria-pressed={text === example} className="min-h-11 font-medium text-paper-brand underline decoration-paper-brand/35 underline-offset-4 hover:decoration-current aria-pressed:text-paper-ink aria-pressed:no-underline">
              {label}
            </button>
          ))}
        </div>
        <Button type="submit" kind="mark" busy={sort.isPending} className="mt-2 w-full">Sort this message</Button>
      </form>

      <div aria-live="polite" className="min-h-40">
        <AnimatePresence mode="wait">
          {result && (
            <motion.div
              key={`${result.category}-${result.priority}-${result.article?.id}`}
              initial={{ rotateX: -88, opacity: 0.6 }}
              animate={{ rotateX: 0, opacity: 1 }}
              exit={{ y: 28, rotate: 3, opacity: 0, transition: { duration: 0.18 } }}
              transition={{ type: 'spring', stiffness: 150, damping: 17, delay: 0.1 }}
              className="notch-top origin-top rounded-b-xl bg-mark px-5 pt-6 pb-5 sm:px-6"
            >
              <dl className="grid grid-cols-3 gap-3">
                <div><dt className="text-base">Team</dt><dd className="text-xl font-bold">{LABELS[result.category]}</dd></div>
                <div><dt className="mb-0.5 text-base">Priority</dt><dd className="light-badge"><PriorityBadge value={result.priority} /></dd></div>
                <div><dt className="text-base">Solve within</dt><dd className="text-xl font-bold">{duration(SLA_HOURS[result.priority] * 60)}</dd></div>
              </dl>
              <p className="mt-3 border-t border-dashed border-paper-ink/40 pt-3 text-base">
                {result.article ? <><strong>The assistant answers now</strong>, from the article “{result.article.title}”.</> : <><strong>A person answers this one.</strong> AI only prepares the draft.</>}
              </p>
            </motion.div>
          )}
          {sort.isError && (
            <motion.p key="error" role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-b-xl bg-white/15 p-5 text-white">{sort.error.message}</motion.p>
          )}
        </AnimatePresence>
      </div>
      </motion.div>
    </div>
  );
}
