import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

/** Throw this anywhere in a route to send a clear error to the browser. */
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    res.status(400).json({ error: issue?.message ?? 'Check the form and try again.', field: issue?.path.join('.') });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // Errors raised by Express itself, such as a request body that is not valid JSON
  if (err?.expose && err.status >= 400 && err.status < 500) {
    res.status(err.status).json({ error: 'The request could not be read.' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Try again in a moment.' });
}
