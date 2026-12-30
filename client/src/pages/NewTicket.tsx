import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button, CategoryIcon, Field, inputClass, PageTitle } from '../components/ui.tsx';
import { api, ApiError } from '../lib/api.ts';
import { useDebounced } from '../lib/hooks.ts';
import { useToast } from '../lib/toast.tsx';
import type { Article, Ticket } from '../lib/types.ts';

export function NewTicket() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const showToast = useToast();
  const [length, setLength] = useState(0);
  const [subject, setSubject] = useState('');
  const create = useMutation({
    mutationFn: (form: object) => api.post<{ ticket: Ticket }>('/tickets', form),
    onSuccess: ({ ticket }) => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      showToast('Ticket sent to the support team');
      navigate(`/app/tickets/${ticket.id}`, { replace: true });
    },
  });
  const error = create.error;
  const fieldError = (name: string) => (error instanceof ApiError && error.field === name ? error.message : undefined);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    create.mutate(Object.fromEntries(new FormData(e.currentTarget)));
  }

  return (
    <div className="max-w-2xl">
      <PageTitle title="New ticket" />
      <form onSubmit={onSubmit} className="space-y-6">
        <Field id="subject" label="What is it about?" hint="One short line, for example: Refund not received" error={fieldError('subject')}>
          <input id="subject" name="subject" required minLength={5} maxLength={140} aria-describedby="subject-note" onChange={(e) => setSubject(e.target.value)} className={inputClass} />
        </Field>
        <Suggestions subject={subject} />
        <Field id="description" label="What happened?" hint={`Add order numbers, dates and what you already tried. Leave out passwords and card numbers. ${length} of 5,000 characters.`} error={fieldError('description')}>
          <textarea id="description" name="description" required minLength={10} maxLength={5000} rows={8} aria-describedby="description-note" onChange={(e) => setLength(e.target.value.length)} className={inputClass} />
        </Field>
        {error && !(error instanceof ApiError && error.field) && <p role="alert" className="rounded-lg bg-urgent-soft px-4 py-3 text-urgent">{error.message}</p>}
        <Button type="submit" busy={create.isPending} className="w-full sm:w-auto">Send ticket</Button>
      </form>
    </div>
  );
}

/** Help articles that match the subject, so the customer may not need a ticket at all. */
function Suggestions({ subject }: { subject: string }) {
  const search = useDebounced(subject.trim(), 350);
  const { data } = useQuery({
    queryKey: ['articles', search],
    queryFn: () => api.get<{ articles: Article[] }>(`/articles?search=${encodeURIComponent(search)}`),
    enabled: search.length >= 5,
  });
  const articles = search.length >= 5 ? (data?.articles ?? []).slice(0, 2) : [];
  return (
    <AnimatePresence>
      {articles.length > 0 && (
        <motion.section initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} aria-label="Articles that may help" className="overflow-hidden">
          <div className="rounded-xl bg-sunk p-4">
            <h2 className="font-semibold">This may answer it right away</h2>
            {articles.map((article) => (
              <details key={article.id} className="group mt-2 rounded-lg bg-surface px-3">
                <summary className="flex min-h-12 list-none items-center gap-3 py-2 font-medium [&::-webkit-details-marker]:hidden">
                  <CategoryIcon value={article.category} />{article.title}
                  <ChevronDown aria-hidden className="ml-auto size-5 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <p className="pb-4 whitespace-pre-wrap">{article.body}</p>
              </details>
            ))}
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
