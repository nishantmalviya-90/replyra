import { ArrowDown, Check, ChevronsUp, ChevronUp, Clock, Equal, MessageCircle, Package, ReceiptIndianRupee, Smile, Sparkles, UserRound, Wrench, type LucideIcon } from 'lucide-react';
import { useEffect, type ComponentProps, type ReactNode } from 'react';
import { LABELS } from '../lib/format.ts';
import { SITE } from '../lib/site.ts';
import type { Category, Priority, Status } from '../lib/types.ts';

const BUTTON = {
  primary: 'bg-brand text-on-brand hover:bg-brand-strong',
  mark: 'bg-mark text-on-mark hover:brightness-105',
  outline: 'border border-line bg-surface text-ink hover:border-brand hover:text-brand',
  ghost: 'text-muted hover:bg-sunk hover:text-ink',
};
/** Shared look for buttons and for links that act like buttons. */
export const buttonClass = (kind: keyof typeof BUTTON = 'primary', extra = '') =>
  `inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 font-semibold transition-[background-color,color,border-color,transform] active:scale-[0.98] disabled:opacity-55 disabled:active:scale-100 ${BUTTON[kind]} ${extra}`;

export function Button({ kind, className, busy, children, ...props }: ComponentProps<'button'> & { kind?: keyof typeof BUTTON; busy?: boolean }) {
  return (
    <button type="button" {...props} disabled={busy || props.disabled} aria-busy={busy} className={buttonClass(kind, className)}>
      {busy && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

export const inputClass =
  'w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-ink placeholder:text-muted transition-colors hover:border-muted focus:border-brand';

export function Field({ label, hint, error, id, children }: { label: string; hint?: string; error?: string; id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      {children}
      {error ? (
        <p id={`${id}-note`} role="alert" className="mt-1.5 text-base text-urgent">{error}</p>
      ) : (
        hint && <p id={`${id}-note`} className="mt-1.5 text-base text-muted">{hint}</p>
      )}
    </div>
  );
}

export function Select({ label, options, hideLabel, className = '', ...props }: ComponentProps<'select'> & { label: string; hideLabel?: boolean; options: [value: string, text: string][] }) {
  return (
    <label className={`relative block ${className}`}>
      <span className={hideLabel ? 'sr-only' : 'mb-1 block text-base text-muted'}>{label}</span>
      <select {...props} className={`${inputClass} min-h-11 truncate pr-2`}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );
}

const PRIORITY: Record<Priority, [LucideIcon, string]> = {
  urgent: [ChevronsUp, 'bg-urgent-soft text-urgent'],
  high: [ChevronUp, 'bg-high-soft text-high'],
  normal: [Equal, 'bg-brand-soft text-brand'],
  low: [ArrowDown, 'bg-sunk text-muted'],
};
const STATUS: Record<Status, [LucideIcon, string]> = {
  open: [MessageCircle, 'text-brand'],
  pending: [Clock, 'text-high'],
  resolved: [Check, 'text-good'],
};

export function PriorityBadge({ value }: { value: Priority }) {
  const [Icon, tone] = PRIORITY[value];
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-base font-semibold whitespace-nowrap ${tone}`}><Icon aria-hidden className="size-4" />{LABELS[value]}</span>;
}
export function StatusLabel({ value, forCustomer }: { value: Status; forCustomer?: boolean }) {
  const [Icon, tone] = STATUS[value];
  return <span className="inline-flex items-center gap-1.5 text-base font-medium whitespace-nowrap"><Icon aria-hidden className={`size-4 ${tone}`} />{forCustomer && value === 'pending' ? 'Waiting on you' : LABELS[value]}</span>;
}

const CATEGORY_ICON: Record<Category, LucideIcon> = { billing: ReceiptIndianRupee, technical: Wrench, account: UserRound, orders: Package, general: Smile };

export function CategoryIcon({ value, large }: { value: Category; large?: boolean }) {
  const Icon = CATEGORY_ICON[value];
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-lg ${large ? 'size-11' : 'size-7'}`} style={{ color: `var(--${value})`, background: `var(--${value}-soft)` }}>
      <Icon className={large ? 'size-6' : 'size-4'} />
    </span>
  );
}
export const CategoryTag = ({ value }: { value: Category }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap"><CategoryIcon value={value} />{LABELS[value]}</span>
);

/** Three moving dots with a description, for "typing" and "thinking". */
export const Dots = ({ children }: { children: ReactNode }) => (
  <p role="status" className="flex items-center gap-2 text-muted"><span aria-hidden className="dots text-brand"><i /><i /><i /></span>{children}</p>
);

export const AssistantAvatar = () => <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-mark text-on-mark"><Sparkles className="size-5" /></span>;

export function Avatar({ name, staff }: { name: string; staff?: boolean }) {
  const initials = name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  return <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${staff ? 'bg-brand text-on-brand' : 'bg-orders-soft text-orders'}`}>{initials}</span>;
}

export function Notice({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line px-6 py-14 text-center">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mx-auto mt-1 max-w-md text-muted">{children}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return <Notice title="This page did not load" action={<Button kind="outline" onClick={retry}>Try again</Button>}>{error.message}</Notice>;
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | ${SITE.name}`;
  }, [title]);
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="display text-3xl">{title}</h1>
      {children}
    </div>
  );
}
