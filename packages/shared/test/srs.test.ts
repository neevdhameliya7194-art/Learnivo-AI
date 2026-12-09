import { describe, expect, it } from 'vitest';
import { hardestFirst, isLeech, leechAdvice, LEECH_LAPSES, recallRate, reviewForecast } from '../src/srs';

describe('leech cards', () => {
  it('flags cards forgotten five or more times', () => {
    expect(isLeech({ lapses: 4 })).toBe(false);
    expect(isLeech({ lapses: LEECH_LAPSES })).toBe(true);
  });

  it('suggests a fix that matches the card', () => {
    expect(leechAdvice('List the ACID properties', 'Atomicity, Consistency, Isolation, Durability')).toMatch(/one card per item/);
    expect(leechAdvice('Explain paging', 'x '.repeat(100))).toMatch(/long/);
    expect(leechAdvice('BCNF?', 'Every determinant is a candidate key')).toMatch(/very short/);
    expect(leechAdvice('What does a TLB cache?', 'Recent page-table entries')).toMatch(/own words/);
  });
});

describe('reviewForecast', () => {
  const now = new Date('2026-12-10T10:00:00+05:30');
  const IST = 'Asia/Kolkata';
  it('counts overdue and today together, then each later day, ignoring beyond the window', () => {
    const states = [
      { due: '2026-12-01T00:00:00Z' }, // overdue
      { due: '2026-12-10T08:00:00+05:30' }, // earlier today
      { due: '2026-12-10T22:00:00+05:30' }, // later today
      { due: '2026-12-11T09:00:00+05:30' },
      { due: '2026-12-16T09:00:00+05:30' },
      { due: '2026-12-17T09:00:00+05:30' }, // day 8: outside
      { due: 'not a date' },
    ];
    const f = reviewForecast(states, now, 7, IST);
    expect(f.map((d) => d.day)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']);
    expect(f.map((d) => d.count)).toEqual([3, 1, 0, 0, 0, 0, 1]);
  });

  it('uses the student’s time zone for the day boundary', () => {
    // 20:00 UTC on 10 Dec is 01:30 on 11 Dec in India.
    expect(reviewForecast([{ due: '2026-12-10T20:00:00Z' }], now, 2, IST).map((d) => d.count)).toEqual([0, 1]);
  });
});

describe('recallRate', () => {
  const now = new Date('2026-12-10T10:00:00Z');
  const r = (rating: 'again' | 'hard' | 'good' | 'easy', daysAgo: number) => ({ rating, at: new Date(now.getTime() - daysAgo * 86_400_000).toISOString() });
  it('is the share of recent reviews not rated Again', () => {
    const reviews = [...Array.from({ length: 8 }, () => r('good', 1)), r('hard', 2), r('again', 3), r('again', 40)];
    expect(recallRate(reviews, now)).toEqual({ percent: 90, reviews: 10 });
  });
  it('says nothing until there are enough reviews, and ignores future-dated ones', () => {
    expect(recallRate([r('good', 1), r('again', 1)], now)).toBeNull();
    expect(recallRate([...Array.from({ length: 9 }, () => r('good', 1)), r('good', -2)], now)).toBeNull();
  });
});

describe('hardestFirst', () => {
  const card = (id: string, ease: number, lapses: number, reps: number, intervalDays = 1) => ({ id, srs: { ease, lapses, reps, intervalDays } });
  it('orders by ease, then lapses, then interval, skipping cards never reviewed', () => {
    const cards = [card('new', 2.5, 0, 0), card('easy', 2.8, 0, 3, 20), card('a', 1.3, 2, 0), card('b', 1.3, 5, 1), card('c', 2.0, 1, 2, 3), card('d', 2.0, 1, 2, 1)];
    expect(hardestFirst(cards).map((c) => c.id)).toEqual(['b', 'a', 'd', 'c', 'easy']);
    expect(hardestFirst(cards, 2).map((c) => c.id)).toEqual(['b', 'a']);
  });
});

describe('reviewForecast across a daylight-saving change', () => {
  it('lists every calendar day', () => {
    const now = new Date('2026-03-08T04:30:00Z'); // 23:30 on 7 March in New York, the night clocks go forward
    expect(reviewForecast([], now, 3, 'America/New_York').map((d) => d.day)).toEqual(['2026-03-07', '2026-03-08', '2026-03-09']);
  });
});
