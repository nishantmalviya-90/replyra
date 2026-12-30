import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, BookOpen, Lock, Sparkles, Star, UserRound } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { Composer } from '../components/Composer.tsx';
import { SolvedTick } from '../components/SolvedTick.tsx';
import { AssistantAvatar, Avatar, Button, buttonClass, CategoryTag, Dots, LoadError, Notice, PriorityBadge, Select, StatusLabel } from '../components/ui.tsx';
import { api, ApiError } from '../lib/api.ts';
import { useAuth } from '../lib/auth.tsx';
import { deadline, fullDate, LABELS, timeAgo } from '../lib/format.ts';
import { useTyping } from '../lib/live.ts';
import { SITE } from '../lib/site.ts';
import { useToast } from '../lib/toast.tsx';
import type { Message, Ticket, TicketDetail as Detail, User } from '../lib/types.ts';

export function TicketDetail() {
  const id = Number(useParams().id);
  const { user } = useAuth();
  const staff = user!.role !== 'customer';
  const { data, error, refetch } = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => api.get<Detail>(`/tickets/${id}`),
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  });

  const typing = useTyping(id, user!.id);
  const subject = data?.ticket.subject;
  useEffect(() => {
    if (subject) document.title = `${subject} | ${SITE.name}`;
  }, [subject]);

  if (error && !data) {
    return error instanceof ApiError && error.status === 404 ? (
      <Notice title="Ticket not found" action={<Link to="/app/tickets" className={buttonClass('outline')}>Back to tickets</Link>}>{error.message}</Notice>
    ) : (
      <LoadError error={error} retry={refetch} />
    );
  }
  if (!data) return <div role="status" aria-label="Loading ticket" className="space-y-4"><div className="skeleton h-12 w-2/3 rounded-lg" /><div className="skeleton h-40 rounded-xl" /><div className="skeleton h-28 rounded-xl" /></div>;

  const { ticket, messages, events } = data;
  const first: Message = {
    id: 0, body: ticket.description, is_internal: false, is_ai: false, article_id: null, created_at: ticket.created_at,
    author_id: ticket.customer_id, author_name: ticket.customer_name, author_role: 'customer',
  };
  // Messages and history share one timeline, oldest first
  const timeline = [
    ...[first, ...messages].map((message) => ({ at: Date.parse(message.created_at), key: `m${message.id}`, node: <Bubble message={message} mine={message.author_id === user!.id} /> })),
    ...events.map((event) => ({ at: Date.parse(event.created_at), key: `e${event.id}`, node: <p className="pl-12 text-base text-muted">{event.actor_name ?? 'The system'} {event.detail}, {timeAgo(event.created_at)}</p> })),
  ].sort((a, b) => a.at - b.at);

  return (
    <>
      <Link to="/app/tickets" className="mb-3 inline-flex min-h-11 items-center gap-2 font-medium text-muted hover:text-ink"><ArrowLeft aria-hidden className="size-5" />All tickets</Link>
      <h1 className="display text-3xl break-words">{ticket.subject}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-muted">
        <span>#{ticket.id}</span>
        <span className="text-ink"><StatusLabel value={ticket.status} forCustomer={!staff} /></span>
        {staff && <PriorityBadge value={ticket.priority} />}
        <CategoryTag value={ticket.category} />
        <span>Opened {timeAgo(ticket.created_at)}</span>
      </div>

      <div className={`mt-7 grid gap-6 ${staff ? 'lg:grid-cols-[1fr_17rem]' : 'max-w-3xl'}`}>
        {staff && <Panel ticket={ticket} user={user!} />}
        <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
          <ol className="space-y-5">
            {timeline.map(({ key, node }) => <motion.li key={key} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>{node}</motion.li>)}
          </ol>
          <AnimatePresence>
            {ticket.ai_state === 'checking' && (
              <motion.div key="checking" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-3">
                <AssistantAvatar /><Dots>{staff ? 'The assistant is checking the help articles' : 'Looking for an answer in our help articles'}</Dots>
              </motion.div>
            )}
            {typing && (
              <motion.div key="typing" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pl-12"><Dots>{typing} is typing</Dots></motion.div>
            )}
          </AnimatePresence>
          {!staff && ticket.ai_state === 'answered' && <AssistantQuestion ticket={ticket} />}
          {!staff && ticket.status === 'resolved' && <Rating ticket={ticket} />}
          <Composer key={ticket.id} ticket={ticket} staff={staff} />
        </div>
      </div>
    </>
  );
}

function Bubble({ message, mine }: { message: Message; mine: boolean }) {
  const staff = message.author_role !== 'customer';
  return (
    <article className="flex gap-3">
      {message.is_ai ? <AssistantAvatar /> : <Avatar name={message.author_name} staff={staff} />}
      <div className="min-w-0 grow">
        <header className="mb-1 flex flex-wrap items-baseline gap-x-3">
          <h2 className="font-semibold">{mine ? 'You' : message.author_name}</h2>
          <time dateTime={message.created_at} className="text-base text-muted">{fullDate(message.created_at)}</time>
          {message.is_ai && <span className="text-base text-muted">AI, answers from our help articles</span>}
          {message.is_internal && <span className="flex items-center gap-1 text-base font-semibold text-high"><Lock aria-hidden className="size-3.5" />Internal note</span>}
          {message.used_ai_draft && <span className="flex items-center gap-1 text-base text-muted"><Sparkles aria-hidden className="size-3.5" />Started as an AI draft</span>}
        </header>
        <div className={`rounded-xl rounded-tl-sm px-4 py-3 break-words whitespace-pre-wrap ${message.is_internal ? 'border border-dashed border-high bg-high-soft' : message.is_ai ? 'border border-mark bg-surface' : staff ? 'bg-brand-soft' : 'border border-line bg-surface'}`}>{message.body}</div>
        {message.article_id && <Link to={`/help/${message.article_id}`} className="mt-1 inline-flex min-h-11 items-center gap-2 font-medium text-brand underline underline-offset-4"><BookOpen aria-hidden className="size-4" />Read the full article</Link>}
      </div>
    </article>
  );
}

const AI_NOTE: Partial<Record<Ticket['ai_state'], string>> = {
  answered: 'The assistant answered. Waiting for the customer to say if it worked.',
  solved: 'Solved by the assistant, without an agent.',
  handed_over: 'This one needs a person.',
};

/** Under an assistant answer, the customer decides what happens next. */
function AssistantQuestion({ ticket }: { ticket: Ticket }) {
  const queryClient = useQueryClient();
  const showToast = useToast();
  const answer = useMutation({
    mutationFn: (solved: boolean) => api.post(`/tickets/${ticket.id}/assistant`, { solved }),
    onSuccess: (_data, solved) => !solved && showToast('Passed to our team. A person will reply here.'),
    onError: (err) => showToast(err.message, { tone: 'error' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['ticket', ticket.id] }),
  });
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} aria-label="Did this answer help?" className="rounded-xl bg-sunk p-4 sm:ml-12">
      <p className="text-lg font-bold">Did this solve it?</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button busy={answer.isPending && answer.variables} disabled={answer.isPending} onClick={() => answer.mutate(true)}>Yes, it is solved</Button>
        <Button kind="outline" busy={answer.isPending && !answer.variables} disabled={answer.isPending} onClick={() => answer.mutate(false)}><UserRound aria-hidden className="size-4" />No, talk to a person</Button>
      </div>
    </motion.section>
  );
}

function Panel({ ticket, user }: { ticket: Ticket; user: User }) {
  const queryClient = useQueryClient();
  const showToast = useToast();
  const { data } = useQuery({
    queryKey: ['staff'],
    queryFn: () => api.get<{ staff: Pick<User, 'id' | 'name' | 'is_demo'>[] }>('/users/staff'),
  });
  const update = useMutation({
    mutationFn: (changes: object) => api.patch(`/tickets/${ticket.id}`, changes),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['ticket', ticket.id] }),
    onError: (err) => showToast(err.message, { tone: 'error' }),
  });
  // While a change is being saved, show the new value at once
  const shown = { ...ticket, ...(update.isPending ? (update.variables as Partial<Ticket>) : {}) };
  const due = deadline(ticket.due_at);
  const choices = (values: string[]) => values.map((v): [string, string] => [v, LABELS[v]!]);
  const demoTicket = ticket.customer_email.endsWith('@demo.test');
  const team = (data?.staff ?? []).filter((person) => person.is_demo === demoTicket);

  return (
    <aside aria-label="Ticket details" className="h-fit space-y-5 rounded-xl border border-line bg-surface p-4 lg:sticky lg:top-6 lg:col-start-2">
      {ticket.ai_summary && (
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-brand"><Sparkles aria-hidden className="size-4" />{ticket.ai_source === 'gemini' ? 'AI summary' : 'Quick summary'}</h2>
          <p className="mt-1">{ticket.ai_summary}</p>
        </div>
      )}
      {AI_NOTE[ticket.ai_state] && <p className="flex gap-2 text-base"><Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />{AI_NOTE[ticket.ai_state]}</p>}
      {ticket.status !== 'resolved' && ticket.ai_state !== 'answered' && <p className={`font-semibold ${due.late ? 'text-urgent' : ''}`}>{due.text}</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
        <Select label="Status" value={shown.status} options={choices(['open', 'pending', 'resolved'])} onChange={(e) => update.mutate({ status: e.target.value })} />
        <Select label="Priority" value={shown.priority} options={choices(['urgent', 'high', 'normal', 'low'])} onChange={(e) => update.mutate({ priority: e.target.value })} />
        <Select label="Category" value={shown.category} options={choices(['billing', 'technical', 'account', 'orders', 'general'])} onChange={(e) => update.mutate({ category: e.target.value })} />
        <Select
          label="Assigned to"
          value={shown.assignee_id ?? ''}
          options={[['', 'Nobody'], ...team.map((p): [string, string] => [String(p.id), p.id === user.id ? `${p.name} (you)` : p.name])]}
          onChange={(e) => update.mutate({ assignee_id: e.target.value ? Number(e.target.value) : null })}
        />
      </div>
      <div>
        <h2 className="text-base text-muted">Customer</h2>
        <p className="font-semibold">{ticket.customer_name}</p>
        <p className="text-base break-all text-muted">{ticket.customer_email}</p>
      </div>
      {ticket.rating && <p className="font-semibold">Rated {ticket.rating} out of 5</p>}
    </aside>
  );
}

function Rating({ ticket }: { ticket: Ticket }) {
  const queryClient = useQueryClient();
  const showToast = useToast();
  const rate = useMutation({
    mutationFn: (rating: number) => api.post(`/tickets/${ticket.id}/rating`, { rating }),
    onSuccess: () => showToast('Rating saved. Thank you.'),
    onError: (err) => showToast(err.message, { tone: 'error' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['ticket', ticket.id] }),
  });
  const value = (rate.isPending ? rate.variables : ticket.rating) ?? 0;
  return (
    <fieldset className="flex items-center gap-4 rounded-xl bg-good-soft p-4">
      <SolvedTick />
      <div>
      <legend className="sr-only">Rate the help you got</legend>
      <p className="font-semibold">{ticket.rating ? 'Your rating' : 'This ticket is resolved. How was the help?'}</p>
      <div className="mt-1 -ml-2 flex">
        {[1, 2, 3, 4, 5].map((star) => (
          <motion.button key={star} type="button" whileTap={{ scale: 0.8 }} onClick={() => rate.mutate(star)} aria-label={`${star} out of 5`} aria-pressed={value === star} className="grid size-11 place-items-center">
            <Star aria-hidden className={`size-7 transition-colors ${star <= value ? 'fill-mark text-mark' : 'text-muted'}`} />
          </motion.button>
        ))}
      </div>
      </div>
    </fieldset>
  );
}
