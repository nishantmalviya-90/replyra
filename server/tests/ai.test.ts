import { afterEach, describe, expect, it, vi } from 'vitest';
import { config } from '../src/config.ts';
import { draftReply, triage } from '../src/services/ai.ts';
import { findAnswer } from '../src/services/assistant.ts';

const answerWith = (value: unknown, status = 200) =>
  vi.stubGlobal('fetch', vi.fn(async () =>
    new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] }), { status })));

describe('AI service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    config.geminiKey = '';
  });

  it('uses the Gemini answer when it is valid', async () => {
    config.geminiKey = 'test';
    answerWith({ category: 'orders', priority: 'low', summary: 'Asks about delivery.' });
    expect(await triage('Hi', 'When will it arrive?')).toEqual({
      category: 'orders', priority: 'low', summary: 'Asks about delivery.', source: 'gemini',
    });
  });

  it('falls back to rules when Gemini invents a category', async () => {
    config.geminiKey = 'test';
    answerWith({ category: 'pizza', priority: 'low', summary: 'x' });
    expect(await triage('Refund', 'Please refund my payment.')).toMatchObject({ category: 'billing', source: 'rules' });
  });

  it('falls back to rules when the free quota is used up', async () => {
    config.geminiKey = 'test';
    answerWith({}, 429);
    expect((await triage('Refund', 'Please refund my payment.')).source).toBe('rules');
  });

  it('still drafts a reply without a key', async () => {
    const draft = await draftReply({ subject: 's', category: 'billing', customerName: 'Ananya Rao', agentName: 'Kabir', conversation: [] });
    expect(draft.source).toBe('rules');
    expect(draft.reply).toContain('Hi Ananya');
  });

  const articles = [{ id: 7, title: 'Track your order', body: 'Open My orders.', category: 'orders' as const, keywords: 'track order', is_published: true, updated_at: '' }];

  it('uses an assistant answer only when it names a real article', async () => {
    config.geminiKey = 'test';
    answerWith({ can_answer: true, article_id: 7, reply: 'Hi Asha, open My orders.' });
    expect(await findAnswer(articles, 'Where is it', 'My parcel?', 'Asha K')).toMatchObject({ source: 'gemini', article: { id: 7 } });
    answerWith({ can_answer: true, article_id: 99, reply: 'I made this up.' });
    expect(await findAnswer(articles, 'Where is it', 'My parcel?', 'Asha K')).toBeNull();
    answerWith({ can_answer: false, article_id: 0, reply: '' });
    expect(await findAnswer(articles, 'track order', 'x', 'Asha K')).toBeNull();
  });
});
