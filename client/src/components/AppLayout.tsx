import { BarChart3, BookOpen, Inbox, LogOut, PenLine, Search, Users, type LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { Suspense, useEffect } from 'react';
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router';
import { useAuth } from '../lib/auth.tsx';
import { LABELS } from '../lib/format.ts';
import { useLiveUpdates } from '../lib/live.ts';
import { useToast } from '../lib/toast.tsx';
import type { Role } from '../lib/types.ts';
import { CommandPalette, openQuickSearch } from './CommandPalette.tsx';
import { Logo } from './Logo.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';
import { Avatar } from './ui.tsx';

const NAV: [path: string, text: string, icon: LucideIcon, roles: Role[]][] = [
  ['/app/tickets', 'Tickets', Inbox, ['customer', 'agent', 'admin']],
  ['/app/new', 'New ticket', PenLine, ['customer']],
  ['/app/reports', 'Reports', BarChart3, ['agent', 'admin']],
  ['/app/articles', 'Articles', BookOpen, ['agent', 'admin']],
  ['/app/people', 'People', Users, ['admin']],
];

/** Side menu on large screens, bottom bar on phones. */
export function AppLayout() {
  const { user, signOut } = useAuth();
  const connected = useLiveUpdates();
  const showToast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const page = useOutlet();

  // Start each page at the top. The braces matter: an effect may only return a cleanup function.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (!user) return null;
  const items = NAV.filter(([, , , roles]) => roles.includes(user.role));

  async function leave() {
    navigate('/'); // leave the private pages first, or they would send us to the login page
    await signOut().catch((err) => showToast(err.message, { tone: 'error' }));
  }

  const links = (where: 'side' | 'bottom') =>
    items.map(([path, text, Icon]) => (
      <NavLink
        key={path}
        to={path}
        className={({ isActive }) =>
          `relative flex items-center font-semibold transition-colors ${where === 'side' ? 'min-h-11 gap-3 rounded-lg px-3' : 'min-h-16 flex-1 flex-col justify-center gap-0.5 text-sm'} ${isActive ? 'text-brand' : 'text-muted hover:text-ink'}`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && <motion.span layoutId={`nav-${where}`} transition={{ type: 'spring', stiffness: 400, damping: 34 }} className={where === 'side' ? 'absolute inset-0 rounded-lg bg-brand-soft' : 'absolute inset-x-5 top-0 h-1 rounded-b bg-brand'} />}
            <Icon aria-hidden className="relative size-5" />
            <span className="relative">{text}</span>
          </>
        )}
      </NavLink>
    ));

  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-surface focus:p-3">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface p-4 lg:flex">
        <Logo to="/app/tickets" />
        <button type="button" onClick={openQuickSearch} className="mt-5 flex min-h-11 items-center gap-2.5 rounded-lg border border-line px-3 text-muted transition-colors hover:border-brand hover:text-ink">
          <Search aria-hidden className="size-4" />Quick search<kbd className="ml-auto rounded bg-sunk px-1.5 font-sans text-sm">Ctrl K</kbd>
        </button>
        <nav aria-label="Workspace" className="mt-4 grid gap-1">{links('side')}</nav>
        <div className="mt-auto">
          <LiveStatus connected={connected} />
          <div className="mt-3 flex items-center gap-3 border-t border-line pt-4">
            <Avatar name={user.name} staff={user.role !== 'customer'} />
            <div className="min-w-0"><p className="truncate font-semibold">{user.name}</p><p className="text-base text-muted">{LABELS[user.role]}</p></div>
          </div>
          <div className="mt-2 flex justify-between">
            <button type="button" onClick={leave} className="flex min-h-11 items-center gap-2 rounded-lg px-2 font-medium text-muted hover:text-ink"><LogOut aria-hidden className="size-5" />Log out</button>
            <ThemeToggle />
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center gap-1 border-b border-line bg-surface px-4 lg:hidden">
        <Logo to="/app/tickets" />
        <div className="ml-auto flex items-center">
          <LiveStatus connected={connected} />
          <button type="button" onClick={openQuickSearch} aria-label="Quick search" className="grid size-11 place-items-center rounded-lg text-muted hover:bg-sunk"><Search aria-hidden className="size-5" /></button>
          <ThemeToggle />
        </div>
        <button type="button" onClick={leave} aria-label="Log out" className="grid size-11 place-items-center rounded-lg text-muted hover:bg-sunk"><LogOut aria-hidden className="size-5" /></button>
      </header>

      <div className="min-w-0 pb-24 lg:pb-10">
        {user.is_demo && <p className="bg-brand-soft px-4 py-2 text-center text-base">You are in the demo as {user.name}, {LABELS[user.role]?.toLowerCase()}. The data is fictional and resets about once a day.</p>}
        <motion.main id="content" key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:pt-10">
          <Suspense fallback={<div className="skeleton h-64 rounded-xl" />}>{page}</Suspense>
        </motion.main>
      </div>

      <CommandPalette pages={items.map(([path, text, icon]) => ({ path, text, icon }))} />
      <nav aria-label="Workspace" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">{links('bottom')}</nav>
    </div>
  );
}

function LiveStatus({ connected }: { connected: boolean }) {
  return (
    <p role="status" className="flex items-center gap-2 px-2 text-base text-muted">
      <span aria-hidden className={`size-2.5 rounded-full ${connected ? 'bg-good' : 'bg-high'}`} />
      <span className="max-[430px]:sr-only">{connected ? 'Live' : 'Connecting…'}</span>
    </p>
  );
}
