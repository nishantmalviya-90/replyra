import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { HttpError } from '../middleware/errors.ts';
import { aiLimiter, writeLimiter } from '../middleware/limits.ts';
import { announce, type TicketChange } from '../realtime.ts';
import { draftReply, triage } from '../services/ai.ts';
import { publishedArticles } from '../services/articles.ts';
import { findAnswer, needsPerson } from '../services/assistant.ts';
import { triageWithRules } from '../services/rules.ts';
import { CATEGORIES, PRIORITIES, SLA_HOURS, STATUSES, type Priority, type User } from '../types.ts';

export const ticketsRouter = Router();
ticketsRouter.use(requireAuth);

const isStaff = (user: User) => user.role !== 'customer';

/**
 * The access rule for every ticket query, as SQL. It expects the tables "t" (ticket) and "c" (customer).
 * Customers see their own tickets. Demo staff see only demo tickets. Real staff see everything.
 */
function visibleTo(user: User, params: unknown[]): string {
  if (!isStaff(user)) {
    params.push(user.id);
    return `t.customer_id = $${params.length}`;
  }
  return user.is_demo ? 'c.is_demo' : 'TRUE';
}

const TICKET_SELECT = `
  SELECT t.*, c.name AS customer_name, c.email AS customer_email, c.is_demo AS customer_is_demo,
         a.name AS assignee_name
  FROM tickets t
  JOIN users c ON c.id = t.customer_id
  LEFT JOIN users a ON a.id = t.assignee_id`;

async function loadTicket(user: User, rawId: unknown) {
  const id = z.coerce.number().int().positive().max(2147483647).safeParse(rawId);
  const params: unknown[] = [id.data];
  const { rows } = id.success
    ? await db.query(`${TICKET_SELECT} WHERE t.id = $1 AND ${visibleTo(user, params)}`, params)
    : { rows: [] };
  // Same answer for "does not exist" and "not yours", so nobody can probe for ticket numbers
  if (!rows[0]) throw new HttpError(404, 'This ticket does not exist, or you do not have access to it.');
  return rows[0];
}

/** Hides staff-only fields from customers. */
function forUser(user: User, ticket: Record<string, any>) {
  const { triage_locked, customer_is_demo, ...rest } = ticket;
  if (isStaff(user)) return rest;
  const { ai_summary, ai_source, ...visible } = rest;
  return visible;
}

function announceTicket(ticket: Record<string, any>, kind: TicketChange['kind'], actorId: number | null, staffOnly = false) {
  announce({
    ticketId: ticket.id,
    subject: ticket.subject,
    customerId: ticket.customer_id,
    customerIsDemo: ticket.customer_is_demo,
    kind,
    actorId,
    staffOnly,
  });
}

const listQuery = z.object({
  search: z.string().trim().max(100).default(''),
  status: z.enum([...STATUSES, 'all']).default('all'),
  priority: z.enum([...PRIORITIES, 'all']).default('all'),
  category: z.enum([...CATEGORIES, 'all']).default('all'),
  assignee: z.enum(['me', 'none', 'all']).default('all'),
  assistant: z.enum(['answered', 'solved', 'handed_over', 'all']).default('all'),
  sort: z.enum(['newest', 'oldest', 'due']).default('newest'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
const PAGE_SIZE = 15;
// Column names cannot be query parameters, so the sort comes from this fixed list and never from the user
const SORTS = {
  newest: 't.updated_at DESC, t.id DESC',
  oldest: 't.created_at ASC, t.id ASC',
  due: `(t.status = 'resolved'), t.due_at ASC, t.id ASC`,
};

ticketsRouter.get('/', async (req, res) => {
  const q = listQuery.parse(req.query);
  const params: unknown[] = [];
  const where = [visibleTo(req.user, params)];
  const add = (sql: (placeholder: string) => string, value: unknown) => {
    params.push(value);
    where.push(sql(`$${params.length}`));
  };

  if (q.status !== 'all') add((p) => `t.status = ${p}`, q.status);
  if (q.priority !== 'all') add((p) => `t.priority = ${p}`, q.priority);
  if (q.category !== 'all') add((p) => `t.category = ${p}`, q.category);
  if (q.assistant !== 'all') add((p) => `t.ai_state = ${p}`, q.assistant);
  if (q.assignee === 'me') add((p) => `t.assignee_id = ${p}`, req.user.id);
  if (q.assignee === 'none') where.push('t.assignee_id IS NULL');
  if (q.search) {
    const pattern = `%${q.search.replace(/^#/, '').replace(/[\\%_]/g, '\\$&')}%`;
    add((p) => `(t.subject ILIKE ${p} OR t.description ILIKE ${p} OR c.name ILIKE ${p} OR t.id::text LIKE ${p})`, pattern);
  }

  const condition = where.join(' AND ');
  const [list, count] = await Promise.all([
    db.query(
      `${TICKET_SELECT} WHERE ${condition} ORDER BY ${SORTS[q.sort]} LIMIT ${PAGE_SIZE} OFFSET ${(q.page - 1) * PAGE_SIZE}`,
      params,
    ),
    db.query<{ total: number }>(
      `SELECT count(*)::int AS total FROM tickets t JOIN users c ON c.id = t.customer_id WHERE ${condition}`,
      params,
    ),
  ]);
  const total = count.rows[0]?.total ?? 0;
  res.json({
    tickets: list.rows.map((t) => forUser(req.user, t)),
    total,
    page: q.page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  });
});

const createBody = z.object({
  subject: z.string().trim().min(5, 'Write a subject of at least 5 characters.').max(140, 'Keep the subject under 140 characters.'),
  description: z.string().trim().min(10, 'Describe the problem in at least 10 characters.').max(5000, 'Keep the description under 5,000 characters.'),
});

ticketsRouter.post('/', requireRole('customer'), writeLimiter, async (req, res) => {
  const { subject, description } = createBody.parse(req.body);

  // Step 1: save at once with the instant rules, so the customer never waits for an AI service
  const quick = triageWithRules(subject, description);
  const aiState = needsPerson(`${subject} ${description}`, quick.priority) ? 'handed_over' : 'checking';
  const { rows } = await db.query<{ id: number }>(
    `INSERT INTO tickets (subject, description, priority, category, customer_id, ai_summary, ai_source, due_at, ai_state)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now() + make_interval(hours => $8::int), $9) RETURNING id`,
    [subject, description, quick.priority, quick.category, req.user.id, quick.summary, quick.source, SLA_HOURS[quick.priority], aiState],
  );
  const ticket = await loadTicket(req.user, rows[0]!.id);
  announceTicket(ticket, 'created', req.user.id);
  res.status(201).json({ ticket: forUser(req.user, ticket) });

  // Step 2: work on it in the background, then update open screens live
  workInBackground(ticket).catch((err) => console.error('Background work failed:', err));
});

/** Improves the triage with Gemini, then lets the assistant answer if the topic is safe. */
async function workInBackground(ticket: Record<string, any>) {
  let priority: Priority = ticket.priority;
  try {
    priority = (await refineTriage(ticket)) ?? priority;
    if (ticket.ai_state !== 'checking') return;
    // Gemini may have spotted something serious that the keywords missed
    const answer = priority === 'urgent' ? null : await findAnswer(await publishedArticles(), ticket.subject, ticket.description, ticket.customer_name);
    if (answer) await postAssistantAnswer(ticket, answer.reply, answer.article.id);
  } finally {
    // Whatever went wrong above, a ticket never stays stuck with the assistant
    const { rows } = await db.query(`UPDATE tickets SET ai_state = 'handed_over' WHERE id = $1 AND ai_state = 'checking' RETURNING id`, [ticket.id]);
    if (rows[0]) announceTicket(ticket, 'updated', null);
  }
}

async function postAssistantAnswer(ticket: Record<string, any>, reply: string, articleId: number) {
  const posted = await db.transaction(async (tx) => {
    // If a person replied while the assistant was thinking, ai_state has changed and the answer is dropped
    const { rows } = await tx.query(
      `UPDATE tickets SET ai_state = 'answered', status = 'pending', updated_at = now()
       WHERE id = $1 AND ai_state = 'checking' AND status = 'open' RETURNING id`,
      [ticket.id],
    );
    if (!rows[0]) return false;
    await tx.query('INSERT INTO messages (ticket_id, body, is_ai, article_id) VALUES ($1, $2, TRUE, $3)', [ticket.id, reply, articleId]);
    return true;
  });
  if (posted) announceTicket(ticket, 'assistant', null);
}

/** Returns the new priority, or undefined when nothing changed. */
async function refineTriage(ticket: Record<string, any>): Promise<Priority | undefined> {
  const better = await triage(ticket.subject, ticket.description);
  if (better.source === 'rules') return;
  const { rows } = await db.query(
    `UPDATE tickets SET category = $2, priority = $3, ai_summary = $4, ai_source = 'gemini',
            due_at = created_at + make_interval(hours => $5::int)
     WHERE id = $1 AND NOT triage_locked RETURNING id`,
    [ticket.id, better.category, better.priority, better.summary, SLA_HOURS[better.priority]],
  );
  if (rows[0]) announceTicket(ticket, 'updated', null);
  return better.priority;
}

ticketsRouter.get('/:id', async (req, res) => {
  const ticket = await loadTicket(req.user, req.params.id);
  const staff = isStaff(req.user);
  const [messages, events] = await Promise.all([
    db.query(
      `SELECT m.id, m.body, m.is_internal, m.used_ai_draft, m.created_at, m.author_id, m.is_ai, m.article_id,
              COALESCE(u.name, 'Assistant') AS author_name, COALESCE(u.role, 'agent') AS author_role
       FROM messages m LEFT JOIN users u ON u.id = m.author_id
       WHERE m.ticket_id = $1 ${staff ? '' : 'AND NOT m.is_internal'} ORDER BY m.created_at, m.id`,
      [ticket.id],
    ),
    staff
      ? db.query(
          `SELECT e.id, e.detail, e.created_at, u.name AS actor_name
           FROM events e LEFT JOIN users u ON u.id = e.actor_id
           WHERE e.ticket_id = $1 ORDER BY e.created_at, e.id`,
          [ticket.id],
        )
      : { rows: [] },
  ]);
  // Customers do not need to know which replies started as an AI draft
  const visible = staff ? messages.rows : messages.rows.map(({ used_ai_draft, ...m }) => m);
  res.json({ ticket: forUser(req.user, ticket), messages: visible, events: events.rows });
});

const messageBody = z.object({
  body: z.string().trim().min(1, 'Write a message first.').max(5000, 'Keep the message under 5,000 characters.'),
  internal: z.boolean().default(false),
  usedAiDraft: z.boolean().default(false),
  resolve: z.boolean().default(false),
});

ticketsRouter.post('/:id/messages', writeLimiter, async (req, res) => {
  const input = messageBody.parse(req.body);
  const ticket = await loadTicket(req.user, req.params.id);
  const staff = isStaff(req.user);
  const internal = staff && input.internal;

  // The message, the status change and the history entry are saved together or not at all
  await db.transaction(async (tx) => {
    await tx.query('INSERT INTO messages (ticket_id, author_id, body, is_internal, used_ai_draft) VALUES ($1, $2, $3, $4, $5)', [
      ticket.id, req.user.id, input.body, internal, staff && !internal && input.usedAiDraft,
    ]);
    if (internal) return;

    if (staff) {
      const status = input.resolve ? 'resolved' : 'pending';
      await tx.query(
        `UPDATE tickets SET status = $2::text, updated_at = now(),
                first_response_at = COALESCE(first_response_at, now()),
                assignee_id = COALESCE(assignee_id, $3::int),
                ai_state = CASE WHEN ai_state IN ('checking', 'answered') THEN 'handed_over' ELSE ai_state END,
                resolved_at = CASE WHEN $2::text = 'resolved' THEN now() END
         WHERE id = $1`,
        [ticket.id, status, req.user.id],
      );
      if (input.resolve && ticket.status !== 'resolved') await logEvent(tx, ticket.id, req.user.id, 'resolved this ticket');
    } else {
      // A customer reply always puts the ticket back in the agents' queue
      await returnToQueue(tx, ticket);
      if (ticket.status === 'resolved') await logEvent(tx, ticket.id, req.user.id, 'reopened this ticket');
    }
  });

  announceTicket(ticket, 'message', req.user.id, internal);
  res.status(201).json({ ok: true });
});

/** Opens the ticket for a person. If the assistant had it until now, the deadline starts from this moment. */
const returnToQueue = (tx: Pick<typeof db, 'query'>, ticket: Record<string, any>) =>
  tx.query(
    `UPDATE tickets SET status = 'open', resolved_at = NULL, updated_at = now(),
            due_at = CASE WHEN ai_state IN ('answered', 'solved') THEN now() + make_interval(hours => $2::int) ELSE due_at END,
            ai_state = CASE WHEN ai_state = 'none' THEN 'none' ELSE 'handed_over' END
     WHERE id = $1`,
    [ticket.id, SLA_HOURS[ticket.priority as Priority]],
  );

const logEvent = (tx: Pick<typeof db, 'query'>, ticketId: number, actorId: number, detail: string) =>
  tx.query('INSERT INTO events (ticket_id, actor_id, detail) VALUES ($1, $2, $3)', [ticketId, actorId, detail]);

const updateBody = z
  .object({
    status: z.enum(STATUSES),
    priority: z.enum(PRIORITIES),
    category: z.enum(CATEGORIES),
    assignee_id: z.number().int().positive().nullable(),
  })
  .partial();

ticketsRouter.patch('/:id', requireRole('agent', 'admin'), async (req, res) => {
  const changes = updateBody.parse(req.body);
  const ticket = await loadTicket(req.user, req.params.id);
  const history: string[] = [];

  if (changes.status && changes.status !== ticket.status) history.push(`set status to ${changes.status}`);
  if (changes.priority && changes.priority !== ticket.priority) history.push(`changed priority from ${ticket.priority} to ${changes.priority}`);
  if (changes.category && changes.category !== ticket.category) history.push(`moved this from ${ticket.category} to ${changes.category}`);
  if (changes.assignee_id !== undefined && changes.assignee_id !== ticket.assignee_id) {
    if (changes.assignee_id === null) history.push('removed the assignee');
    else {
      const { rows } = await db.query<{ name: string }>(
        `SELECT name FROM users WHERE id = $1 AND role <> 'customer' AND is_demo = $2`,
        [changes.assignee_id, ticket.customer_is_demo],
      );
      if (!rows[0]) throw new HttpError(400, 'Choose someone from the support team.');
      history.push(`assigned this to ${rows[0].name}`);
    }
  }

  if (history.length) {
    const next = { ...ticket, ...changes } as Record<string, any>;
    const triaged = next.priority !== ticket.priority || next.category !== ticket.category;
    await db.transaction(async (tx) => {
      await tx.query(
        `UPDATE tickets SET status = $2::text, priority = $3, category = $4, assignee_id = $5,
                triage_locked = triage_locked OR $6::boolean,
                due_at = CASE WHEN priority = $3 THEN due_at ELSE created_at + make_interval(hours => $7::int) END,
                resolved_at = CASE WHEN $2::text <> 'resolved' THEN NULL ELSE COALESCE(resolved_at, now()) END,
                updated_at = now()
         WHERE id = $1`,
        [ticket.id, next.status, next.priority, next.category, next.assignee_id, triaged, SLA_HOURS[next.priority as keyof typeof SLA_HOURS]],
      );
      for (const detail of history) await logEvent(tx, ticket.id, req.user.id, detail);
    });
    announceTicket(ticket, 'updated', req.user.id);
  }
  res.json({ ticket: forUser(req.user, await loadTicket(req.user, ticket.id)) });
});

/** Writes a draft for the agent. Nothing is saved or sent here: a person always presses Send. */
ticketsRouter.post('/:id/draft', requireRole('agent', 'admin'), aiLimiter, async (req, res) => {
  const ticket = await loadTicket(req.user, req.params.id);
  const { rows } = await db.query(
    `SELECT m.body, u.role FROM messages m LEFT JOIN users u ON u.id = m.author_id
     WHERE m.ticket_id = $1 AND NOT m.is_internal ORDER BY m.created_at DESC, m.id DESC LIMIT 10`,
    [ticket.id],
  );
  const conversation = rows.reverse().map((m) => ({
    from: m.role === 'customer' ? ('customer' as const) : ('agent' as const),
    text: m.body as string,
  }));
  res.json(
    await draftReply({
      subject: ticket.subject,
      category: ticket.category,
      customerName: ticket.customer_name,
      agentName: req.user.name,
      conversation: [{ from: 'customer', text: ticket.description }, ...conversation],
    }),
  );
});

/** The customer says whether the assistant's answer worked. */
ticketsRouter.post('/:id/assistant', requireRole('customer'), async (req, res) => {
  const { solved } = z.object({ solved: z.boolean() }).parse(req.body);
  const ticket = await loadTicket(req.user, req.params.id);
  if (ticket.ai_state !== 'answered') throw new HttpError(409, 'This ticket has already moved on. Refresh to see the latest.');
  await db.transaction(async (tx) => {
    if (solved) {
      await tx.query(`UPDATE tickets SET status = 'resolved', ai_state = 'solved', resolved_at = now(), updated_at = now() WHERE id = $1`, [ticket.id]);
      await logEvent(tx, ticket.id, req.user.id, 'said the assistant solved this');
    } else {
      await returnToQueue(tx, ticket);
      await logEvent(tx, ticket.id, req.user.id, 'asked for a person');
    }
  });
  // "message" makes agents see a notification when a customer asks for a person
  announceTicket(ticket, solved ? 'updated' : 'message', req.user.id);
  res.json({ ok: true });
});

ticketsRouter.post('/:id/rating', requireRole('customer'), async (req, res) => {
  const { rating } = z.object({ rating: z.number().int().min(1).max(5) }).parse(req.body);
  const ticket = await loadTicket(req.user, req.params.id);
  if (ticket.status !== 'resolved') throw new HttpError(400, 'You can rate a ticket once it is resolved.');
  await db.query('UPDATE tickets SET rating = $2 WHERE id = $1', [ticket.id, rating]);
  announceTicket(ticket, 'updated', req.user.id);
  res.json({ ok: true });
});
