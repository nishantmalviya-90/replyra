import { Link } from 'react-router';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { buttonClass } from '../components/ui.tsx';

export function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="mx-auto w-full max-w-6xl grow px-4 py-24 sm:px-6">
        <h1 className="display text-5xl">This page does not exist</h1>
        <p className="mt-3 text-lg text-muted">The link may be old, or the address may have a typo.</p>
        <Link to="/" className={buttonClass('primary', 'mt-7')}>Go to the home page</Link>
      </main>
      <Footer />
    </div>
  );
}
