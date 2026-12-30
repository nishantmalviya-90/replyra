import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { HttpError } from '../middleware/errors.ts';
import { reconnectUser } from '../realtime.ts';
import { ROLES } from '../types.ts';

export const usersRouter = Router();
usersRouter.use(requireAuth);

/** The support team, for the "Assigned to" menu. Demo and real staff never mix. */
usersRouter.get('/staff', requireRole('agent', 'admin'), async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, name, role, is_demo FROM users WHERE role <> 'customer' AND ($1::boolean = FALSE OR is_demo) ORDER BY name`,
    [req.user.is_demo],
  );
  res.json({ staff: rows });
});

usersRouter.get('/', requireRole('admin'), async (req, res) => {
  const { rows } = await db.query(
    `SELECT u.id, u.name, u.email, u.role, u.is_demo, u.created_at,
            (SELECT count(*)::int FROM tickets t WHERE t.customer_id = u.id) AS tickets
     FROM users u WHERE ($1::boolean = FALSE OR u.is_demo)
     ORDER BY CASE u.role WHEN 'admin' THEN 0 WHEN 'agent' THEN 1 ELSE 2 END, u.name LIMIT 200`,
    [req.user.is_demo],
  );
  res.json({ users: rows });
});

usersRouter.patch('/:id', requireRole('admin'), async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { role } = z.object({ role: z.enum(ROLES) }).parse(req.body);
  if (req.user.is_demo) throw new HttpError(403, 'The demo account can look at roles but not change them.');
  if (id === req.user.id) throw new HttpError(400, 'You cannot change your own role.');
  const { rows } = await db.query('UPDATE users SET role = $2 WHERE id = $1 AND NOT is_demo RETURNING id, role', [id, role]);
  if (!rows[0]) throw new HttpError(404, 'This person was not found, or is a demo account.');
  reconnectUser(id);
  res.json({ user: rows[0] });
});
