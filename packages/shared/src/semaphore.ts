/**
 * The bounded-buffer (producer–consumer) problem with counting semaphores:
 *   producer: wait(empty); wait(mutex); put item; signal(mutex); signal(full)
 *   consumer: wait(full);  wait(mutex); take item; signal(mutex); signal(empty)
 * Each script line is one process starting one operation. The critical section is short, so each
 * operation either finishes at once or blocks on empty/full; a blocked process is woken (FIFO)
 * by the matching signal and then finishes. Deterministic, no AI.
 */

export const SEMAPHORE_LIMITS = { maxSize: 8, maxSteps: 40 } as const;

export interface SemInput {
  size: number;
  /** Each step: a producer (P…) or consumer (C…) name. */
  steps: string[];
}

export interface SemRow {
  step: number;
  who: string;
  empty: number;
  full: number;
  buffer: string[];
  waitingEmpty: string[];
  waitingFull: string[];
  note: string;
}

export interface SemResult {
  input: SemInput;
  rows: SemRow[];
  produced: number;
  consumed: number;
  blocked: string[];
  answer: string;
}

export function parseSemaphore(sizeText: string, stepsText: string): { values?: SemInput; error?: string } {
  const size = Number(sizeText.trim());
  if (!Number.isInteger(size) || size < 1 || size > SEMAPHORE_LIMITS.maxSize) return { error: `The buffer holds 1 to ${SEMAPHORE_LIMITS.maxSize} items (a whole number).` };
  const steps = stepsText
    .split(/[\s,]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (!steps.length) return { error: 'Type the order the processes run in, such as P1 P1 C1 P2.' };
  if (steps.length > SEMAPHORE_LIMITS.maxSteps) return { error: `Use at most ${SEMAPHORE_LIMITS.maxSteps} steps.` };
  for (const s of steps) if (!/^[PC]\d{1,2}$/.test(s)) return { error: `"${s}" is not a process. Name producers P1, P2… and consumers C1, C2…` };
  return { values: { size, steps } };
}

export function solveSemaphore(input: SemInput): SemResult {
  const { size, steps } = input;
  let empty = size;
  let full = 0;
  let next = 1;
  let produced = 0;
  let consumed = 0;
  const buffer: string[] = [];
  const waitE: string[] = [];
  const waitF: string[] = [];
  const rows: SemRow[] = [];
  const put = () => {
    const item = `i${next++}`;
    buffer.push(item);
    produced++;
    return item;
  };
  const take = () => {
    consumed++;
    return buffer.shift()!;
  };
  for (const [i, who] of steps.entries()) {
    let note: string;
    if (waitE.includes(who) || waitF.includes(who)) {
      note = `${who} is still blocked, so it cannot start another operation. Nothing changes.`;
    } else if (who[0] === 'P') {
      if (empty > 0) {
        empty--;
        const item = put();
        // signal(full): wake a waiting consumer, who takes an item at once.
        if (waitF.length) {
          const c = waitF.shift()!;
          const got = take();
          empty++;
          note = `${who}: wait(empty) passes, puts ${item}, then signal(full) wakes ${c}, which takes ${got} and signals empty.`;
        } else {
          full++;
          note = `${who}: wait(empty) passes (empty ${empty + 1} → ${empty}), puts ${item}, signal(full) (full → ${full}).`;
        }
      } else {
        waitE.push(who);
        note = `${who}: wait(empty) with empty = 0, so ${who} blocks: the buffer is full.`;
      }
    } else if (full > 0) {
      full--;
      const got = take();
      if (waitE.length) {
        const p = waitE.shift()!;
        const item = put();
        full++;
        note = `${who}: wait(full) passes, takes ${got}, then signal(empty) wakes ${p}, which puts ${item} and signals full.`;
      } else {
        empty++;
        note = `${who}: wait(full) passes (full ${full + 1} → ${full}), takes ${got}, signal(empty) (empty → ${empty}).`;
      }
    } else {
      waitF.push(who);
      note = `${who}: wait(full) with full = 0, so ${who} blocks: the buffer is empty.`;
    }
    rows.push({ step: i + 1, who, empty, full, buffer: buffer.slice(), waitingEmpty: waitE.slice(), waitingFull: waitF.slice(), note });
  }
  const blocked = [...waitE, ...waitF];
  const answer = `${produced} item${produced === 1 ? '' : 's'} produced, ${consumed} consumed; ${buffer.length} left in the buffer. ${blocked.length ? `Still blocked: ${blocked.join(', ')}.` : 'No process is blocked.'}`;
  return { input, rows, produced, consumed, blocked, answer };
}
