/**
 * Option shuffling for quiz retakes (ADR-157). Answers are still recorded as the original option
 * index, so scoring, history and the mistake book are unaffected; only the display order changes.
 */
import { seededRandom } from './localgen';

/** Options that point at other options by position ("All of the above", "Both A and B"). */
const POSITIONAL = /\b(all|none|both|neither|any) of (the )?(above|these|them)\b|\b(only|both|options?) \(?[a-d]\)?\b|\b[a-d] and [a-d]\b|\b[a-d] (or|&) [a-d]\b/i;

export function isPositional(options: readonly string[]): boolean {
  return options.some((o) => POSITIONAL.test(o));
}

/**
 * Display order for one question: a permutation of option indices. Questions with positional
 * options keep their order. The same seed always gives the same order.
 */
export function optionOrder(options: readonly string[], seed: number): number[] {
  const order = options.map((_, i) => i);
  if (options.length < 2 || isPositional(options)) return order;
  const rand = seededRandom(seed);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}
