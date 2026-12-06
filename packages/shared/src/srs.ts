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
import { addDays, addMinutes, localDateKey } from './dates';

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
