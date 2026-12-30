import fs from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { z } from 'zod';
import { config, rootDir } from './config.ts';
import { errorHandler, HttpError } from './middleware/errors.ts';
import { aiLimiter } from './middleware/limits.ts';
import { articlesRouter } from './routes/articles.ts';
import { authRouter } from './routes/auth.ts';
import { reportsRouter } from './routes/reports.ts';
import { ticketsRouter } from './routes/tickets.ts';
import { usersRouter } from './routes/users.ts';
import { triage } from './services/ai.ts';
import { publishedArticles } from './services/articles.ts';
import { matchArticle, needsPerson } from './services/assistant.ts';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // the host's proxy tells us the visitor's real IP, used by rate limits

  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
  app.use(compression());
  app.use(express.json({ limit: '50kb' }));
  app.use(cookieParser());

  // The host calls this every few seconds and restarts the server when it fails. It does not ask the database,
  // so a short database problem cannot cause a restart, and a free database is allowed to sleep.
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ai: config.geminiKey ? 'gemini' : 'rules' });
  });

  // Powers the "try it" box on the landing page. Nothing is saved.
  app.post('/api/try-triage', aiLimiter, async (req, res) => {
    const { text } = z
      .object({ text: z.string().trim().min(10, 'Write at least 10 characters.').max(600, 'Keep it under 600 characters.') })
      .parse(req.body);
    const result = await triage('', text);
    const article = needsPerson(text, result.priority) ? null : matchArticle(await publishedArticles(), text);
    res.json({ ...result, article: article && { id: article.id, title: article.title } });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/articles', articlesRouter);
  app.use('/api/tickets', ticketsRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/users', usersRouter);
  app.use('/api', () => {
    throw new HttpError(404, 'No such API route.');
  });

  // In production this server also sends the built React app, so one link runs everything
  const clientDist = path.join(rootDir, 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use('/assets', express.static(path.join(clientDist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(clientDist, { index: false }));
    app.get('/{*path}', (_req, res) => {
      res.set('Cache-Control', 'no-cache').sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
