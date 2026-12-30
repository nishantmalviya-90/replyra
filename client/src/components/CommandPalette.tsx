import { useQuery } from '@tanstack/react-query';
import { BookOpen, FileText, Search, SunMoon, Ticket as TicketIcon, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../lib/api.ts';
import { useDebounced } from '../lib/hooks.ts';
import { toggleTheme } from '../lib/theme.ts';
import type { Article, TicketList } from '../lib/types.ts';

interface Item {
  id: string;
  text: string;
  hint: string;
  icon: LucideIcon;
  run: () => void;
}

const openEvent = 'open-quick-search';
export const openQuickSearch = () => window.dispatchEvent(new Event(openEvent));

/** Ctrl+K (or Cmd+K): jump to any page, ticket or help article from the keyboard. */
export function CommandPalette({ pages }: { pages: { path: string; text: string; icon: LucideIcon }[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const search = useDebounced(text.trim(), 200);

  useEffect(() => {
    const show = () => {
      setText('');
      setActive(0);
      setOpen(true);
      if (!dialog.current?.open) dialog.current?.showModal();
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener(openEvent, show);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(openEvent, show);
    };
  }, []);

  const searching = open && search.length > 1;
  const tickets = useQuery({
    queryKey: ['tickets', 'quick', search],
    queryFn: () => api.get<TicketList>(`/tickets?search=${encodeURIComponent(search)}`),
    enabled: searching,
  });
  const articles = useQuery({
    queryKey: ['articles', search],
    queryFn: () => api.get<{ articles: Article[] }>(`/articles?search=${encodeURIComponent(search)}`),
    enabled: searching,
  });

  const go = (path: string) => () => navigate(path);
  const commands: Item[] = [
    ...pages.map((page) => ({ id: page.path, text: page.text, hint: 'Page', icon: page.icon, run: go(page.path) })),
    { id: 'help', text: 'Help center', hint: 'Page', icon: BookOpen, run: go('/help') },
    { id: 'theme', text: 'Change dark or light mode', hint: 'Action', icon: SunMoon, run: () => toggleTheme() },
  ];
  const items: Item[] = [
    ...commands.filter((item) => item.text.toLowerCase().includes(text.trim().toLowerCase())),
    ...(searching ? (tickets.data?.tickets ?? []).slice(0, 5) : []).map((t) => ({ id: `t${t.id}`, text: t.subject, hint: `Ticket #${t.id}`, icon: TicketIcon, run: go(`/app/tickets/${t.id}`) })),
    ...(searching ? (articles.data?.articles ?? []).slice(0, 3) : []).map((a) => ({ id: `a${a.id}`, text: a.title, hint: 'Help article', icon: FileText, run: go(`/help/${a.id}`) })),
  ];
  const current = Math.min(active, items.length - 1);

  function choose(item: Item | undefined) {
    if (!item) return;
    dialog.current?.close();
    item.run();
  }
  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) setActive((current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(items[current]);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Quick search"
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      className="mx-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] rounded-xl bg-surface text-ink shadow-2xl"
    >
      <div onKeyDown={onKeyDown}>
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search aria-hidden className="size-5 shrink-0 text-muted" />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="quick-results"
            aria-activedescendant={items[current] ? `quick-${items[current].id}` : undefined}
            aria-label="Search pages, tickets and articles"
            value={text}
            maxLength={100}
            onChange={(e) => {
              setText(e.target.value);
              setActive(0);
            }}
            placeholder="Search pages, tickets and articles"
            className="min-h-14 w-full bg-transparent text-lg outline-none placeholder:text-muted"
          />
        </div>
        <ul id="quick-results" role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-2">
          {items.map((item, i) => (
            <li
              key={item.id}
              id={`quick-${item.id}`}
              role="option"
              aria-selected={i === current}
              ref={(el) => {
                if (i === current) el?.scrollIntoView({ block: 'nearest' });
              }}
              onPointerMove={() => setActive(i)}
              onClick={() => choose(item)}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 aria-selected:bg-brand-soft"
            >
              <item.icon aria-hidden className="size-5 shrink-0 text-brand" />
              <span className="truncate font-medium">{item.text}</span>
              <span className="ml-auto shrink-0 text-base text-muted">{item.hint}</span>
            </li>
          ))}
          {items.length === 0 && <li className="px-3 py-8 text-center text-muted">{tickets.isFetching ? 'Searching…' : 'Nothing found. Try a shorter word.'}</li>}
        </ul>
      </div>
    </dialog>
  );
}
