import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.ts';
import { db } from '../db.ts';
import type { Role, User } from '../types.ts';
import { HttpError } from './errors.ts';

export const COOKIE_NAME = 'session';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function startSession(res: Response, userId: number) {
  const token = jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true, // page scripts cannot read the token, so XSS cannot steal it
    sameSite: 'lax', // other websites cannot send it with their POST requests
    secure: config.isProduction, // HTTPS only on the live site
    maxAge: WEEK_MS,
  });
}

/** Turns a session token into the user it belongs to, or null. */
export async function userFromToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    // Load the user every time, so a role change works at once and not after the token expires
    const { rows } = await db.query<User>('SELECT id, name, email, role, is_demo FROM users WHERE id = $1', [
      Number(payload.sub),
    ]);
    return rows[0] ?? null;
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) return null;
    throw err;
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const user = await userFromToken(req.cookies?.[COOKIE_NAME]);
  if (!user) throw new HttpError(401, 'Log in to continue.');
  req.user = user;
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!roles.includes(req.user.role)) throw new HttpError(403, 'Your account cannot do this.');
    next();
  };
}
