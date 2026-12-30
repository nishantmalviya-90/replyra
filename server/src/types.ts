export const ROLES = ['customer', 'agent', 'admin'] as const;
export const STATUSES = ['open', 'pending', 'resolved'] as const;
export const PRIORITIES = ['urgent', 'high', 'normal', 'low'] as const;
export const CATEGORIES = ['billing', 'technical', 'account', 'orders', 'general'] as const;

export type Role = (typeof ROLES)[number];
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Category = (typeof CATEGORIES)[number];

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  is_demo: boolean;
}

export interface Triage {
  category: Category;
  priority: Priority;
  summary: string;
  source: 'rules' | 'gemini';
}

/** How many hours the team has to resolve a ticket of each priority. */
export const SLA_HOURS: Record<Priority, number> = { urgent: 4, high: 8, normal: 24, low: 72 };

// Lets every route read req.user after the auth middleware has run
declare global {
  namespace Express {
    interface Request {
      user: User;
    }
  }
}
