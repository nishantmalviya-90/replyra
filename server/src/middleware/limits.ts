import { rateLimit } from 'express-rate-limit';

const limiter = (limit: number, minutes: number, error: string) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error },
    skip: () => process.env.NODE_ENV === 'test',
  });

export const authLimiter = limiter(30, 15, 'Too many login attempts. Try again in 15 minutes.');
export const aiLimiter = limiter(12, 1, 'That is a lot of AI requests. Try again in a minute.');
export const writeLimiter = limiter(60, 5, 'You are sending too fast. Try again in a few minutes.');
