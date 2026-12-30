import { db } from '../db.ts';
import type { Category } from '../types.ts';
import { hits } from './rules.ts';

export interface Article {
  id: number;
  title: string;
  body: string;
  category: Category;
  keywords: string;
  is_published: boolean;
  updated_at: string;
}

export async function publishedArticles(): Promise<Article[]> {
  const { rows } = await db.query<Article>('SELECT * FROM articles WHERE is_published ORDER BY category, title LIMIT 100');
  return rows;
}

/** Longer phrases are stronger evidence, so "reset password" counts 2 and "password" counts 1. */
export function phraseScore(article: Article, text: string): number {
  const clean = text.toLowerCase();
  return article.keywords
    .toLowerCase()
    .split(',')
    .map((phrase) => phrase.trim())
    .filter(Boolean)
    .reduce((score, phrase) => score + (hits(clean, [phrase]) ? phrase.split(' ').length : 0), 0);
}

const SKIP = new Set(['the', 'and', 'for', 'how', 'can', 'you', 'not', 'with', 'what', 'this', 'that', 'have', 'was', 'are', 'hai', 'nahi', 'kaise', 'mera', 'meri']);

/** Best matches first. Used by the help center search and by the hints on the new ticket form. */
export function searchArticles(articles: Article[], search: string): Article[] {
  const words = (search.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter((word) => !SKIP.has(word));
  return articles
    .map((article) => {
      const title = article.title.toLowerCase();
      const body = article.body.toLowerCase();
      const keywords = article.keywords.toLowerCase();
      const score = words.reduce(
        (sum, word) => sum + (title.includes(word) ? 3 : 0) + (keywords.includes(word) ? 2 : 0) + (body.includes(word) ? 1 : 0),
        phraseScore(article, search) * 2,
      );
      return { article, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ article }) => article);
}
