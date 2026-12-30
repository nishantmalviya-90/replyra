import type { Priority } from './types.ts';

export const LABELS: Record<string, string> = {
  open: 'Open', pending: 'Waiting on customer', resolved: 'Resolved',
  urgent: 'Urgent', high: 'High', normal: 'Normal', low: 'Low',
  billing: 'Billing', technical: 'Technical', account: 'Account', orders: 'Orders', general: 'General',
  customer: 'Customer', agent: 'Agent', admin: 'Admin',
};

export const SLA_HOURS: Record<Priority, number> = { urgent: 4, high: 8, normal: 24, low: 72 };

/** 45 -> "45 min", 200 -> "3 h 20 min", 1500 -> "1 day 1 h" */
export function duration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total} min`;
  if (total < 1440) {
    const rest = total % 60;
    return `${Math.floor(total / 60)} h${rest ? ` ${rest} min` : ''}`;
  }
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  return `${days} day${days > 1 ? 's' : ''}${hours ? ` ${hours} h` : ''}`;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = (now - Date.parse(iso)) / 60_000;
  if (minutes < 1) return 'just now';
  if (minutes < 1440) return `${duration(minutes < 60 ? minutes : Math.floor(minutes / 60) * 60)} ago`;
  if (minutes < 7 * 1440) return `${Math.floor(minutes / 1440)} d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function deadline(dueAt: string, now = Date.now()): { text: string; late: boolean } {
  const minutes = (Date.parse(dueAt) - now) / 60_000;
  return minutes < 0 ? { text: `${duration(-minutes)} late`, late: true } : { text: `Due in ${duration(minutes)}`, late: false };
}

export const fullDate = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
