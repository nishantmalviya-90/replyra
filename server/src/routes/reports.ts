import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';

export const reportsRouter = Router();
reportsRouter.use(requireAuth, requireRole('agent', 'admin'));

const TIME_ZONE = 'Asia/Kolkata';

reportsRouter.get('/', async (req, res) => {
  const { days } = z.object({ days: z.coerce.number().pipe(z.union([z.literal(7), z.literal(14), z.literal(30)])).default(14) }).parse(req.query);

  // Every query below reads from this same set of tickets
  const scope = `
    WITH scoped AS (
      SELECT t.* FROM tickets t JOIN users c ON c.id = t.customer_id
      WHERE ${req.user.is_demo ? 'c.is_demo' : 'TRUE'}
    ), recent AS (
      SELECT * FROM scoped
      WHERE created_at >= (date_trunc('day', now() AT TIME ZONE '${TIME_ZONE}') - make_interval(days => $1::int - 1)) AT TIME ZONE '${TIME_ZONE}'
    )`;

  const [totals, daily, categories, agents] = await Promise.all([
    db.query(
      `${scope} SELECT
        (SELECT count(*)::int FROM scoped WHERE status = 'open') AS open,
        (SELECT count(*)::int FROM scoped WHERE status <> 'resolved' AND ai_state <> 'answered' AND due_at < now()) AS overdue,
        (SELECT count(*)::int FROM scoped WHERE status = 'open' AND assignee_id IS NULL) AS unassigned,
        count(*)::int AS created,
        count(*) FILTER (WHERE status = 'resolved')::int AS resolved,
        (avg(extract(epoch FROM first_response_at - created_at)) / 60)::float8 AS first_response_minutes,
        avg(rating)::float8 AS rating,
        count(rating)::int AS rating_count,
        count(*) FILTER (WHERE ai_state = 'solved')::int AS ai_solved,
        count(*) FILTER (WHERE EXISTS (SELECT 1 FROM messages m WHERE m.ticket_id = recent.id AND m.is_ai))::int AS ai_answered,
        (100.0 * count(*) FILTER (WHERE resolved_at <= due_at) / NULLIF(count(resolved_at), 0))::float8 AS sla_percent
       FROM recent`,
      [days],
    ),
    db.query(
      `${scope}, day_list AS (
        SELECT generate_series(
          (now() AT TIME ZONE '${TIME_ZONE}')::date - ($1::int - 1), (now() AT TIME ZONE '${TIME_ZONE}')::date, interval '1 day')::date AS day
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
        (SELECT count(*)::int FROM scoped WHERE (created_at AT TIME ZONE '${TIME_ZONE}')::date = d.day) AS created,
        (SELECT count(*)::int FROM scoped WHERE (resolved_at AT TIME ZONE '${TIME_ZONE}')::date = d.day) AS resolved
      FROM day_list d ORDER BY d.day`,
      [days],
    ),
    db.query(`${scope} SELECT category, count(*)::int AS total FROM recent GROUP BY category ORDER BY total DESC, category`, [days]),
    db.query(
      `${scope} SELECT u.id, u.name,
        count(*) FILTER (WHERE r.status <> 'resolved')::int AS active,
        count(*) FILTER (WHERE r.status = 'resolved')::int AS resolved,
        avg(r.rating)::float8 AS rating
       FROM recent r JOIN users u ON u.id = r.assignee_id GROUP BY u.id, u.name ORDER BY resolved DESC, u.name`,
      [days],
    ),
  ]);

  res.json({ days, totals: totals.rows[0], daily: daily.rows, categories: categories.rows, agents: agents.rows });
});
