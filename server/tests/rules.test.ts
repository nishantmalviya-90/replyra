import { describe, expect, it } from 'vitest';
import { triageWithRules } from '../src/services/rules.ts';

describe('triageWithRules', () => {
  it.each([
    ['Charged twice', 'I was charged twice, please refund one payment.', 'billing', 'urgent'],
    ['App crashes', 'The app crashes on the home screen.', 'technical', 'high'],
    ['OTP nahi aaya', 'Login nahi ho raha, jaldi check karo.', 'account', 'high'],
    ['Parcel damaged', 'My order arrived damaged.', 'orders', 'high'],
    ['Hello', 'Just wondering if you have a store in Pune.', 'general', 'low'],
  ])('sorts "%s"', (subject, text, category, priority) => {
    expect(triageWithRules(subject, text)).toMatchObject({ category, priority, source: 'rules' });
  });

  it('matches whole words only', () => {
    // "happy" contains "app", which must not count as a technical problem
    expect(triageWithRules('Hello', 'I am happy with everything here.').category).toBe('general');
  });
});
