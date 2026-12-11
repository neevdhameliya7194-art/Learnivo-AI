/**
 * Average memory access time of a memory hierarchy: one to four cache levels in front of main memory.
 * Each cache level has an access time and a local hit ratio (the fraction of the accesses reaching it
 * that hit there); main memory always hits.
 *   Hierarchical (look-through): a level is searched only after a miss above, so an access served by
 *     level i costs t1 + t2 + … + ti, and AMAT = t1 + m1(t2 + m2(… + mn·Tm)).
 *   Simultaneous (look-aside): every level is searched at once, so an access served by level i costs ti.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const AMAT_LIMITS = { maxLevels: 4, maxTime: 1e6 } as const;

export type AmatMode = 'hierarchical' | 'simultaneous';

export interface AmatLevel {
  time: number;
  hit: number;
}

export interface AmatInput {
  levels: AmatLevel[];
  memory: number;
  mode: AmatMode;
}

export interface AmatRow {
  name: string;
  time: number;
  /** Local hit ratio (1 for main memory). */
  hit: number;
  /** Fraction of all accesses that reach this level. */
  reach: number;
  /** Fraction of all accesses served (hit) here. */
  served: number;
  /** Time of an access served here. */
  cost: number;
  /** served × cost: this level's share of the average. */
  share: number;
}

export interface AmatResult {
  input: AmatInput;
  rows: AmatRow[];
  amat: number;
  /** The working as one line: nested for hierarchical, a weighted sum for simultaneous. */
  formula: string;
  speedup: number;
  globalMiss: number;
  answer: string;
}

const num = (s: string) => {
  const t = s.trim();
  if (/%$/.test(t)) return Number(t.slice(0, -1)) / 100;
  return Number(t);
};

export function parseAmat(levelsText: string, memoryText: string, mode: AmatMode): { values?: AmatInput; error?: string } {
  const parts = levelsText
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type each cache level as its access time and hit ratio, such as 2 0.9, 10 0.8.' };
  if (parts.length > AMAT_LIMITS.maxLevels) return { error: `Use at most ${AMAT_LIMITS.maxLevels} cache levels.` };
  const levels: AmatLevel[] = [];
  for (const [i, p] of parts.entries()) {
    const bits = p.replace(/^l\d\s*[:=]?\s*/i, '').split(/\s+/);
    if (bits.length !== 2) return { error: `Level L${i + 1}: give two numbers, the access time and the hit ratio, such as 2 0.9.` };
    const time = num(bits[0]!);
    const hit = num(bits[1]!);
    if (!Number.isFinite(time) || time <= 0 || time > AMAT_LIMITS.maxTime) return { error: `Level L${i + 1}: the access time must be a positive number of nanoseconds.` };
    if (!Number.isFinite(hit) || hit < 0 || hit > 1) return { error: `Level L${i + 1}: the hit ratio must be between 0 and 1 (or 0% to 100%).` };
    levels.push({ time, hit });
  }
  const memory = num(memoryText);
  if (!Number.isFinite(memory) || memory <= 0 || memory > AMAT_LIMITS.maxTime) return { error: 'The main memory access time must be a positive number of nanoseconds.' };
  return { values: { levels, memory, mode } };
}

export function solveAmat(input: AmatInput): AmatResult {
  const { levels, memory, mode } = input;
  const all = [...levels.map((l, i) => ({ name: `L${i + 1}`, ...l })), { name: 'Main memory', time: memory, hit: 1 }];
  const rows: AmatRow[] = [];
  let reach = 1;
  let cumulative = 0;
  for (const l of all) {
    cumulative += l.time;
    const served = reach * l.hit;
    const cost = mode === 'hierarchical' ? cumulative : l.time;
    rows.push({ name: l.name, time: l.time, hit: l.hit, reach, served, cost, share: served * cost });
    reach *= 1 - l.hit;
  }
  const amat = rows.reduce((s, r) => s + r.share, 0);
  // Hierarchical: the nested form t1 + m1 × (t2 + m2 × Tm). Simultaneous: the sum of served × time.
  let formula = sig4(memory);
  if (mode === 'hierarchical') {
    for (let i = levels.length - 1; i >= 0; i--) {
      const inner = i === levels.length - 1 ? formula : `(${formula})`;
      formula = `${sig4(levels[i]!.time)} + ${sig4(1 - levels[i]!.hit)} × ${inner}`;
    }
  } else formula = rows.map((r) => `${sig4(r.served)} × ${sig4(r.cost)}`).join(' + ');
  const globalMiss = rows.at(-1)!.reach;
  const speedup = memory / amat;
  const answer = `Average access time ${sig4(amat)} ns with ${mode} access: ${sig4(speedup)} times faster than main memory alone. ${sig4(globalMiss * 100)}% of accesses go all the way to main memory.`;
  return { input, rows, amat, formula, speedup, globalMiss, answer };
}
