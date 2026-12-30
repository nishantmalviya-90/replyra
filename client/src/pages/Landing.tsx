import { BookOpen, ChevronDown, Lock, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useDemoLogin } from '../lib/demo.ts';
import { Footer } from '../components/Footer.tsx';
import { Journey } from '../components/Journey.tsx';
import { Header } from '../components/Header.tsx';
import { TriageTicket } from '../components/TriageTicket.tsx';
import { AssistantAvatar, Avatar, Button, PriorityBadge, StatusLabel } from '../components/ui.tsx';
import type { Role } from '../lib/types.ts';

const DEMOS: [Role, string, string][] = [
  ['customer', 'Customer', 'Open a ticket, follow the conversation and rate the help you got.'],
  ['agent', 'Support agent', 'Work through the queue, ask AI for a draft and leave notes for your team.'],
  ['admin', 'Admin', 'Read the reports, assign work and see who has access.'],
];

const FAQ = [
  ['Does the AI reply to customers by itself?', 'Only to simple questions that a help article answers, such as resetting a password. The reply is marked as AI, and one button brings in a person.'],
  ['What will the AI never handle alone?', 'Refunds, payments, hacked accounts, damaged orders and anything urgent. Those rules are written in code, so the AI cannot decide otherwise.'],
  ['What happens if the AI service is down?', 'Built-in rules take over at once. Tickets still get a team, a priority and a deadline, and simple questions are still matched to help articles.'],
  ['Can I use the demo without signing up?', 'Yes. Pick a role in the demo section and you are in. The demo company is fictional and its data resets about once a day.'],
  ['Who can read my tickets?', 'Only you and the real support team. Visitors who use the demo accounts cannot see tickets from real accounts.'],
  ['How are deadlines decided?', 'By priority: 4 hours for urgent, 8 for high, 24 for normal and 72 for low. If an agent changes the priority, the deadline moves with it.'],
] as const;

const HEADLINE = 'Simple questions answered. Hard ones sorted.';

export function Landing() {
  const { hash } = useLocation();
  const demo = useDemoLogin();

  // Links such as /#faq also work when the visitor comes from another page
  useEffect(() => {
    if (hash) document.querySelector(hash)?.scrollIntoView();
  }, [hash]);

  return (
    <>
      <Header />
      <main>
        <section className="aurora">
          <span aria-hidden className="glow" />
          <div className="mx-auto grid max-w-6xl items-center gap-x-14 gap-y-10 px-4 pt-14 pb-10 sm:px-6 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1.15fr_1fr] lg:py-16">
            <div>
              <h1 aria-label={HEADLINE} className="display text-[clamp(2.4rem,6.2vw,4.4rem)]">
                {HEADLINE.split(' ').map((word, i) => (
                  <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.14em] align-bottom -mb-[0.14em]">
                    <motion.span className="inline-block" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: 0.05 + i * 0.055, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>{word}&nbsp;</motion.span>
                  </span>
                ))}
              </h1>
              <p className="mt-5 max-w-lg text-xl text-white/90">The assistant replies in seconds when a help article has the answer. Everything else arrives sorted, with a deadline and a draft.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button kind="mark" busy={demo.isPending} onClick={() => demo.mutate('customer')} className="px-6 text-lg">Try it as a customer</Button>
                <Button busy={demo.isPending} onClick={() => demo.mutate('agent')} className="border border-white/45 bg-transparent! px-6 text-lg text-white! hover:border-white">Open the agent desk</Button>
              </div>
            </div>
            <motion.div initial={{ opacity: 0, y: 40, rotate: 2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.25, type: 'spring', stiffness: 90, damping: 16 }}><TriageTicket /></motion.div>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-4 pt-20 pb-10 sm:px-6 lg:pt-28">
          <h2 className="display max-w-2xl text-4xl sm:text-5xl">From first message to solved</h2>
          <Journey />
        </section>

        <section id="features" className="bg-surface">
          <div className="mx-auto max-w-6xl space-y-20 px-4 py-20 sm:px-6 lg:space-y-28 lg:py-28">
            <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
              <AssistantPreview />
              <div className="max-lg:order-first">
                <h2 className="display text-4xl sm:text-5xl">An assistant that knows its limits</h2>
                <p className="mt-4 text-lg text-muted">It answers only from articles your team wrote, and links to them. If the topic involves money or account safety, or the customer asks, it steps aside for a person.</p>
              </div>
            </div>
            <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
              <div>
                <h2 className="display text-4xl sm:text-5xl">For the rest, AI writes the draft. You keep the pen.</h2>
                <p className="mt-4 text-lg text-muted">Ask for a draft and it lands in the reply box, ready to edit. It never promises a refund or a date that your agent has not confirmed, and it never sends itself.</p>
              </div>
              <DraftPreview />
            </div>
            <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
              <QueuePreview />
              <div className="max-lg:order-first">
                <h2 className="display text-4xl sm:text-5xl">The queue moves while you watch</h2>
                <p className="mt-4 text-lg text-muted">New tickets, replies and changes show up on every open screen without a refresh. Sort by deadline and the next thing to do is always at the top.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="demo" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <h2 className="display text-4xl sm:text-5xl">Look around as anyone</h2>
          <p className="mt-4 max-w-xl text-lg text-muted">Open two roles in two different browsers and watch a ticket travel between them. No signup needed.</p>
          <ul className="mt-10 divide-y divide-line border-y border-line">
            {DEMOS.map(([role, title, text]) => (
              <li key={role} className="grid items-center gap-x-8 gap-y-3 py-6 sm:grid-cols-[13rem_1fr_auto]">
                <h3 className="text-2xl font-bold">{title}</h3>
                <p className="text-muted">{text}</p>
                <Button kind="outline" busy={demo.isPending && demo.variables === role} disabled={demo.isPending} onClick={() => demo.mutate(role)}>Enter as {role}</Button>
              </li>
            ))}
          </ul>
        </section>

        <section id="faq" className="mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-4 pb-24 sm:px-6 lg:grid-cols-[1fr_1.7fr]">
          <h2 className="display text-4xl sm:text-5xl">Questions people ask first</h2>
          <div className="divide-y divide-line border-y border-line">
            {FAQ.map(([question, answer]) => (
              <details key={question} name="faq" className="group">
                <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDown aria-hidden className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <p className="max-w-prose pb-5 text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="aurora">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-8 px-4 py-16 sm:px-6 lg:py-24">
            <h2 className="display max-w-xl text-4xl sm:text-5xl">Send your first message and see who answers</h2>
            <Button kind="mark" busy={demo.isPending} onClick={() => demo.mutate('customer')} className="px-6 text-lg">Try it as a customer</Button>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

function AssistantPreview() {
  const show = (delay: number) => ({ variants: { before: { opacity: 0, y: 16 }, after: { opacity: 1, y: 0, transition: { delay, duration: 0.4 } } } });
  return (
    <motion.figure initial="before" whileInView="after" viewport={{ once: true, amount: 0.6 }} className="space-y-4 rounded-xl bg-page p-4 sm:p-6">
      <div className="flex gap-3"><Avatar name="Imran Shaikh" /><p className="rounded-xl rounded-tl-sm bg-surface px-4 py-3">Can I exchange this for a bigger size?</p></div>
      <motion.div {...show(0.4)} className="flex gap-3">
        <AssistantAvatar />
        <div className="rounded-xl rounded-tl-sm border border-mark bg-surface px-4 py-3">
          <p>Yes, within 10 days of delivery. Open My orders, choose the item, then Exchange, and pick the new size.</p>
          <p className="mt-2 flex items-center gap-2 text-base text-muted"><BookOpen aria-hidden className="size-4 shrink-0" />From: Exchange for another size</p>
        </div>
      </motion.div>
      <motion.div {...show(1)} aria-hidden className="flex flex-wrap gap-2 pl-12 font-semibold">
        <span className="rounded-lg bg-brand px-4 py-2 text-on-brand">Yes, it is solved</span>
        <span className="rounded-lg border border-line bg-surface px-4 py-2">No, talk to a person</span>
      </motion.div>
    </motion.figure>
  );
}

const DRAFT = 'Hi Ananya, thank you for writing in. I can see both payments and I am checking the second one now. Could you share the transaction ID, so I can match it quickly?';

function DraftPreview() {
  return (
    <figure className="rounded-xl bg-page p-4 sm:p-6">
      <div className="flex gap-3">
        <Avatar name="Ananya Rao" />
        <p className="rounded-xl rounded-tl-sm bg-surface px-4 py-3">My card was charged twice for order 48213. Please refund the extra one.</p>
      </div>
      <div className="mt-4 rounded-xl border-2 border-brand bg-surface p-4">
        <p className="mb-2 flex items-center gap-2 font-semibold text-brand"><Sparkles aria-hidden className="size-4" />Draft, not sent yet</p>
        <motion.p initial="hidden" whileInView="shown" viewport={{ once: true, amount: 0.8 }} transition={{ staggerChildren: 0.035 }}>
          {DRAFT.split(' ').map((word, i) => (
            <motion.span key={i} variants={{ hidden: { opacity: 0 }, shown: { opacity: 1 } }}>{word} </motion.span>
          ))}
        </motion.p>
      </div>
      <figcaption className="mt-4 flex items-center gap-2 text-base text-muted"><Lock aria-hidden className="size-4 shrink-0" />Customers see a reply only after an agent sends it.</figcaption>
    </figure>
  );
}

function QueuePreview() {
  const rows = [
    ['Charged twice for the same order', 'Ananya Rao', 'urgent', 'open', 'Due in 2 h 30 min'],
    ['App crashes when I open my cart', 'Rohan Gupta', 'high', 'open', 'Due in 5 h'],
    ['Received the wrong item', 'Sneha Pillai', 'high', 'pending', 'Due in 6 h 15 min'],
  ] as const;
  return (
    <motion.div initial="before" whileInView="after" viewport={{ once: true, amount: 0.6 }} role="img" aria-label="Example queue: three tickets sorted by deadline, the most urgent first" className="space-y-2.5 overflow-hidden rounded-xl bg-page p-4 sm:p-6">
      {rows.map(([subject, name, priority, status, due], i) => (
        <motion.div
          key={subject}
          // The two older tickets slide down, and the new urgent one arrives at the top
          variants={{ before: i === 0 ? { x: '-105%', opacity: 0 } : { y: -64 }, after: { x: 0, y: 0, opacity: 1 } }}
          transition={{ type: 'spring', stiffness: 120, damping: 20, delay: i === 0 ? 0.45 : 0.25 }}
          className="rounded-lg bg-surface p-4"
        >
          <div className="flex items-start justify-between gap-3"><p className="font-semibold">{subject}</p><PriorityBadge value={priority} /></div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 text-base text-muted"><span>{name}</span><StatusLabel value={status} /><span className="ml-auto">{due}</span></div>
        </motion.div>
      ))}
    </motion.div>
  );
}
