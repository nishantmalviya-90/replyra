import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { buttonClass, CategoryIcon, CategoryTag, LoadError, Notice } from '../components/ui.tsx';
import { api, ApiError } from '../lib/api.ts';
import { useDebounced } from '../lib/hooks.ts';
import type { Article } from '../lib/types.ts';

const Page = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-dvh flex-col"><Header />{children}<Footer /></div>
);

export function Help() {
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const { data, error, refetch } = useQuery({
    queryKey: ['articles', search],
    queryFn: () => api.get<{ articles: Article[] }>(`/articles?search=${encodeURIComponent(search)}`),
    placeholderData: keepPreviousData,
  });

  return (
    <Page>
      <main className="grow">
        <div className="aurora px-4 py-14 sm:px-6 sm:py-20">
          <div className="mx-auto max-w-3xl">
            <h1 className="display text-4xl sm:text-6xl">What do you need help with?</h1>
            <label className="relative mt-7 block text-paper-ink">
              <span className="sr-only">Search help articles</span>
              <Search aria-hidden className="absolute top-1/2 left-4 size-5 -translate-y-1/2" />
              <input type="search" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="Try: forgot password" className="min-h-14 w-full rounded-xl bg-white pr-4 pl-12 text-lg placeholder:text-paper-muted" />
            </label>
          </div>
        </div>
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
          {error && !data ? <LoadError error={error} retry={refetch} /> : !data ? (
            <div role="status" aria-label="Loading articles" className="space-y-3">{[1, 2, 3, 4].map((n) => <div key={n} className="skeleton h-20 rounded-xl" />)}</div>
          ) : data.articles.length === 0 ? (
            <Notice title="No article matches" action={<Link to="/app/new" className={buttonClass('primary')}>Write to support</Link>}>Try other words, or send us your question.</Notice>
          ) : (
            <ul className="divide-y divide-line">
              {data.articles.map((article) => (
                <motion.li key={article.id} layout="position" transition={{ duration: 0.25 }}>
                  <Link to={`/help/${article.id}`} className="group flex items-center gap-4 py-4">
                    <CategoryIcon value={article.category} large />
                    <span className="min-w-0">
                      <span className="block text-lg font-semibold group-hover:text-brand">{article.title}</span>
                      <span className="block truncate text-muted">{article.body.replace(/^1\. /, '')}</span>
                    </span>
                  </Link>
                </motion.li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </Page>
  );
}

export function HelpArticle() {
  const { id } = useParams();
  const { data, error, refetch } = useQuery({
    queryKey: ['article', id],
    queryFn: () => api.get<{ article: Article }>(`/articles/${id}`),
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  });
  const missing = error instanceof ApiError && error.status === 404;
  return (
    <Page>
      <main className="mx-auto w-full max-w-3xl grow px-4 py-10 sm:px-6 sm:py-14">
        <Link to="/help" className="inline-flex min-h-11 items-center gap-2 font-medium text-muted hover:text-ink"><ArrowLeft aria-hidden className="size-5" />Help center</Link>
        {missing ? <Notice title="Article not found">{error.message}</Notice> : error ? <LoadError error={error} retry={refetch} /> : !data ? <div role="status" aria-label="Loading article" className="skeleton mt-4 h-64 rounded-xl" /> : (
          <article className="mt-4">
            <CategoryTag value={data.article.category} />
            <h1 className="display mt-3 text-4xl sm:text-5xl">{data.article.title}</h1>
            <p className="mt-7 text-lg leading-relaxed whitespace-pre-wrap">{data.article.body}</p>
            <div className="mt-12 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-6">
              <p className="font-semibold">Still stuck?</p>
              <Link to="/app/new" className={buttonClass('primary')}>Write to support</Link>
            </div>
          </article>
        )}
      </main>
    </Page>
  );
}
