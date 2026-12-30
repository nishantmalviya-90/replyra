import type { Category, Priority, Triage } from '../types.ts';

/**
 * Triage without any AI service. It scores keywords, so it is instant, free and predictable.
 * The app falls back to it when Gemini has no key, is slow, or has used up its free quota.
 */
const CATEGORY_WORDS: Record<Exclude<Category, 'general'>, string[]> = {
  billing: ['refund', 'charged', 'charge', 'payment', 'invoice', 'gst', 'billing', 'bill', 'paid', 'upi', 'money', 'paisa', 'paise', 'subscription', 'price', 'coupon', 'debited'],
  technical: ['error', 'crash', 'crashes', 'crashing', 'bug', 'not working', 'not loading', 'blank', 'slow', 'freeze', 'freezes', 'broken page', 'website', 'app', 'nahi chal', 'loading', '500'],
  account: ['password', 'login', 'log in', 'sign in', 'locked', 'otp', 'account', 'email address', 'phone number', 'profile', 'verify', 'verification', 'hacked'],
  orders: ['order', 'delivery', 'delivered', 'shipping', 'shipped', 'package', 'parcel', 'courier', 'tracking', 'wrong item', 'damaged', 'return', 'exchange', 'size'],
};

const URGENT_WORDS = ['urgent', 'immediately', 'hacked', 'fraud', 'unauthorised', 'unauthorized', 'charged twice', 'double charged', 'debited twice', 'emergency', 'security', 'all users', 'site is down', 'turant'];
const HIGH_WORDS = ['asap', 'cannot', "can't", 'crash', 'crashes', 'crashing', 'locked', 'damaged', 'wrong item', 'still waiting', 'late', 'angry', 'third time', 'failed', 'jaldi', 'nahi aaya', 'today'];
const LOW_WORDS = ['how do i', 'question', 'suggestion', 'feature request', 'would be nice', 'just wondering', 'feedback', 'curious', 'dark mode'];

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Counts how many of the words or phrases appear in lowercase text, as whole words. */
export const hits = (text: string, words: string[]) =>
  words.filter((word) => new RegExp(`(^|[^a-z0-9])${escape(word)}($|[^a-z0-9])`).test(text)).length;

export function triageWithRules(subject: string, description: string): Triage {
  const title = subject.toLowerCase();
  const text = `${title} ${description.toLowerCase()}`;

  let category: Category = 'general';
  let best = 0;
  for (const [name, words] of Object.entries(CATEGORY_WORDS)) {
    // Words in the subject count twice, because people put the main problem there
    const score = hits(text, words) + hits(title, words);
    if (score > best) {
      best = score;
      category = name as Category;
    }
  }

  let priority: Priority = 'normal';
  if (hits(text, URGENT_WORDS)) priority = 'urgent';
  else if (hits(text, HIGH_WORDS)) priority = 'high';
  else if (hits(text, LOW_WORDS)) priority = 'low';

  const firstSentence = description.trim().split(/(?<=[.!?])\s|\n/)[0] ?? '';
  const summary = firstSentence.length > 140 ? `${firstSentence.slice(0, 137).trimEnd()}...` : firstSentence;
  return { category, priority, summary, source: 'rules' };
}

const NEXT_STEP: Record<Category, string> = {
  billing: 'I am checking the payment on our side now. If there is an extra charge, we will send it back to the same payment method. Could you share the transaction ID or the last four digits of the card, so I can match it quickly?',
  technical: 'I would like to reproduce this on our side. Could you tell me which device and browser you are using, and what you see on screen just before it happens? A screenshot helps a lot.',
  account: 'I can help you get back in. For your safety, please never share your password or OTP with anyone, including us. Could you confirm when you last logged in successfully?',
  orders: 'I am looking into this order now. Could you confirm the order number, and share a photo if an item arrived damaged or incorrect?',
  general: 'I have read through your message and I am looking into it. Is there anything else that would help me understand what you need?',
};

export function draftWithRules(customerName: string, agentName: string, category: Category): string {
  const first = customerName.split(' ')[0];
  return `Hi ${first},\n\nThank you for writing in, and I am sorry for the trouble.\n\n${NEXT_STEP[category]}\n\nRegards,\n${agentName}`;
}
