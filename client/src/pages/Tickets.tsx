import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, Sparkles } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, buttonClass, CategoryIcon, inputClass, LoadError, Notice, PageTitle, PriorityBadge, Select, StatusLabel } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { useAuth } from '../lib/auth.tsx';
import { deadline, LABELS, timeAgo } from '../lib/format.ts';
import type { Ticket, TicketList } from '../lib/types.ts';

const options = (all: string, values: string[]): [string, string][] => [['all', all], ...values.map((v): [string, string] => [v, LABELS[v]!])];

export function Tickets() {
  const { user } = useAuth();
  const staff = user!.role !== 'customer';
  // Filters live in the URL, so a filtered view can be refreshed, shared or reached with Back
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const { data, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ['tickets', query],
    queryFn: () => api.get<TicketList>(`/tickets?${query}`),
    placeholderData: keepPreviousData,
  });

  function set(name: string, value: string) {
    setParams((old) => {
      const next = new URLSearchParams(old);
      if (!value || value === 'all') next.delete(name);
      else next.set(name, value);
      if (name !== 'page') next.delete('page');
      return next;
    }, { replace: name === 'search' });
  }

  const filtered = [...params.keys()].some((key) => key !== 'sort' && key !== 'page');
  const pick = (name: string, label: string, choices: [string, string][]) => (
    <Select label={label} hideLabel options={choices} value={params.get(name) ?? choices[0]![0]} onChange={(e) => set(name, e.target.value)} className="min-w-36 flex-1" />
  );

  return (
    <>
      <PageTitle title={staff ? 'Tickets' : 'My tickets'}>
        {!staff && <Link to="/app/new" className={buttonClass('primary')}>New ticket</Link>}
      </PageTitle>

      <div className="mb-5 space-y-2.5">
        <SearchBox value={params.get('search') ?? ''} onChange={(value) => set('search', value)} />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {pick('status', 'Status', options('Any status', ['open', 'pending', 'resolved']))}
          {staff && pick('priority', 'Priority', options('Any priority', ['urgent', 'high', 'normal', 'low']))}
          {staff && pick('category', 'Category', options('Any category', ['billing', 'technical', 'account', 'orders', 'general']))}
          {staff && pick('assistant', 'AI assistant', [['all', 'Any AI status'], ['answered', 'Answered by AI'], ['solved', 'Solved by AI'], ['handed_over', 'Passed to a person']])}
          {staff && pick('assignee', 'Assigned to', [['all', 'Anyone'], ['me', 'Assigned to me'], ['none', 'Not assigned']])}
          {pick('sort', 'Sort', [['newest', 'Latest activity'], ['due', 'Deadline first'], ['oldest', 'Oldest first']])}
        </div>
      </div>

      {error && !data ? (
        <LoadError error={error} retry={refetch} />
      ) : !data ? (
        <div role="status" aria-label="Loading tickets" className="space-y-2.5">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-[5.5rem] rounded-xl" />)}</div>
      ) : data.total === 0 ? (
        filtered ? (
          <Notice title="No tickets match" action={<Button kind="outline" onClick={() => setParams({})}>Clear filters</Button>}>Try a shorter search, or remove a filter.</Notice>
        ) : staff ? (
          <Notice title="The queue is empty">New tickets appear here as soon as a customer writes in.</Notice>
        ) : (
          <Notice title="No tickets yet" action={<Link to="/app/new" className={buttonClass('primary')}>Write to support</Link>}>Tell us what went wrong and follow the answer here.</Notice>
        )
      ) : (
        <>
          <p role="status" className="mb-2 text-base text-muted">{data.total} {data.total === 1 ? 'ticket' : 'tickets'}</p>
          <ul className={`space-y-2.5 transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
            <AnimatePresence initial={false} mode="popLayout">
              {data.tickets.map((ticket) => (
                <motion.li key={ticket.id} layout="position" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
                  <TicketRow ticket={ticket} staff={staff} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          {data.pages > 1 && (
            <nav aria-label="Pages" className="mt-6 flex items-center justify-between">
              <Button kind="outline" disabled={data.page <= 1} onClick={() => set('page', String(data.page - 1))}>Previous</Button>
              <span className="text-muted">Page {data.page} of {data.pages}</span>
              <Button kind="outline" disabled={data.page >= data.pages} onClick={() => set('page', String(data.page + 1))}>Next</Button>
            </nav>
          )}
        </>
      )}
    </>
  );
}

function TicketRow({ ticket, staff }: { ticket: Ticket; staff: boolean }) {
  const due = deadline(ticket.due_at);
  const showDue = staff && ticket.status !== 'resolved' && ticket.ai_state !== 'answered';
  return (
    <Link to={`/app/tickets/${ticket.id}`} className="group flex gap-3.5 rounded-xl border border-line bg-surface p-4 transition-[border-color,transform] duration-200 hover:border-brand active:scale-[0.995]">
      <CategoryIcon value={ticket.category} large />
      <div className="min-w-0 grow">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 font-semibold break-words">{ticket.subject} <span className="font-normal text-muted">#{ticket.id}</span></h2>
        {staff && <PriorityBadge value={ticket.priority} />}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-base text-muted">
        <span className="text-ink"><StatusLabel value={ticket.status} forCustomer={!staff} /></span>
        {staff && <span>{ticket.customer_name}</span>}
        <span className={staff ? '' : 'max-sm:hidden'}>{LABELS[ticket.category]}</span>
        {(ticket.ai_state === 'solved' || ticket.ai_state === 'answered') && <span className="inline-flex items-center gap-1.5"><Sparkles aria-hidden className="size-4 text-brand" />{ticket.ai_state === 'solved' ? 'Solved by AI' : 'Answered by AI'}</span>}
        {staff && ticket.ai_state !== 'solved' && ticket.ai_state !== 'answered' && <span>{ticket.assignee_name ?? 'Not assigned'}</span>}
        <span className={`sm:ml-auto ${showDue && due.late ? 'font-semibold text-urgent' : ''}`}>
          {showDue ? due.text : `Updated ${timeAgo(ticket.updated_at)}`}
        </span>
      </div>
      </div>
    </Link>
  );
}

/** Waits until typing pauses, so we do not call the API on every key press. */
function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(() => onChange(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <label className="relative block">
      <span className="sr-only">Search tickets</span>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted" />
      <input type="search" value={text} maxLength={100} onChange={(e) => setText(e.target.value)} placeholder="Search tickets" className={`${inputClass} min-h-11 pl-11`} />
    </label>
  );
}
