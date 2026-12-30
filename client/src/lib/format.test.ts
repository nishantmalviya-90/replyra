import { describe, expect, it } from 'vitest';
import { deadline, duration, timeAgo } from './format.ts';

const NOW = Date.parse('2026-01-10T12:00:00Z');

describe('format', () => {
  it('writes durations in plain units', () => {
    expect(duration(45)).toBe('45 min');
    expect(duration(59.7)).toBe('1 h');
    expect(duration(200)).toBe('3 h 20 min');
    expect(duration(1500)).toBe('1 day 1 h');
  });
  it('says whether a deadline has passed', () => {
    expect(deadline('2026-01-10T14:00:00Z', NOW)).toEqual({ text: 'Due in 2 h', late: false });
    expect(deadline('2026-01-10T11:30:00Z', NOW)).toEqual({ text: '30 min late', late: true });
  });
  it('describes past times', () => {
    expect(timeAgo('2026-01-10T11:59:40Z', NOW)).toBe('just now');
    expect(timeAgo('2026-01-10T09:20:00Z', NOW)).toBe('2 h ago');
    expect(timeAgo('2026-01-08T12:00:00Z', NOW)).toBe('2 d ago');
  });
});
