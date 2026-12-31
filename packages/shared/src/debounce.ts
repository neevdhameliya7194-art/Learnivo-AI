/**
 * Debouncing a push button in logic: the contact is sampled at a steady rate and the output
 * changes only after N equal samples in a row that differ from it. Counts the presses seen
 * without and with the filter, the delay, and the glitches that are sure to be ignored.
 * Times are kept in whole microseconds, so nothing is rounded. Deterministic, no AI.
 */

export interface DebounceInput {
  /** Times in µs at which the contact changes, starting from open. */
  changes: number[];
  /** Time between samples in µs. */
  period: number;
  /** Equal samples needed. */
  need: number;
}

export interface DebounceSample {
  time: number;
  raw: 0 | 1;
  /** Samples in a row, up to this one, that differ from the output. */
  run: number;
  out: 0 | 1;
}

export interface DebounceResult {
  input: DebounceInput;
  samples: DebounceSample[];
  /** Times in µs at which the clean output changes, starting from 0. */
  clean: number[];
  /** Closings of the contact, presses in the samples alone, and presses in the clean output. */
  rawPresses: number;
  samplePresses: number;
  cleanPresses: number;
  /** From the first contact to the first clean press, in µs; null when none is seen. */
  delay: number | null;
  /** Any pulse shorter than this is ignored for sure, and any steady level at least `sure` long is seen, in µs. */
  ignored: number;
  sure: number;
  /** End of the picture in µs. */
  end: number;
  answer: string;
}

export interface DebounceFields {
  changes: string;
  period: string;
  need: string;
}

export const DEBOUNCE_EXAMPLES: { label: string; fields: DebounceFields }[] = [
  { label: 'One press', fields: { changes: '5, 5.6, 6.3, 7.8, 8.4, 40, 40.7, 41.2, 42.9, 43.3', period: '2', need: '4' } },
  { label: 'No filter', fields: { changes: '5, 5.6, 6.3, 7.8, 8.4, 40, 40.7, 41.2, 42.9, 43.3', period: '0.5', need: '1' } },
  { label: 'Too slow', fields: { changes: '5, 5.4, 6, 25, 25.5, 26, 45, 45.6, 46.1, 65, 65.4, 65.9', period: '5', need: '6' } },
  { label: 'Spark, no press', fields: { changes: '10, 10.4, 30, 30.3', period: '1', need: '5' } },
];

/** µs as ms text. */
export function fmtDebounce(us: number): string {
  return String(Number((us / 1000).toFixed(3)));
}

export function parseDebounce(t: DebounceFields): { values?: DebounceInput; error?: string } {
  const us = (s: string) => (/^(\d+(\.\d{0,3})?|\.\d{1,3})$/.test(s) ? Math.round(Number(s) * 1000) : NaN);
  const bits = t.changes.split(/[\s,;]+/).filter(Boolean);
  if (!bits.length) return { error: 'Type the times in ms at which the contact changes, such as 5, 5.6, 6.3.' };
  if (bits.length > 40) return { error: 'Use at most 40 changes.' };
  const changes = bits.map(us);
  const odd = changes.findIndex((v) => !(v > 0 && v <= 200000));
  if (odd >= 0) return { error: `"${bits[odd]}" is not a time above 0 and up to 200 ms.` };
  for (let i = 1; i < changes.length; i++) if (changes[i]! <= changes[i - 1]!) return { error: `The times must go up: ${bits[i]} comes after ${bits[i - 1]}.` };
  const period = us(t.period.trim());
  if (!(period >= 100 && period <= 20000)) return { error: 'The time between samples is from 0.1 to 20 ms.' };
  const need = Number(t.need.trim() || 'x');
  if (!(Number.isInteger(need) && need >= 1 && need <= 16)) return { error: 'Use 1 to 16 equal samples (a whole number).' };
  return { values: { changes, period, need } };
}

export function solveDebounce(input: DebounceInput): DebounceResult {
  const { changes, period, need } = input;
  const f = fmtDebounce;
  const samples: DebounceSample[] = [];
  const clean: number[] = [];
  let out: 0 | 1 = 0;
  let run = 0;
  let passed = 0;
  let samplePresses = 0;
  // Long enough after the last change for the output to settle.
  const count = Math.ceil(changes.at(-1)! / period) + need + 1;
  for (let i = 0; i <= count; i++) {
    const time = i * period;
    while (passed < changes.length && changes[passed]! <= time) passed++;
    const raw = (passed % 2) as 0 | 1;
    if (raw === 1 && (samples.at(-1)?.raw ?? 0) === 0) samplePresses++;
    run = raw === out ? 0 : run + 1;
    if (run === need) {
      out = raw;
      run = 0;
      clean.push(time);
    }
    samples.push({ time, raw, run, out });
  }
  const rawPresses = Math.ceil(changes.length / 2);
  const cleanPresses = Math.ceil(clean.length / 2);
  const presses = (n: number) => `${n} ${n === 1 ? 'press' : 'presses'}`;
  return {
    input,
    samples,
    clean,
    rawPresses,
    samplePresses,
    cleanPresses,
    delay: clean.length ? clean[0]! - changes[0]! : null,
    ignored: (need - 1) * period,
    sure: need * period,
    end: count * period,
    answer: `The contact closes ${rawPresses === 1 ? 'once' : `${rawPresses} times`}. The clean output shows ${cleanPresses ? presses(cleanPresses) : 'no press'}${clean.length ? `, ${f(clean[0]! - changes[0]!)} ms after the first contact` : ''}.`,
  };
}
