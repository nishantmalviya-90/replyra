import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.ts';
import { COOKIE_NAME, startSession, userFromToken } from '../middleware/auth.ts';
import { HttpError } from '../middleware/errors.ts';
import { authLimiter } from '../middleware/limits.ts';
import { ROLES, type User } from '../types.ts';

export const authRouter = Router();

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'));
const signupBody = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(60, 'Name can be at most 60 characters.'),
  email,
  // bcrypt only reads the first 72 bytes of a password
  password: z.string().min(8, 'Use at least 8 characters.').max(72, 'Use at most 72 characters.'),
});
const loginBody = z.object({ email, password: z.string().min(1, 'Enter your password.').max(72) });

const publicUser = ({ id, name, email, role, is_demo }: User): User => ({ id, name, email, role, is_demo });

// Compared against when the email is unknown, so both cases take the same time
const DUMMY_HASH = bcrypt.hashSync('no-such-user', 10);

authRouter.post('/signup', authLimiter, async (req, res) => {
  const body = signupBody.parse(req.body);
  const hash = await bcrypt.hash(body.password, 10);
  // Role is never read from the request. Everyone who signs up is a customer.
  const { rows } = await db.query<User>(
    `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING RETURNING *`,
    [body.name, body.email, hash],
  );
  if (!rows[0]) throw new HttpError(409, 'An account with this email already exists. Log in instead.');
  startSession(res, rows[0].id);
  res.status(201).json({ user: publicUser(rows[0]) });
});

authRouter.post('/login', authLimiter, async (req, res) => {
  const body = loginBody.parse(req.body);
  const { rows } = await db.query<User & { password_hash: string }>('SELECT * FROM users WHERE email = $1', [body.email]);
  const matches = await bcrypt.compare(body.password, rows[0]?.password_hash ?? DUMMY_HASH);
  if (!rows[0] || !matches) throw new HttpError(401, 'Email or password is incorrect.');
  startSession(res, rows[0].id);
  res.json({ user: publicUser(rows[0]) });
});

/** One-click login for visitors who want to look around. Works only for demo accounts. */
authRouter.post('/demo', authLimiter, async (req, res) => {
  const { role } = z.object({ role: z.enum(ROLES) }).parse(req.body);
  const { rows } = await db.query<User>('SELECT * FROM users WHERE is_demo AND role = $1 ORDER BY id LIMIT 1', [role]);
  if (!rows[0]) throw new HttpError(404, 'The demo account is not ready yet. Try again in a moment.');
  startSession(res, rows[0].id);
  res.json({ user: publicUser(rows[0]) });
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.status(204).end();
});

/** Who is logged in? Visitors get null, which is a normal answer and not an error. */
authRouter.get('/me', async (req, res) => {
  res.json({ user: await userFromToken(req.cookies?.[COOKIE_NAME]) });
});
