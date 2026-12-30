import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api.ts';
import { sendTyping } from '../lib/live.ts';
import { useToast } from '../lib/toast.tsx';
import type { Ticket } from '../lib/types.ts';
import { Button, inputClass } from './ui.tsx';

/** The reply box. Staff can also ask for an AI draft or write an internal note. */
export function Composer({ ticket, staff }: { ticket: Ticket; staff: boolean }) {
  const queryClient = useQueryClient();
  const showToast = useToast();
  const [text, setText] = useState('');
  const [internal, setInternal] = useState(false);
  const [usedAiDraft, setUsedAiDraft] = useState(false);

  const draft = useMutation({
    mutationFn: () => api.post<{ reply: string; source: 'rules' | 'gemini' }>(`/tickets/${ticket.id}/draft`),
    onSuccess: ({ reply, source }) => {
      setText(reply);
      setUsedAiDraft(source === 'gemini');
      showToast(source === 'gemini' ? 'Draft ready. Read it before you send.' : 'AI is not available, so here is a template to start from.');
    },
    onError: (err) => showToast(err.message, { tone: 'error' }),
  });
  const send = useMutation({
    mutationFn: (resolve: boolean) => api.post(`/tickets/${ticket.id}/messages`, { body: text, internal, usedAiDraft, resolve }),
    onSuccess: async () => {
      setText('');
      setUsedAiDraft(false);
      await queryClient.invalidateQueries({ queryKey: ['ticket', ticket.id] });
    },
    onError: (err) => showToast(err.message, { tone: 'error' }),
  });

  const empty = !text.trim();
  const tab = (value: boolean, label: string) => (
    <button type="button" aria-pressed={internal === value} onClick={() => setInternal(value)} className="min-h-11 rounded-lg px-3 font-semibold text-muted aria-pressed:bg-sunk aria-pressed:text-ink">{label}</button>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate(false);
      }}
      className={`rounded-xl border p-4 transition-colors ${internal ? 'border-high bg-high-soft/40' : 'border-line bg-surface'}`}
    >
      {staff && (
        <div className="mb-3 flex flex-wrap items-center gap-1">
          {tab(false, 'Reply')}
          {tab(true, 'Internal note')}
          {!internal && <Button kind="ghost" busy={draft.isPending} disabled={!empty && !usedAiDraft} title={empty ? undefined : 'Clear the reply box to get a new draft'} onClick={() => draft.mutate()} className="ml-auto text-brand"><Sparkles aria-hidden className="size-4" />Draft with AI</Button>}
        </div>
      )}
      <label htmlFor="reply" className="sr-only">{internal ? 'Internal note' : 'Your reply'}</label>
      <textarea id="reply" value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setUsedAiDraft(false); if (!internal) sendTyping(ticket.id); }} maxLength={5000} placeholder={internal ? 'Only your team can see this' : ticket.status === 'resolved' && !staff ? 'Write here to reopen this ticket' : 'Write a reply'} className={`${inputClass} field-sizing-content max-h-96 min-h-28`} />
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {usedAiDraft && <p className="mr-auto text-base text-muted">AI draft. Check the facts before you send.</p>}
        {staff && !internal && ticket.status !== 'resolved' && <Button kind="outline" disabled={empty || send.isPending} onClick={() => send.mutate(true)}>Send and resolve</Button>}
        <Button type="submit" busy={send.isPending} disabled={empty}>{internal ? 'Save note' : 'Send reply'}</Button>
      </div>
    </form>
  );
}
