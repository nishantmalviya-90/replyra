import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button, CategoryIcon, Field, inputClass, LoadError, PageTitle, Select } from '../components/ui.tsx';
import { api, ApiError } from '../lib/api.ts';
import { useAuth } from '../lib/auth.tsx';
import { LABELS, timeAgo } from '../lib/format.ts';
import { useToast } from '../lib/toast.tsx';
import type { ManagedArticle } from '../lib/types.ts';

/** The assistant answers from these articles, so editing them is how you teach it. */
export function Articles() {
  const { user } = useAuth();
  const canEdit = user!.role === 'admin' && !user!.is_demo;
  const [editing, setEditing] = useState<ManagedArticle | 'new' | null>(null);
  const { data, error, refetch } = useQuery({ queryKey: ['articles', 'manage'], queryFn: () => api.get<{ articles: ManagedArticle[] }>('/articles/manage') });

  return (
    <>
      <PageTitle title="Articles">{canEdit && <Button onClick={() => setEditing('new')}><Plus aria-hidden className="size-5" />New article</Button>}</PageTitle>
      <p className="mb-5 max-w-2xl text-muted">The assistant answers customers only from these articles.{!canEdit && (user!.is_demo ? ' Demo accounts can read them but not change them.' : ' Ask an admin to change one.')}</p>
      {error && !data ? <LoadError error={error} retry={refetch} /> : !data ? <div role="status" aria-label="Loading articles" className="skeleton h-80 rounded-xl" /> : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {data.articles.map((article) => (
            <li key={article.id} className="flex items-center gap-4 p-4">
              <CategoryIcon value={article.category} large />
              <div className="min-w-0 flex-1">
                {article.is_published ? <Link to={`/help/${article.id}`} className="font-semibold hover:text-brand hover:underline">{article.title}</Link> : <span className="font-semibold">{article.title}</span>}
                <p className="text-base text-muted">{article.is_published ? `Changed ${timeAgo(article.updated_at)}` : 'Hidden draft'}</p>
              </div>
              {canEdit && <Button kind="ghost" onClick={() => setEditing(article)} aria-label={`Edit ${article.title}`}><Pencil aria-hidden className="size-4" /><span className="max-sm:hidden">Edit</span></Button>}
            </li>
          ))}
        </ul>
      )}
      {editing && <Editor article={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function Editor({ article, onClose }: { article: ManagedArticle | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const queryClient = useQueryClient();
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const done = (text: string) => {
    queryClient.invalidateQueries({ queryKey: ['articles'] });
    queryClient.invalidateQueries({ queryKey: ['article'] });
    showToast(text);
    onClose();
  };
  const save = useMutation({
    mutationFn: (form: object) => (article ? api.put(`/articles/${article.id}`, form) : api.post('/articles', form)),
    onSuccess: () => done('Article saved'),
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/articles/${article!.id}`),
    onSuccess: () => done('Article deleted'),
  });
  const error = save.error ?? remove.error;
  const fieldError = (name: string) => (error instanceof ApiError && error.field === name ? error.message : undefined);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    save.mutate({ ...Object.fromEntries(form), is_published: form.has('is_published') });
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="editor-title" className="m-auto max-h-[92dvh] w-[min(42rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl bg-surface p-5 text-ink sm:p-6">
      <h2 id="editor-title" className="text-2xl font-bold">{article ? 'Edit article' : 'New article'}</h2>
      <form onSubmit={onSubmit} className="mt-5 space-y-5">
        <Field id="title" label="Title" error={fieldError('title')}><input id="title" name="title" defaultValue={article?.title} required minLength={5} maxLength={120} className={inputClass} /></Field>
        <Select label="Category" name="category" defaultValue={article?.category ?? 'general'} options={['billing', 'technical', 'account', 'orders', 'general'].map((c): [string, string] => [c, LABELS[c]!])} />
        <Field id="body" label="Answer" hint="Write steps the customer can follow. The assistant never adds facts of its own." error={fieldError('body')}><textarea id="body" name="body" defaultValue={article?.body} required minLength={20} maxLength={4000} rows={8} className={inputClass} /></Field>
        <Field id="keywords" label="Phrases customers use" hint="Separate them with commas, for example: forgot password, password reset" error={fieldError('keywords')}><textarea id="keywords" name="keywords" defaultValue={article?.keywords} maxLength={500} rows={2} className={inputClass} /></Field>
        <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" name="is_published" defaultChecked={article?.is_published ?? true} className="size-5 accent-brand" />Show it to customers and the assistant</label>
        {error && !(error instanceof ApiError && error.field) && <p role="alert" className="rounded-lg bg-urgent-soft px-4 py-3 text-urgent">{error.message}</p>}
        <div className="flex flex-wrap gap-2">
          {article && (confirming ? <Button kind="outline" busy={remove.isPending} onClick={() => remove.mutate()} className="text-urgent">Delete for good</Button> : <Button kind="ghost" onClick={() => setConfirming(true)}>Delete</Button>)}
          <Button kind="ghost" onClick={() => dialog.current?.close()} className="ml-auto">Cancel</Button>
          <Button type="submit" busy={save.isPending}>Save article</Button>
        </div>
      </form>
    </dialog>
  );
}
