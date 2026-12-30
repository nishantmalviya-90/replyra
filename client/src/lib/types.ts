export type Role = 'customer' | 'agent' | 'admin';
export type Status = 'open' | 'pending' | 'resolved';
export type Priority = 'urgent' | 'high' | 'normal' | 'low';
export type Category = 'billing' | 'technical' | 'account' | 'orders' | 'general';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  is_demo: boolean;
}
export interface Person extends User {
  created_at: string;
  tickets: number;
}
export type AiState = 'none' | 'checking' | 'answered' | 'solved' | 'handed_over';

export interface Ticket {
  id: number;
  subject: string;
  description: string;
  status: Status;
  priority: Priority;
  category: Category;
  customer_id: number;
  customer_name: string;
  customer_email: string;
  assignee_id: number | null;
  assignee_name: string | null;
  ai_state: AiState;
  ai_summary?: string;
  ai_source?: 'rules' | 'gemini';
  due_at: string;
  resolved_at: string | null;
  rating: number | null;
  created_at: string;
  updated_at: string;
}
export interface Message {
  id: number;
  body: string;
  is_internal: boolean;
  used_ai_draft?: boolean;
  is_ai: boolean;
  article_id: number | null;
  created_at: string;
  author_id: number | null;
  author_name: string;
  author_role: Role;
}
export interface TicketEvent {
  id: number;
  detail: string;
  created_at: string;
  actor_name: string | null;
}
export interface TicketDetail {
  ticket: Ticket;
  messages: Message[];
  events: TicketEvent[];
}
export interface TicketList {
  tickets: Ticket[];
  total: number;
  page: number;
  pages: number;
}
export interface Triage {
  category: Category;
  priority: Priority;
  summary: string;
  source: 'rules' | 'gemini';
}
export interface Article {
  id: number;
  title: string;
  body: string;
  category: Category;
  updated_at: string;
}
export interface ManagedArticle extends Article {
  keywords: string;
  is_published: boolean;
}
export interface TryResult extends Triage {
  article: { id: number; title: string } | null;
}
export interface Report {
  days: number;
  totals: {
    open: number;
    overdue: number;
    unassigned: number;
    created: number;
    resolved: number;
    first_response_minutes: number | null;
    rating: number | null;
    rating_count: number;
    ai_solved: number;
    ai_answered: number;
    sla_percent: number | null;
  };
  daily: { day: string; created: number; resolved: number }[];
  categories: { category: Category; total: number }[];
  agents: { id: number; name: string; active: number; resolved: number; rating: number | null }[];
}
