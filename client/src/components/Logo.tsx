import { Link } from 'react-router';
import { SITE } from '../lib/site.ts';

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex min-h-11 items-center gap-2.5 text-xl font-bold [font-stretch:115%]">
      <svg viewBox="0 0 32 32" aria-hidden className="size-8">
        <path className="fill-brand" d="M5 6h22a2 2 0 0 1 2 2v5a3 3 0 0 0 0 6v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5a3 3 0 0 0 0-6V8a2 2 0 0 1 2-2z" />
        <path d="m10.500 16.500 3.700 3.700 7.500-8" fill="none" className="stroke-mark" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {SITE.name}
    </Link>
  );
}
