import { Check, Sparkles, Star } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { AssistantAvatar, Avatar, CategoryTag, PriorityBadge } from './ui.tsx';

const STEPS = [
  ['A customer writes', 'They describe the problem in their own words, in English, Hindi or Hinglish. There is no category menu to guess from.'],
  ['The desk sorts it', 'The message gets a team, a priority and a deadline while it is being saved.'],
  ['Simple questions get an answer now', 'If a help article covers it, the assistant replies in seconds. The customer says whether it worked.'],
  ['The rest goes to a person', 'Refunds, payments and account safety always reach an agent. AI prepares a draft, the agent decides what to send.'],
  ['Everyone sees how it went', 'Ratings and reports show what customers ask about and where the team is late.'],
] as const;

const rise = { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 } };
const Say = ({ children }: { children: ReactNode }) => <p className="rounded-xl rounded-tl-sm bg-page px-4 py-2.5">{children}</p>;
const Customer = ({ name, children }: { name: string; children: ReactNode }) => <div className="flex gap-3"><Avatar name={name} /><Say>{children}</Say></div>;

const SCENES: ReactNode[] = [
  <Customer name="Ananya Rao">Mera payment do baar kat gaya, order 48213. Please help!</Customer>,
  <>
    <Customer name="Ananya Rao">Mera payment do baar kat gaya, order 48213. Please help!</Customer>
    <div className="mt-5 flex flex-wrap items-center gap-3">
      {[<CategoryTag value="billing" />, <PriorityBadge value="urgent" />, <span className="font-semibold">Due in 4 h</span>].map((item, i) => (
        <motion.span key={i} initial={{ opacity: 0, scale: 1.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.2 + i * 0.18, type: 'spring', stiffness: 380, damping: 22 }}>{item}</motion.span>
      ))}
    </div>
  </>,
  <>
    <Customer name="Rohan Gupta">I forgot my password. How do I reset it?</Customer>
    <motion.div {...rise} transition={{ delay: 0.35 }} className="mt-4 flex gap-3"><AssistantAvatar /><Say>Hi Rohan, open the login page and choose “Forgot password”. We will email you a link.</Say></motion.div>
    <motion.p {...rise} transition={{ delay: 0.8 }} className="mt-4 flex items-center gap-2 pl-12 font-semibold text-good"><Check aria-hidden className="size-5" />Rohan said this solved it</motion.p>
  </>,
  <>
    <Customer name="Ananya Rao">Mera payment do baar kat gaya, order 48213. Please help!</Customer>
    <motion.div {...rise} transition={{ delay: 0.3 }} className="mt-4 flex gap-3">
      <Avatar name="Kabir Sethi" staff />
      <div className="rounded-xl rounded-tl-sm border-2 border-brand px-4 py-2.5"><p className="flex items-center gap-2 font-semibold text-brand"><Sparkles aria-hidden className="size-4" />Draft for Kabir</p><p>Hi Ananya, main dono payments check kar raha hoon. Transaction ID bhej dijiye.</p></div>
    </motion.div>
  </>,
  <>
    <p className="font-semibold">Solved before the deadline</p>
    <div className="mt-2 h-4 overflow-hidden rounded-full bg-sunk"><motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className="h-full w-[86%] origin-left rounded-full bg-brand" /></div>
    <p className="mt-6 font-semibold">Rating from Ananya</p>
    <div className="mt-1 flex gap-1">{[0, 1, 2, 3, 4].map((i) => <motion.span key={i} initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.3 + i * 0.09, type: 'spring', stiffness: 400, damping: 16 }}><Star aria-hidden className="size-8 fill-mark text-mark" /></motion.span>)}</div>
  </>,
];

/** The picture stays in view while the steps scroll past, and changes with each step. */
export function Journey() {
  const [active, setActive] = useState(0);
  return (
    <div className="mt-10 grid gap-x-16 lg:grid-cols-2">
      <div className="sticky top-16 z-10 -mx-4 h-fit bg-page px-4 py-4 lg:top-[22vh] lg:order-last lg:mx-0 lg:p-0">
        <div aria-hidden className="grid h-60 content-center overflow-hidden rounded-2xl border border-line bg-surface p-5 sm:p-8 lg:h-[24rem] lg:text-lg">
          <AnimatePresence mode="wait">
            <motion.div key={active} initial={{ opacity: 0, x: 28 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -28 }} transition={{ duration: 0.22 }}>{SCENES[active]}</motion.div>
          </AnimatePresence>
        </div>
        <div aria-hidden className="mt-3 flex gap-1.5">{STEPS.map((_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= active ? 'bg-brand' : 'bg-line'}`} />)}</div>
      </div>
      <ol>
        {STEPS.map(([title, text], i) => (
          <motion.li key={title} onViewportEnter={() => setActive(i)} viewport={{ margin: '-55% 0px -40% 0px' }} className="flex min-h-[38vh] flex-col justify-center lg:min-h-[58vh]">
            <h3 className={`text-2xl font-bold transition-colors duration-300 sm:text-3xl ${active === i ? '' : 'text-muted'}`}>{i + 1}. {title}</h3>
            <p className="mt-2 max-w-md text-lg text-muted">{text}</p>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
