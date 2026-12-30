import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { config } from './config.ts';
import { db, type Queryable } from './db.ts';
import { triageWithRules } from './services/rules.ts';
import { SLA_HOURS, type Category, type Priority, type Status } from './types.ts';

/** Creates your private admin from ADMIN_EMAIL and ADMIN_PASSWORD. Demo accounts stay separate. */
export async function createAdmin() {
  if (!config.adminEmail || !config.adminPassword) return;
  const hash = await bcrypt.hash(config.adminPassword, 10);
  await db.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ('Admin', $1, $2, 'admin')
     ON CONFLICT (email) DO UPDATE SET role = 'admin', password_hash = $2 WHERE NOT users.is_demo`,
    [config.adminEmail, hash],
  );
}

const ARTICLES: [title: string, category: Category, keywords: string, body: string][] = [
  ['Reset your password', 'account', 'password, reset, reset password, forgot password, forgot my password, change password, password bhool gaya, password reset, password kaise',
    '1. Open the login page and choose "Forgot password".\n2. Enter the email address of your account.\n3. Open the email we send you and choose a new password within 30 minutes.\n\nNo email after 5 minutes? Look in your spam folder, and check that you typed the same address you signed up with.'],
  ['OTP does not arrive', 'account', 'otp, otp nahi, otp nahi aaya, otp nahi aa raha, no otp, otp not coming, verification code',
    '1. Wait 60 seconds, then choose "Send again". Only the newest OTP works.\n2. Check that your phone has signal and can receive SMS.\n3. Turn off "Do not disturb" and any SMS blocking app.\n\nAfter 5 wrong tries the account is locked for 30 minutes to keep it safe. It opens again by itself.'],
  ['Change your phone number or email', 'account', 'phone number, change phone, change phone number, new number, update phone number, change email, email address, update email',
    '1. Open Profile, then Contact details.\n2. Choose Edit next to your phone number or email.\n3. Enter the new one and confirm it with the OTP we send there.\n\nYour orders and saved addresses stay the same.'],
  ['Track your order', 'orders', 'track, track order, track my order, tracking, tracking link, where is my order, order status, order kahan, kab aayega, kab tak aayega',
    '1. Open My orders and choose the order.\n2. Choose Track. You will see where the parcel is and the expected day.\n\nThe tracking link starts working about 24 hours after we send the parcel.'],
  ['Exchange for another size', 'orders', 'exchange, size, bigger size, smaller size, different size, change size, exchange size, size change',
    '1. Open My orders, choose the item, then Exchange.\n2. Pick the new size and a pickup day.\n3. Keep the tags on. The courier collects the old item and brings the new one.\n\nYou can exchange an item within 10 days of delivery.'],
  ['Get an invoice or add a GST number', 'billing', 'invoice, gst, gst number, bill, download invoice, tax invoice, company name on invoice',
    '1. Open My orders, choose the order, then Download invoice.\n2. To add a GST number, open Profile, then Tax details, and save it there.\n\nThe GST number appears on new invoices. For an invoice that already exists, open the order and choose "Update invoice" within 7 days.'],
  ['Use a coupon', 'billing', 'coupon, coupon code, promo code, discount code, apply coupon, coupon not working',
    '1. Add your items to the cart and open the cart.\n2. Enter the code under "Apply coupon".\n\nA code may need a minimum order value, and only one code works per order. Codes stop working after their last date.'],
  ['The app or website does not load', 'technical', 'not loading, blank page, slow, website slow, app slow, page not loading, clear cache, nahi khul raha, website is slow',
    '1. Refresh the page, or close the app fully and open it again.\n2. Update the app or your browser to the newest version.\n3. Try another network, for example mobile data in place of Wi-Fi.\n4. In a browser, open a private window. If it works there, clear the cache for our website.'],
  ['Stores and opening hours', 'general', 'store, stores, visit you, shop near me, opening hours, store timing, store in, timing',
    'Our stores in Pune, Mumbai and Bengaluru are open every day from 11 am to 9 pm.\n\nYou can try, buy and exchange items there. Bring the order number if you want to exchange something you bought online.'],
];

/** Fills the help center once. After that, your own edits are never overwritten. */
export async function seedArticles() {
  const { rows } = await db.query(`SELECT 1 FROM app_meta WHERE key = 'articles_seeded'`);
  if (rows[0]) return;
  await db.transaction(async (tx) => {
    for (const [title, category, keywords, body] of ARTICLES) {
      await tx.query('INSERT INTO articles (title, category, keywords, body) VALUES ($1, $2, $3, $4)', [title, category, keywords, body]);
    }
    await tx.query(`INSERT INTO app_meta (key, value) VALUES ('articles_seeded', 'yes')`);
  });
}

const PEOPLE = [
  ['Ananya Rao', 'customer@demo.test', 'customer'],
  ['Kabir Sethi', 'agent@demo.test', 'agent'],
  ['Meera Joshi', 'admin@demo.test', 'admin'],
  ['Farhan Ali', 'farhan@demo.test', 'agent'],
  ['Rohan Gupta', 'rohan@demo.test', 'customer'],
  ['Sneha Pillai', 'sneha@demo.test', 'customer'],
  ['Imran Shaikh', 'imran@demo.test', 'customer'],
  ['Priya Nair', 'priya@demo.test', 'customer'],
] as const;

interface Sample {
  who: string;
  subject: string;
  text: string;
  hoursAgo: number;
  status: Status;
  agent?: string;
  replies?: [from: string, text: string, hoursLater: number, internal?: boolean][];
  resolvedAfter?: number;
  rating?: number;
  /** The assistant answered from this article, and what happened next */
  assistant?: { article: string; state: 'answered' | 'solved' | 'handed_over' };
}

const ANANYA = 'customer@demo.test';
const KABIR = 'agent@demo.test';
const FARHAN = 'farhan@demo.test';
const ROHAN = 'rohan@demo.test';
const SNEHA = 'sneha@demo.test';
const IMRAN = 'imran@demo.test';
const PRIYA = 'priya@demo.test';

const SAMPLES: Sample[] = [
  { who: ANANYA, subject: 'Charged twice for the same order', text: 'My card was charged twice for order 48213. The bank shows two payments of Rs 1,499 on the same day. Please refund the extra one.', hoursAgo: 1.5, status: 'open' },
  { who: ROHAN, subject: 'App crashes when I open my cart', text: 'The app crashes every time I open the cart. I am on Android 16 and I have already reinstalled it.', hoursAgo: 3, status: 'open', agent: KABIR, replies: [[FARHAN, 'Two more people reported this on Android 16 today. Looks linked to the last release.', 0.5, true]] },
  { who: SNEHA, subject: 'Received the wrong item', text: 'I ordered a blue kurta in size M and received a red one in size XL. I need the right one before Saturday.', hoursAgo: 6, status: 'pending', agent: KABIR, replies: [[KABIR, 'Hi Sneha,\n\nI am sorry about the mix-up. I have found your order and the blue one in size M is in stock. Could you send a photo of the label on the parcel, so I can arrange the exchange?\n\nRegards,\nKabir', 0.7]] },
  { who: IMRAN, subject: 'OTP nahi aa raha, login nahi ho pa raha', text: 'Subah se login try kar raha hoon par OTP nahi aaya. Account locked dikha raha hai. Please jaldi check kijiye.', hoursAgo: 9, status: 'open', assistant: { article: 'OTP does not arrive', state: 'handed_over' } },
  { who: PRIYA, subject: 'How do I add a GST number to my invoice?', text: 'Quick question: how do I add my company GST number to an invoice that is already generated?', hoursAgo: 12, status: 'pending', assistant: { article: 'Get an invoice or add a GST number', state: 'answered' } },
  { who: ANANYA, subject: 'Can I exchange my kurta for a bigger size?', text: 'The kurta is a little tight. How do I exchange it for a bigger size?', hoursAgo: 20, status: 'resolved', assistant: { article: 'Exchange for another size', state: 'solved' }, resolvedAfter: 0.1, rating: 5 },
  { who: ANANYA, subject: 'Parcel shows delivered but I did not get it', text: 'Tracking says my parcel was delivered yesterday, but nobody received it. I checked with the neighbours too. Still waiting.', hoursAgo: 27, status: 'pending', agent: FARHAN, replies: [[FARHAN, 'Hi Ananya,\n\nThank you for checking with the neighbours. I have asked the courier for the delivery photo and will write back as soon as they answer.\n\nRegards,\nFarhan', 1.5], [ANANYA, 'Thank you. I am at home all day if they want to call me.', 2.5], [FARHAN, 'That helps, I have passed it on to them.', 3]] },
  { who: ROHAN, subject: 'Payment failed but money was debited', text: 'I paid by UPI and the payment failed on the website, but the money was debited from my bank.', hoursAgo: 30, status: 'resolved', agent: KABIR, replies: [[KABIR, 'Hi Rohan,\n\nI can see the failed payment. The bank reverses these automatically. Please tell me if it has not come back by tomorrow evening.\n\nRegards,\nKabir', 0.6], [ROHAN, 'It is back in my account. Thanks for the quick reply!', 5]], resolvedAfter: 5.5, rating: 5 },
  { who: SNEHA, subject: 'Suggestion: show size chart on phone', text: 'Just a suggestion. The size chart is hard to find on my phone. It would be nice to see it next to the size buttons.', hoursAgo: 50, status: 'resolved', agent: FARHAN, replies: [[FARHAN, 'Hi Sneha,\n\nThat is a good idea. I have shared it with our product team.\n\nRegards,\nFarhan', 4]], resolvedAfter: 4, rating: 4 },
  { who: IMRAN, subject: 'Change the phone number on my account', text: 'I have a new number and want to update the phone number on my profile.', hoursAgo: 55, status: 'resolved', agent: KABIR, replies: [[KABIR, 'Hi Imran,\n\nYou can change it under Profile, then Contact. We will send an OTP to the new number.\n\nRegards,\nKabir', 1]], resolvedAfter: 2, rating: 5 },
  { who: PRIYA, subject: 'Page goes blank at checkout', text: 'The website shows a blank page after I press Pay. I tried Chrome and Edge, same error.', hoursAgo: 76, status: 'resolved', agent: KABIR, replies: [[KABIR, 'Hi Priya,\n\nThis was a problem with one of our payment pages and it is fixed now. Could you try once more?\n\nRegards,\nKabir', 2], [PRIYA, 'Working now, thank you.', 3]], resolvedAfter: 9, rating: 4 },
];

// Short, already finished tickets that give the reports page a realistic history
// A third value is the help article that the assistant used to solve it.
const HISTORY: [subject: string, text: string, article?: string][] = [
  ['Refund not received yet', 'I returned the shoes last week and the refund has not reached my account.'],
  ['Order is late', 'My order was due on Monday and the delivery is late.'],
  ['How do I reset my password?', 'I forgot my password. How can I change it?', 'Reset your password'],
  ['Website is slow today', 'Pages take a long time and sometimes show an error.'],
  ['Need an invoice for my order', 'Where can I download the invoice for my last order?', 'Get an invoice or add a GST number'],
  ['Damaged packaging', 'The parcel arrived damaged but the item inside is fine.'],
  ['Coupon is not applied', 'The coupon shows an error and the price does not change.'],
  ['Do you have a store in Pune?', 'Just wondering if I can visit you in person.', 'Stores and opening hours'],
  ['Exchange for a bigger size', 'I want to exchange my order for a bigger size.', 'Exchange for another size'],
];

async function insertSample(tx: Queryable, ids: Map<string, number>, articles: Map<string, { id: number; body: string }>, s: Sample) {
  const t = triageWithRules(s.subject, s.text) as { category: Category; priority: Priority; summary: string };
  const created = Date.now() - s.hoursAgo * 3_600_000;
  const at = (hours: number) => new Date(created + hours * 3_600_000);
  const staff = [KABIR, FARHAN];
  const firstReply = s.replies?.find(([from, , , internal]) => staff.includes(from) && !internal);
  const lastChange = s.resolvedAfter ?? s.replies?.filter((r) => !r[3]).at(-1)?.[2] ?? 0;

  const { rows } = await tx.query<{ id: number }>(
    `INSERT INTO tickets (subject, description, status, priority, category, customer_id, assignee_id, ai_summary,
                          due_at, first_response_at, resolved_at, rating, created_at, updated_at, ai_state)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING id`,
    [
      s.subject, s.text, s.status, t.priority, t.category, ids.get(s.who), s.agent ? ids.get(s.agent) : null, t.summary,
      at(SLA_HOURS[t.priority]), firstReply ? at(firstReply[2]) : null, s.resolvedAfter ? at(s.resolvedAfter) : null,
      s.rating ?? null, at(0), at(lastChange), s.assistant?.state ?? 'none',
    ],
  );
  const ticketId = rows[0]!.id;
  if (s.assistant) {
    // The article is missing if the owner deleted it. The demo then shows the answer without a link.
    const article = articles.get(s.assistant.article);
    const name = PEOPLE.find(([, email]) => email === s.who)![0].split(' ')[0];
    await tx.query('INSERT INTO messages (ticket_id, body, is_ai, article_id, created_at) VALUES ($1, $2, TRUE, $3, $4)', [
      ticketId, `Hi ${name},\n\nThis should help.\n\n${article?.body ?? 'Please open the help center and search for your question.'}`, article?.id ?? null, at(0.01),
    ]);
  }
  for (const [from, text, later, internal = false] of s.replies ?? []) {
    await tx.query('INSERT INTO messages (ticket_id, author_id, body, is_internal, created_at) VALUES ($1, $2, $3, $4, $5)', [
      ticketId, ids.get(from), text, internal, at(later),
    ]);
  }
  if (s.assistant?.state === 'handed_over') {
    await tx.query(`INSERT INTO events (ticket_id, actor_id, detail, created_at) VALUES ($1, $2, 'asked for a person', $3)`, [ticketId, ids.get(s.who), at(0.05)]);
  }
  if (s.resolvedAfter) {
    const byAssistant = s.assistant?.state === 'solved';
    await tx.query('INSERT INTO events (ticket_id, actor_id, detail, created_at) VALUES ($1, $2, $3, $4)', [
      ticketId, ids.get(byAssistant ? s.who : s.agent!), byAssistant ? 'said the assistant solved this' : 'resolved this ticket', at(s.resolvedAfter),
    ]);
  }
}

/** Puts the demo back to a clean state, at most once a day. Real accounts and tickets are never touched. */
export async function refreshDemoData() {
  const { rows } = await db.query<{ value: string }>(`SELECT value FROM app_meta WHERE key = 'demo_v2_refreshed_at'`);
  if (rows[0] && Date.now() - Number(rows[0].value) < 24 * 3_600_000) return;

  // Nobody needs this password: visitors enter through the demo buttons
  const hash = await bcrypt.hash(randomBytes(24).toString('hex'), 10);

  await db.transaction(async (tx) => {
    const ids = new Map<string, number>();
    for (const [name, email, role] of PEOPLE) {
      const user = await tx.query<{ id: number }>(
        `INSERT INTO users (name, email, password_hash, role, is_demo) VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (email) DO UPDATE SET name = $1 WHERE users.is_demo RETURNING id`,
        [name, email, hash, role],
      );
      if (user.rows[0]) ids.set(email, user.rows[0].id);
    }
    await tx.query('DELETE FROM tickets WHERE customer_id IN (SELECT id FROM users WHERE is_demo)');

    const found = await tx.query<{ id: number; title: string; body: string }>('SELECT id, title, body FROM articles');
    const articles = new Map(found.rows.map((a) => [a.title, a]));
    const customers = [ROHAN, SNEHA, IMRAN, PRIYA, ANANYA];
    const history: Sample[] = [];
    for (let i = 0; i < 48; i++) {
      const [subject, text, article] = HISTORY[i % HISTORY.length]!;
      const who = customers[i % customers.length]!;
      const hoursAgo = 84 + i * 12.5 + (i % 4) * 5;
      if (article) {
        history.push({ who, subject, text, hoursAgo, status: 'resolved', assistant: { article, state: 'solved' }, resolvedAfter: 0.05 + (i % 5) * 0.1, rating: i % 2 ? 5 : undefined });
        continue;
      }
      const agent = i % 5 < 3 ? KABIR : FARHAN;
      const replyAfter = 0.3 + (i % 7) * 0.35;
      history.push({
        who, subject, text, agent, status: 'resolved', hoursAgo,
        replies: [[agent, 'Hi,\n\nThank you for waiting. This is sorted now. Please write back if anything is still not right.\n\nRegards,\nSupport team', replyAfter]],
        resolvedAfter: replyAfter + (i % 6) * 2.4 + 0.5,
        rating: i % 3 === 0 ? undefined : [5, 4, 5, 3, 5, 4, 5][i % 7],
      });
    }
    // Oldest first, so ticket numbers rise with time
    for (const sample of [...history, ...SAMPLES].sort((a, b) => b.hoursAgo - a.hoursAgo)) await insertSample(tx, ids, articles, sample);

    await tx.query(
      `INSERT INTO app_meta (key, value) VALUES ('demo_v2_refreshed_at', $1) ON CONFLICT (key) DO UPDATE SET value = $1`,
      [String(Date.now())],
    );
  });
  console.log('Demo data is ready.');
}
