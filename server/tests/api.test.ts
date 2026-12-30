import request from 'supertest';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.ts';
import { db, initDb } from '../src/db.ts';
import { refreshDemoData, seedArticles } from '../src/seed.ts';

const app = createApp();
type Agent = ReturnType<typeof request.agent>;

async function signup(name: string, role = 'customer'): Promise<Agent> {
  const agent = request.agent(app);
  const email = `${name.toLowerCase()}@real.test`;
  await agent.post('/api/auth/signup').send({ name, email, password: 'password123' }).expect(201);
  if (role !== 'customer') await db.query('UPDATE users SET role = $2 WHERE email = $1', [email, role]);
  return agent;
}
async function demo(role: string): Promise<Agent> {
  const agent = request.agent(app);
  await agent.post('/api/auth/demo').send({ role }).expect(200);
  return agent;
}
const newTicket = async (who: Agent) =>
  (await who.post('/api/tickets').send({ subject: 'Charged twice for one order', description: 'Please refund the second payment.' }).expect(201)).body.ticket;

let customer: Agent, stranger: Agent, staff: Agent, demoAgent: Agent, demoAdmin: Agent;

beforeAll(async () => {
  await initDb({ inMemory: true });
  await seedArticles();
  await refreshDemoData();
  customer = await signup('Customer');
  stranger = await signup('Stranger');
  staff = await signup('Staff', 'agent');
  demoAgent = await demo('agent');
  demoAdmin = await demo('admin');
});

describe('accounts', () => {
  it('ignores a role sent during signup', async () => {
    const res = await request(app).post('/api/auth/signup').send({ name: 'Sneaky', email: 'sneaky@real.test', password: 'password123', role: 'admin' });
    expect(res.body.user.role).toBe('customer');
    expect(res.body.user.password_hash).toBeUndefined();
    expect(res.headers['set-cookie']?.[0]).toContain('HttpOnly');
  });
  it('rejects a duplicate email and a wrong password', async () => {
    await request(app).post('/api/auth/signup').send({ name: 'Copy', email: 'CUSTOMER@real.test', password: 'password123' }).expect(409);
    await request(app).post('/api/auth/login').send({ email: 'customer@real.test', password: 'wrong-password' }).expect(401);
  });
  it('blocks visitors who are not logged in', async () => {
    await request(app).get('/api/tickets').expect(401);
    await request(app).get('/api/tickets').set('Cookie', 'session=fake').expect(401);
  });
});

describe('who can see what', () => {
  it('keeps a ticket private to its customer and real staff', async () => {
    const ticket = await newTicket(customer);
    await customer.get(`/api/tickets/${ticket.id}`).expect(200);
    await staff.get(`/api/tickets/${ticket.id}`).expect(200);
    await stranger.get(`/api/tickets/${ticket.id}`).expect(404);
    await demoAgent.get(`/api/tickets/${ticket.id}`).expect(404);
    await demoAgent.patch(`/api/tickets/${ticket.id}`).send({ status: 'resolved' }).expect(404);
  });
  it('shows demo staff demo tickets only', async () => {
    const list = await demoAgent.get('/api/tickets?search=charged').expect(200);
    expect(list.body.tickets.length).toBeGreaterThan(0);
    expect(list.body.tickets.every((t: any) => t.customer_email.endsWith('@demo.test'))).toBe(true);
    const people = await demoAdmin.get('/api/users').expect(200);
    expect(people.body.users.every((u: any) => u.is_demo)).toBe(true);
  });
  it('hides internal notes and AI details from customers', async () => {
    const ticket = await newTicket(customer);
    await staff.post(`/api/tickets/${ticket.id}/messages`).send({ body: 'Secret note', internal: true }).expect(201);
    const mine = (await customer.get(`/api/tickets/${ticket.id}`)).body;
    expect(mine.messages).toHaveLength(0);
    expect(mine.ticket.ai_summary).toBeUndefined();
    expect(mine.ticket.status).toBe('open');
    expect((await staff.get(`/api/tickets/${ticket.id}`)).body.messages).toHaveLength(1);
  });
  it('limits staff and admin actions by role', async () => {
    const ticket = await newTicket(customer);
    await customer.patch(`/api/tickets/${ticket.id}`).send({ priority: 'low' }).expect(403);
    await customer.post(`/api/tickets/${ticket.id}/draft`).expect(403);
    await customer.get('/api/reports').expect(403);
    await staff.get('/api/users').expect(403);
    await demoAdmin.patch('/api/users/1').send({ role: 'admin' }).expect(403);
  });
});

describe('ticket life cycle', () => {
  it('goes from open to resolved, rated and reopened', async () => {
    const { id } = await newTicket(customer);
    const load = async () => (await staff.get(`/api/tickets/${id}`)).body;
    expect((await load()).ticket).toMatchObject({ status: 'open', category: 'billing', priority: 'urgent' });

    const draft = await staff.post(`/api/tickets/${id}/draft`).expect(200);
    expect((await load()).messages).toHaveLength(0); // a draft is never sent by itself

    await staff.post(`/api/tickets/${id}/messages`).send({ body: draft.body.reply, usedAiDraft: true }).expect(201);
    expect((await load()).ticket).toMatchObject({ status: 'pending', assignee_name: 'Staff' });

    await customer.post(`/api/tickets/${id}/rating`).send({ rating: 5 }).expect(400);
    await staff.post(`/api/tickets/${id}/messages`).send({ body: 'Refund sent.', resolve: true }).expect(201);
    await customer.post(`/api/tickets/${id}/rating`).send({ rating: 5 }).expect(200);
    expect((await load()).ticket).toMatchObject({ status: 'resolved', rating: 5 });

    await customer.post(`/api/tickets/${id}/messages`).send({ body: 'It happened again.' }).expect(201);
    const reopened = await load();
    expect(reopened.ticket).toMatchObject({ status: 'open', resolved_at: null });
    expect(reopened.events.map((e: any) => e.detail)).toEqual(['resolved this ticket', 'reopened this ticket']);
  });

  it('moves the deadline when an agent changes priority', async () => {
    const ticket = await newTicket(customer);
    const res = await staff.patch(`/api/tickets/${ticket.id}`).send({ priority: 'low' }).expect(200);
    const hours = (Date.parse(res.body.ticket.due_at) - Date.parse(res.body.ticket.created_at)) / 3_600_000;
    expect(hours).toBeCloseTo(72);
  });

  it('validates input', async () => {
    await customer.post('/api/tickets').send({ subject: 'Hi', description: 'short' }).expect(400);
    await staff.get('/api/tickets?status=banana').expect(400);
    await staff.get('/api/tickets/abc').expect(404);
  });

  it('treats % and quotes in search as plain text', async () => {
    expect((await staff.get('/api/tickets').query({ search: '%' })).body.total).toBe(0);
    await staff.get('/api/tickets').query({ search: "'; DROP TABLE tickets; --" }).expect(200);
    await staff.get('/api/tickets').expect(200);
  });
});

describe('assistant', () => {
  const ask = async (subject: string, description: string) => {
    const { body } = await customer.post('/api/tickets').send({ subject, description }).expect(201);
    // The answer is written in the background, so wait until the assistant has decided
    return vi.waitFor(async () => {
      const res = await customer.get(`/api/tickets/${body.ticket.id}`);
      expect(res.body.ticket.ai_state).not.toBe('checking');
      return res.body;
    }, 5000);
  };

  it('answers a simple question from an article and closes it when that worked', async () => {
    const { ticket, messages } = await ask('How do I reset my password?', 'I forgot my password and want a new one.');
    expect(ticket).toMatchObject({ ai_state: 'answered', status: 'pending' });
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({ is_ai: true, author_name: 'Assistant' });
    expect(messages[0].article_id).toBeGreaterThan(0);
    await stranger.post(`/api/tickets/${ticket.id}/assistant`).send({ solved: true }).expect(404);
    await customer.post(`/api/tickets/${ticket.id}/assistant`).send({ solved: true }).expect(200);
    expect((await customer.get(`/api/tickets/${ticket.id}`)).body.ticket).toMatchObject({ ai_state: 'solved', status: 'resolved' });
    await customer.post(`/api/tickets/${ticket.id}/assistant`).send({ solved: true }).expect(409);
  });

  it('gives the ticket to a person when the customer asks', async () => {
    const { ticket } = await ask('Password reset', 'How can I reset password on my phone?');
    await customer.post(`/api/tickets/${ticket.id}/assistant`).send({ solved: false }).expect(200);
    expect((await customer.get(`/api/tickets/${ticket.id}`)).body.ticket).toMatchObject({ ai_state: 'handed_over', status: 'open' });
  });

  it.each([
    ['Refund for my invoice', 'Please download invoice and refund the payment for it.'],
    ['Password was changed', 'My account is hacked and someone did a password reset.'],
    ['Something else', 'My cat sat on the keyboard and now I have a poem.'],
  ])('never answers "%s" by itself', async (subject, text) => {
    const { ticket, messages } = await ask(subject, text);
    expect(ticket).toMatchObject({ ai_state: 'handed_over', status: 'open' });
    expect(messages).toHaveLength(0);
  });
});

describe('help center', () => {
  it('is public, searchable and hides drafts', async () => {
    await db.query(`INSERT INTO articles (title, body, category, is_published) VALUES ('Secret draft', 'Not ready for customers yet.', 'general', FALSE)`);
    const all = (await request(app).get('/api/articles').expect(200)).body.articles;
    expect(all.length).toBeGreaterThan(5);
    expect(all.some((a: any) => a.title === 'Secret draft')).toBe(false);
    const found = (await request(app).get('/api/articles?search=forgot password')).body.articles;
    expect(found[0].title).toBe('Reset your password');
  });
  it('lets only a real admin change articles', async () => {
    const article = { title: 'Gift cards', body: 'You can buy gift cards in every store.', category: 'general' };
    await request(app).post('/api/articles').send(article).expect(401);
    await staff.post('/api/articles').send(article).expect(403);
    await demoAdmin.post('/api/articles').send(article).expect(403);
    const owner = await signup('Owner', 'admin');
    const { body } = await owner.post('/api/articles').send(article).expect(201);
    await owner.put(`/api/articles/${body.article.id}`).send({ ...article, title: 'Gift cards and vouchers' }).expect(200);
    await owner.delete(`/api/articles/${body.article.id}`).expect(204);
    await request(app).get(`/api/articles/${body.article.id}`).expect(404);
  });
});

describe('reports', () => {
  it('counts every day in the range', async () => {
    const res = await demoAdmin.get('/api/reports?days=7').expect(200);
    expect(res.body.daily).toHaveLength(7);
    expect(res.body.totals.open).toBeGreaterThan(0);
    expect(res.body.totals.sla_percent).toBeGreaterThan(0);
    expect(res.body.totals.ai_solved).toBeGreaterThan(0);
    expect(res.body.totals.ai_answered).toBeGreaterThanOrEqual(res.body.totals.ai_solved);
  });
});
