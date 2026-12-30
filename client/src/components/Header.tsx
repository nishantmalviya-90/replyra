import { Menu, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../lib/auth.tsx';
import { Logo } from './Logo.tsx';
import { ThemeToggle } from './ThemeToggle.tsx';
import { buttonClass } from './ui.tsx';

const LINKS = [
  ['How it works', '/#how'],
  ['Features', '/#features'],
  ['Demo', '/#demo'],
  ['Help center', '/help'],
  ['FAQ', '/#faq'],
] as const;

export function Header() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);

  const actions = user ? (
    <Link to="/app/tickets" className={buttonClass('primary')}>Open my desk</Link>
  ) : (
    <>
      <Link to="/login" className={buttonClass('ghost')}>Log in</Link>
      <Link to="/signup" className={buttonClass('primary')}>Create account</Link>
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-page/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="ml-8 hidden gap-1 lg:flex">
          {LINKS.map(([text, href]) => (
            <a key={href} href={href} className="rounded-lg px-3 py-2 font-medium text-muted transition-colors hover:text-ink">{text}</a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <div className="hidden gap-2 sm:flex">{actions}</div>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? 'Close menu' : 'Open menu'} className="grid size-11 place-items-center rounded-lg hover:bg-sunk lg:hidden">
            {open ? <X aria-hidden /> : <Menu aria-hidden />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div id="mobile-menu" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden border-t border-line lg:hidden">
            <nav aria-label="Main" className="grid px-4 py-3" onClick={() => setOpen(false)}>
              {LINKS.map(([text, href]) => <a key={href} href={href} className="py-3 text-lg font-medium">{text}</a>)}
              <div className="mt-2 grid grid-cols-2 gap-2 sm:hidden [&>:only-child]:col-span-2">{actions}</div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
