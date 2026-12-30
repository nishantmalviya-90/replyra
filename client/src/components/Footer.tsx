import { Link } from 'react-router';
import { SITE } from '../lib/site.ts';
import { Logo } from './Logo.tsx';

const link = 'inline-block py-1.5 text-muted transition-colors hover:text-ink';

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-[2fr_1fr_1fr_1.4fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-muted">A support desk that answers the simple questions, so people have time for the hard ones.</p>
        </div>
        <nav aria-label="Product">
          <h2 className="font-bold">Product</h2>
          <ul className="mt-2">
            <li><a href="/#how" className={link}>How it works</a></li>
            <li><a href="/#features" className={link}>Features</a></li>
            <li><a href="/#demo" className={link}>Demo accounts</a></li>
            <li><a href="/#faq" className={link}>FAQ</a></li>
            <li><Link to="/help" className={link}>Help center</Link></li>
          </ul>
        </nav>
        <nav aria-label="Account">
          <h2 className="font-bold">Account</h2>
          <ul className="mt-2">
            <li><Link to="/login" className={link}>Log in</Link></li>
            <li><Link to="/signup" className={link}>Create account</Link></li>
            {SITE.githubUrl && <li><a href={SITE.githubUrl} target="_blank" rel="noreferrer" className={link}>Source code on GitHub</a></li>}
          </ul>
        </nav>
        <div>
          <h2 className="font-bold">About this project</h2>
          <p className="mt-2 text-muted">Designed and built as a portfolio project with React, TypeScript, Node.js and PostgreSQL. The demo company and its customers are fictional.</p>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-5 text-base text-muted sm:px-6">© {new Date().getFullYear()} {SITE.author}</p>
      </div>
    </footer>
  );
}
