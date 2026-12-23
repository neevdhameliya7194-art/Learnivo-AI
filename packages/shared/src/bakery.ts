/**
 * Lamport's bakery algorithm for n processes, one atomic action per scheduled step:
 *   remainder → choosing[i] = true
 *   read      → t = max(number[0..n−1])
 *   take      → number[i] = t + 1
 *   release   → choosing[i] = false
 *   check j   → wait while choosing[j]; wait while number[j] ≠ 0 and (number[j], j) < (number[i], i)
 *               (one other process per step; after the last one the process enters)
 *   cs        → leave: number[i] = 0
 * Reading the maximum and writing the ticket are separate steps, so two processes can draw the same
 * ticket; the process number breaks the tie. Deterministic, no AI.
 */

export const BAKERY_LIMITS = { minN: 2, maxN: 5, maxSteps: 48 } as const;

export type BakeryPhase = 'remainder' | 'read' | 'take' | 'release' | 'check' | 'cs';

export interface BakeryInput {
  n: number;
  /** Process numbers 1..n in the order they run. */
  steps: number[];
}

export interface BakeryRow {
  step: number;
  who: number;
  note: string;
  number: number[];
  choosing: boolean[];
  phase: BakeryPhase[];
  inCs: number[];
}

export interface BakeryEntry {
  who: number;
  step: number;
  ticket: number;
}

export interface BakeryResult {
  input: BakeryInput;
  rows: BakeryRow[];
  entries: BakeryEntry[];
  /** Most processes ever in the critical section together (always ≤ 1). */
  maxTogether: number;
  /** Steps on which the process ran but could not move on. */
  waits: number;
  answer: string;
}

export function parseBakery(nText: string, stepsText: string): { values?: BakeryInput; error?: string } {
  const n = Number(nText.trim());
  if (!nText.trim() || !Number.isInteger(n) || n < BAKERY_LIMITS.minN || n > BAKERY_LIMITS.maxN) return { error: `Use ${BAKERY_LIMITS.minN} to ${BAKERY_LIMITS.maxN} processes.` };
  const parts = stepsText
    .split(/[\s,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type the order the processes run in, such as P1 P2 P1.' };
  if (parts.length > BAKERY_LIMITS.maxSteps) return { error: `Use at most ${BAKERY_LIMITS.maxSteps} steps.` };
  const steps: number[] = [];
  for (const p of parts) {
    const m = p.match(/^P?(\d+)$/);
    const v = m ? Number(m[1]) : NaN;
    if (!m || v < 1 || v > n) return { error: `"${p}" is not a process. Use P1 to P${n}.` };
    steps.push(v);
  }
  return { values: { n, steps } };
}

export function solveBakery(input: BakeryInput): BakeryResult {
  const { n, steps } = input;
  const number = Array<number>(n).fill(0);
  const choosing = Array<boolean>(n).fill(false);
  const phase = Array<BakeryPhase>(n).fill('remainder');
  const tmp = Array<number>(n).fill(0);
  const nextJ = Array<number>(n).fill(0);
  const rows: BakeryRow[] = [];
  const entries: BakeryEntry[] = [];
  let maxTogether = 0;
  let waits = 0;
  const others = (i: number) => Array.from({ length: n }, (_, j) => j).filter((j) => j !== i);
  steps.forEach((who, s) => {
    const i = who - 1;
    const P = `P${who}`;
    let note = '';
    switch (phase[i]) {
      case 'remainder':
        choosing[i] = true;
        phase[i] = 'read';
        note = `${P} sets choosing[${who}] = true.`;
        break;
      case 'read':
        tmp[i] = Math.max(...number);
        phase[i] = 'take';
        note = `${P} reads the largest ticket: ${tmp[i]}.`;
        break;
      case 'take':
        number[i] = tmp[i]! + 1;
        phase[i] = 'release';
        note = `${P} takes ticket ${number[i]}.`;
        break;
      case 'release':
        choosing[i] = false;
        phase[i] = 'check';
        nextJ[i] = 0;
        note = `${P} sets choosing[${who}] = false and starts checking the others.`;
        break;
      case 'check': {
        const list = others(i);
        const j = list[nextJ[i]!]!;
        const Q = `P${j + 1}`;
        if (choosing[j]) {
          waits++;
          note = `${P} waits: ${Q} is still choosing a ticket.`;
        } else if (number[j] !== 0 && (number[j]! < number[i]! || (number[j] === number[i] && j < i))) {
          waits++;
          note = `${P} waits: ${Q} goes first, (${number[j]}, ${j + 1}) < (${number[i]}, ${who}).`;
        } else {
          nextJ[i]!++;
          const why = number[j] === 0 ? `${Q} has no ticket` : `(${number[i]}, ${who}) < (${number[j]}, ${j + 1})`;
          if (nextJ[i]! >= list.length) {
            phase[i] = 'cs';
            entries.push({ who, step: s + 1, ticket: number[i]! });
            note = `${P} passes ${Q} (${why}) and enters the critical section.`;
          } else {
            note = `${P} passes ${Q}: ${why}.`;
          }
        }
        break;
      }
      case 'cs':
        number[i] = 0;
        phase[i] = 'remainder';
        note = `${P} leaves the critical section and sets number[${who}] = 0.`;
        break;
    }
    const inCs = phase.flatMap((p, k) => (p === 'cs' ? [k + 1] : []));
    maxTogether = Math.max(maxTogether, inCs.length);
    rows.push({ step: s + 1, who, note, number: [...number], choosing: [...choosing], phase: [...phase], inCs });
  });
  const last = rows[rows.length - 1]!;
  const entered = entries.length ? entries.map((e) => `P${e.who} at step ${e.step} (ticket ${e.ticket})`).join(', ') : 'nobody';
  const waiting = last.phase.flatMap((p, k) => (p === 'check' ? [`P${k + 1}`] : []));
  const now = last.inCs.length ? `P${last.inCs[0]} is in the critical section now` : 'the critical section is free now';
  const answer = `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} into the critical section: ${entered}. ${maxTogether <= 1 ? 'Never two at once' : 'Mutual exclusion broken'}; ${now}${waiting.length ? ` and ${waiting.join(', ')} ${waiting.length === 1 ? 'is' : 'are'} waiting` : ''}.`;
  return { input, rows, entries, maxTogether, waits, answer };
}
