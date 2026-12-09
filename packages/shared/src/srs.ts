/**
 * Spaced repetition: a documented SM-2 variant with four ratings.
 *
 * - again: card lapses. reps reset, ease -0.20 (min 1.3), due again in 10 minutes.
 * - hard:  ease -0.15 (min 1.3), interval grows by x1.2 (first review: 1 day).
 * - good:  1 day, then 3 days, then interval x ease.
 * - easy:  ease +0.15, 3 days, then 4 days, then interval x ease x 1.3.
 *
 * Guarantees (tested): hard <= good <= easy for the same state, intervals never
 * shrink on a successful (good/easy) review, interval capped at MAX_INTERVAL_DAYS.
 */
import { addDays, addDaysToKey, addMinutes, localDateKey } from './dates';

export type Rating = 'again' | 'hard' | 'good' | 'easy';
export const RATINGS: Rating[] = ['again', 'hard', 'good', 'easy'];

export interface SrsState {
  ease: number;
  intervalDays: number;
  reps: number;
  lapses: number;
  /** UTC ISO timestamp when the card is next due. */
  due: string;
  lastReviewed?: string;
}

export const MIN_EASE = 1.3;
export const START_EASE = 2.5;
export const MAX_INTERVAL_DAYS = 365;
export const RELEARN_MINUTES = 10;

export function newSrsState(now: Date): SrsState {
  return { ease: START_EASE, intervalDays: 0, reps: 0, lapses: 0, due: now.toISOString() };
}

function clampInterval(days: number): number {
  return Math.min(MAX_INTERVAL_DAYS, Math.max(1, Math.round(days)));
}

export function nextIntervalDays(state: SrsState, rating: Exclude<Rating, 'again'>): number {
  const prev = Math.max(state.intervalDays, 1);
  switch (rating) {
    case 'hard':
      return state.reps === 0 ? 1 : clampInterval(Math.max(prev * 1.2, prev));
    case 'good':
      if (state.reps === 0) return 1;
      if (state.reps === 1) return clampInterval(Math.max(3, prev + 1));
      return clampInterval(Math.max(prev * state.ease, prev + 1));
    case 'easy':
      if (state.reps === 0) return 3;
      if (state.reps === 1) return clampInterval(Math.max(4, prev + 2));
      return clampInterval(Math.max(prev * (state.ease + 0.15) * 1.3, prev + 2));
  }
}

export function reviewCard(state: SrsState, rating: Rating, now: Date): SrsState {
  const lastReviewed = now.toISOString();
  if (rating === 'again') {
    return {
      ease: Math.max(MIN_EASE, round2(state.ease - 0.2)),
      intervalDays: 0,
      reps: 0,
      lapses: state.lapses + 1,
      due: addMinutes(now, RELEARN_MINUTES).toISOString(),
      lastReviewed,
    };
  }
  const intervalDays = nextIntervalDays(state, rating);
  let ease = state.ease;
  if (rating === 'hard') ease = Math.max(MIN_EASE, round2(ease - 0.15));
  if (rating === 'easy') ease = round2(ease + 0.15);
  return {
    ease,
    intervalDays,
    reps: state.reps + 1,
    lapses: state.lapses,
    due: addDays(now, intervalDays).toISOString(),
    lastReviewed,
  };
}

/** A card counts as due "today" if its due instant falls on or before today's local date. */
export function isDueOn(state: SrsState, now: Date, timeZone?: string): boolean {
  const due = new Date(state.due);
  if (due.getTime() <= now.getTime()) return true;
  return localDateKey(due, timeZone) <= localDateKey(now, timeZone);
}

/** Human preview of the next interval for each rating, for button labels. */
export function previewIntervals(state: SrsState): Record<Rating, string> {
  const fmt = (d: number) => (d >= 30 ? `${Math.round(d / 30)}mo` : `${d}d`);
  return {
    again: `${RELEARN_MINUTES}m`,
    hard: fmt(nextIntervalDays(state, 'hard')),
    good: fmt(nextIntervalDays(state, 'good')),
    easy: fmt(nextIntervalDays(state, 'easy')),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Leech cards (ADR-161): forgotten this many times. Reviewing them again rarely helps; rewriting
 * or splitting the card does. 5 is lower than Anki's default of 8 so students hear it sooner.
 */
export const LEECH_LAPSES = 5;

export function isLeech(state: Pick<SrsState, 'lapses'>): boolean {
  return state.lapses >= LEECH_LAPSES;
}

/** One concrete suggestion for a card that keeps slipping, chosen from the card's shape. */
export function leechAdvice(front: string, back: string): string {
  const answer = back.trim();
  const items = answer.split(/\n|;|,(?=\s)|\s\d+[.)]\s/).filter((s) => s.trim()).length;
  if (items >= 4 || /\b(list|name all|enumerate|types of|advantages|disadvantages)\b/i.test(front)) {
    return 'The answer is a list. Make one card per item, or a fill-in-the-blank card for each.';
  }
  if (answer.length > 160) return 'The answer is long. Split it into two or three cards that each test one idea.';
  if (front.trim().length < 12) return 'The question is very short. Add context, such as the subject or an example, so it has one clear answer.';
  return 'Rewrite it in your own words, add an example or a memory hook, or reverse it to test it from the other side.';
}

/**
 * Review forecast (ADR-162): how many cards fall due on each of the next `days` days, by the same
 * rule as isDueOn. Anything already due (including overdue) counts for today.
 */
export function reviewForecast(states: readonly Pick<SrsState, 'due'>[], now: Date, days = 7, timeZone?: string): { day: string; count: number }[] {
  const today = localDateKey(now, timeZone);
  // Step calendar days, not 24-hour blocks, so a daylight-saving change never skips a day.
  const keys = Array.from({ length: Math.max(1, days) }, (_, i) => addDaysToKey(today, i));
  const counts = new Map(keys.map((k) => [k, 0]));
  for (const s of states) {
    const due = new Date(s.due);
    if (Number.isNaN(due.getTime())) continue;
    const key = due.getTime() <= now.getTime() ? today : localDateKey(due, timeZone);
    const day = key < today ? today : key;
    if (counts.has(day)) counts.set(day, counts.get(day)! + 1);
  }
  return keys.map((day) => ({ day, count: counts.get(day)! }));
}

/**
 * Recall rate (ADR-164): the share of reviews in the last `days` days that were not "Again".
 * Null until there are at least `minReviews`, so a handful of reviews never shows as a score.
 */
export function recallRate(reviews: readonly { rating: Rating; at: string }[], now: Date, days = 30, minReviews = 10): { percent: number; reviews: number } | null {
  const since = now.getTime() - days * 86_400_000;
  const recent = reviews.filter((r) => {
    const t = new Date(r.at).getTime();
    return t >= since && t <= now.getTime();
  });
  if (recent.length < minReviews) return null;
  const remembered = recent.filter((r) => r.rating !== 'again').length;
  return { percent: Math.round((remembered / recent.length) * 100), reviews: recent.length };
}

/**
 * Hardest cards first (ADR-172): cards reviewed at least once, ordered by ease (lowest first), then
 * by times forgotten, then by the shortest interval. For a short practice before an exam.
 */
export function hardestFirst<T extends { srs: Pick<SrsState, 'ease' | 'lapses' | 'reps' | 'intervalDays'> }>(cards: readonly T[], max = 20): T[] {
  return cards
    .filter((c) => c.srs.reps > 0 || c.srs.lapses > 0)
    .slice()
    .sort((a, b) => a.srs.ease - b.srs.ease || b.srs.lapses - a.srs.lapses || a.srs.intervalDays - b.srs.intervalDays)
    .slice(0, max);
}
