import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { HttpError } from '../middleware/errors.ts';
import { publishedArticles, searchArticles } from '../services/articles.ts';
import { CATEGORIES } from '../types.ts';

export const articlesRouter = Router();

const forPublic = ({ keywords, is_published, ...article }: Awaited<ReturnType<typeof publishedArticles>>[number]) => article;

/** The help center is public, so reading articles needs no login. */
articlesRouter.get('/', async (req, res) => {
  const { search } = z.object({ search: z.string().trim().max(200).default('') }).parse(req.query);
  const all = await publishedArticles();
  res.json({ articles: (search ? searchArticles(all, search) : all).map(forPublic) });
});

articlesRouter.get('/manage', requireAuth, requireRole('agent', 'admin'), async (_req, res) => {
  const { rows } = await db.query('SELECT * FROM articles ORDER BY category, title LIMIT 200');
  res.json({ articles: rows });
});

const idParam = z.coerce.number().int().positive().max(2147483647);

articlesRouter.get('/:id', async (req, res) => {
  const id = idParam.safeParse(req.params.id);
  const article = id.success && (await publishedArticles()).find((a) => a.id === id.data);
  if (!article) throw new HttpError(404, 'This article does not exist any more.');
  res.json({ article: forPublic(article) });
});

const articleBody = z.object({
  title: z.string().trim().min(5, 'Write a title of at least 5 characters.').max(120, 'Keep the title under 120 characters.'),
  body: z.string().trim().min(20, 'Write at least 20 characters.').max(4000, 'Keep the article under 4,000 characters.'),
  category: z.enum(CATEGORIES),
  keywords: z.string().trim().max(500, 'Keep the phrases under 500 characters.').default(''),
  is_published: z.boolean().default(true),
});

// Visitors share the demo admin account, so it can read articles but never change the public help center
articlesRouter.use(requireAuth, requireRole('admin'), (req, _res, next) => {
  if (req.user.is_demo) throw new HttpError(403, 'The demo account can read articles but not change them.');
  next();
});

articlesRouter.post('/', async (req, res) => {
  const a = articleBody.parse(req.body);
  const { rows } = await db.query(
    'INSERT INTO articles (title, body, category, keywords, is_published) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    [a.title, a.body, a.category, a.keywords, a.is_published],
  );
  res.status(201).json({ article: rows[0] });
});

articlesRouter.put('/:id', async (req, res) => {
  const a = articleBody.parse(req.body);
  const { rows } = await db.query(
    `UPDATE articles SET title = $2, body = $3, category = $4, keywords = $5, is_published = $6, updated_at = now()
     WHERE id = $1 RETURNING *`,
    [idParam.parse(req.params.id), a.title, a.body, a.category, a.keywords, a.is_published],
  );
  if (!rows[0]) throw new HttpError(404, 'This article does not exist any more.');
  res.json({ article: rows[0] });
});

articlesRouter.delete('/:id', async (req, res) => {
  await db.query('DELETE FROM articles WHERE id = $1', [idParam.parse(req.params.id)]);
  res.status(204).end();
});
