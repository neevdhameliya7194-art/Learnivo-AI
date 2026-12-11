/**
 * Shift-register counters: ring counter, Johnson (twisted-ring) counter and a Fibonacci
 * linear-feedback shift register (LFSR). Bits are Q1…Qn; on each clock every bit moves one place
 * right (Qi ← Q(i−1)) and Q1 takes the feedback: Qn (ring), NOT Qn (Johnson) or the XOR of the
 * tapped bits (LFSR). The output is Qn. Runs until a state repeats and reports the cycle.
 * Deterministic, no AI.
 */

export type ShiftKind = 'ring' | 'johnson' | 'lfsr';

export interface ShiftInput {
  kind: ShiftKind;
  /** Seed as a bit string Q1…Qn. */
  seed: string;
  /** Tapped bit positions (1-based), for the LFSR only. */
  taps: number[];
}

export interface ShiftRow {
  clock: number;
  state: string;
  feedback: 0 | 1;
  out: 0 | 1;
}

export interface ShiftResult {
  input: ShiftInput;
  n: number;
  /** States from the seed until just before the first repeat. */
  rows: ShiftRow[];
  /** Clock at which the cycle starts (0 when the seed is on the cycle). */
  lead: number;
  period: number;
  /** Most states such a counter can use: n (ring), 2n (Johnson), 2^n − 1 (LFSR). */
  best: number;
  /** Output bits (Qn) over one period. */
  outputs: string;
  ones: number;
  lines: string[];
  answer: string;
}

export const SHIFT_NAMES: Record<ShiftKind, string> = { ring: 'Ring counter', johnson: 'Johnson counter', lfsr: 'LFSR' };

function step(kind: ShiftKind, state: string, taps: number[]): { next: string; feedback: 0 | 1 } {
  const n = state.length;
  const last = state[n - 1] === '1' ? 1 : 0;
  let fb: number;
  if (kind === 'ring') fb = last;
  else if (kind === 'johnson') fb = 1 - last;
  else fb = taps.reduce((x, t) => x ^ (state[t - 1] === '1' ? 1 : 0), 0);
  return { next: `${fb}${state.slice(0, n - 1)}`, feedback: fb as 0 | 1 };
}

export function parseShift(kind: ShiftKind, seed: string, taps: string): { values?: ShiftInput; error?: string } {
  const s = seed.replace(/\s+/g, '');
  if (!s) return { error: 'Type the starting state as bits Q1 to Qn, such as 1000.' };
  if (!/^[01]+$/.test(s)) return { error: 'The starting state may use only 0 and 1.' };
  if (s.length < 2 || s.length > 12) return { error: 'Use a register of 2 to 12 bits.' };
  if (kind !== 'lfsr') return { values: { kind, seed: s, taps: [] } };
  const items = taps
    .split(/[,;\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (items.length === 0) return { error: 'List the tapped bits for the feedback XOR, such as 3, 4.' };
  const out: number[] = [];
  for (const item of items) {
    const v = Number(item);
    if (!Number.isInteger(v) || v < 1 || v > s.length) return { error: `Taps are bit numbers from 1 to ${s.length} ("${item}" is not).` };
    if (out.includes(v)) return { error: `Tap ${v} is listed twice.` };
    out.push(v);
  }
  if (!out.includes(s.length)) return { error: `Tap ${s.length}, the output bit, must be in the list (otherwise the last bit is just a delay).` };
  out.sort((a, b) => a - b);
  return { values: { kind, seed: s, taps: out } };
}

export function solveShift(input: ShiftInput): ShiftResult {
  const { kind, seed, taps } = input;
  const n = seed.length;
  const seen = new Map<string, number>();
  const rows: ShiftRow[] = [];
  let state = seed;
  while (!seen.has(state)) {
    seen.set(state, rows.length);
    const { next, feedback } = step(kind, state, taps);
    rows.push({ clock: rows.length, state, feedback, out: state[n - 1] === '1' ? 1 : 0 });
    state = next;
  }
  const lead = seen.get(state)!;
  const period = rows.length - lead;
  const best = kind === 'ring' ? n : kind === 'johnson' ? 2 * n : 2 ** n - 1;
  const outputs = rows
    .slice(lead)
    .map((r) => String(r.out))
    .join('');
  const ones = [...outputs].filter((b) => b === '1').length;
  const poly = [`x^${n}`, ...[...taps].filter((t) => t !== n).sort((a, b) => b - a).map((t) => (t === 1 ? 'x' : `x^${t}`)), '1'].join(' + ');
  const fbText =
    kind === 'ring' ? 'Q1 ← Qn: the bits go round in a circle' : kind === 'johnson' ? 'Q1 ← NOT Qn: the complement is fed back (a twisted ring)' : `Q1 ← ${taps.map((t) => `Q${t}`).join(' ⊕ ')}`;
  const lines = [`${SHIFT_NAMES[kind]} of ${n} bits. Each clock: Qi ← Q(i−1) and ${fbText}`];
  if (kind === 'lfsr') lines.push(`Feedback polynomial ${poly} (a tap at bit t gives the term x^t)`);
  lines.push(
    lead === 0
      ? `The seed ${seed} comes back after ${period} clock${period === 1 ? '' : 's'}: period ${period}`
      : `The seed ${seed} is not on a cycle: after ${lead} clock${lead === 1 ? '' : 's'} the register enters a cycle of ${period} state${period === 1 ? '' : 's'}`,
  );
  if (kind === 'lfsr') {
    if (/^0+$/.test(seed)) lines.push('An all-zero seed locks up: XOR of zeros is 0 for ever. Start from any non-zero state');
    else lines.push(period === best ? `Period 2^${n} − 1 = ${best}: a maximal-length sequence (every non-zero state appears once), so the polynomial is primitive` : `Period ${period} is less than 2^${n} − 1 = ${best}, so this is not a maximal-length sequence`);
    if (period === best) lines.push(`Output over one period has ${ones} ones and ${period - ones} zeros (2^${n - 1} and 2^${n - 1} − 1)`);
  } else if (kind === 'ring') {
    lines.push(`A ring counter with a single 1 uses n = ${n} states and needs no decoding: each flip-flop is one output`);
    if ([...seed].filter((b) => b === '1').length !== 1) lines.push(`This seed does not hold exactly one 1, so it is not the normal ring sequence`);
  } else {
    lines.push(`A Johnson counter from 0…0 uses 2n = ${2 * n} states; each state is decoded by one 2-input AND gate`);
    if (!/^(1*0*|0*1*)$/.test(seed)) lines.push(`This seed is not one of the ${2 * n} normal states (1s then 0s, or 0s then 1s), so the counter runs in an unused cycle; real designs add logic to correct it`);
  }
  const answer =
    kind === 'lfsr' && /^0+$/.test(seed)
      ? 'All-zero seed: the LFSR locks up at 0…0.'
      : `${SHIFT_NAMES[kind]}: period ${period}${lead ? ` after ${lead} clock${lead === 1 ? '' : 's'} to enter the cycle` : ''}, ${period === best ? 'the most possible' : `out of a best of ${best}`}; output ${outputs.length > 16 ? `${outputs.slice(0, 16)}…` : `${outputs}.`}`;
  return { input, n, rows, lead, period, best, outputs, ones, lines, answer };
}
