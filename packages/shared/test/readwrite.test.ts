import { describe, expect, it } from 'vitest';
import { parseRw, rwAnswer, solveRw, type RwPolicy } from '../src/readwrite';

const run = (t: string) => {
  const p = parseRw(t);
  if (!p.values) throw new Error(p.error);
  return solveRw(p.values);
};

describe('Readers–writers', () => {
  it('a writer arriving between readers, under all three policies', () => {
    const r = run('R1+ R2+ W1+ R3+ R1- R2- R3- W1-');
    const rf = r.runs.readers;
    expect(rf.rows[3]!.reading).toEqual(['R1', 'R2', 'R3']);
    expect(rf.rows[2]!.note).toBe('W1 must wait: R1, R2 are reading.');
    expect(rf.rows[6]!.note).toBe('R3 leaves. W1 goes in.');
    expect(rf.waited).toEqual({ R1: 0, R2: 0, W1: 4, R3: 0 });
    expect(rwAnswer(rf)).toBe('Readers first: 4 entries, 4 steps of waiting in all; nobody left waiting.');
    const wf = r.runs.writers;
    expect(wf.rows[3]!.note).toBe('R3 must wait: writer W1 is waiting and writers go first.');
    expect(wf.rows[5]!.note).toBe('R2 leaves. W1 goes in.');
    expect(wf.rows[6]!.note).toBe('R3 is still waiting, so it cannot leave yet. Nothing changes.');
    expect(wf.rows[7]!.note).toBe('W1 leaves. R3 goes in.');
    expect(rwAnswer(wf)).toBe('Writers first: 4 entries, 7 steps of waiting in all; nobody left waiting.');
    expect(r.runs.fair.rows[3]!.note).toBe('R3 must wait: W1 came first.');
    expect(r.processes).toEqual(['R1', 'R2', 'R3', 'W1']);
  });

  it('readers first starves a writer; writers first starves readers', () => {
    const r = run('R1+ W1+ R2+ R1- R3+ R2- R1+ R3- R1-');
    expect(r.runs.readers.rows.map((x) => x.writing)).toEqual([null, null, null, null, null, null, null, null, 'W1']);
    expect(r.runs.readers.waited.W1).toBe(7);
    expect(r.runs.writers.rows[3]!.writing).toBe('W1');
    const w = run('W1+ R1+ W2+ W1- R2+ W2- R2- R1-');
    expect(w.runs.writers.rows.map((x) => x.writing)).toEqual(['W1', 'W1', 'W1', 'W2', 'W2', null, null, null]);
    expect(w.runs.writers.rows[5]!.reading).toEqual(['R1', 'R2']);
    expect(w.runs.fair.rows[3]!.reading).toEqual(['R1']);
    expect(w.runs.fair.rows[3]!.waiting).toEqual(['W2']);
  });

  it('fair order lets a run of waiting readers in together and stops at a writer', () => {
    const r = run('W1+ R1+ R2+ W2+ R3+ W1-');
    const last = r.runs.fair.rows.at(-1)!;
    expect(last.admitted).toEqual(['R1', 'R2']);
    expect(last.waiting).toEqual(['W2', 'R3']);
    expect(r.runs.readers.rows.at(-1)!.admitted).toEqual(['R1', 'R2', 'R3']);
    expect(r.runs.writers.rows.at(-1)!.admitted).toEqual(['W2']);
  });

  it('repeated and impossible steps change nothing', () => {
    const r = run('R1+ R1+ W1+ W1+ W1- R2- R1-');
    const f = r.runs.readers;
    expect(f.rows[1]!.note).toBe('R1 is already reading, so nothing changes.');
    expect(f.rows[3]!.note).toBe('W1 is already waiting, so nothing changes.');
    expect(f.rows[4]!.note).toBe('W1 is still waiting, so it cannot leave yet. Nothing changes.');
    expect(f.rows[5]!.note).toBe('R2 is not inside, so nothing changes.');
    expect(f.rows[6]!.note).toBe('R1 leaves. W1 goes in.');
  });

  it('random scripts keep the rules of every policy', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(rnd() * 30);
      const text = Array.from({ length: n }, () => `${rnd() < 0.6 ? 'R' : 'W'}${1 + Math.floor(rnd() * 3)}${rnd() < 0.55 ? '+' : '-'}`).join(' ');
      const p = parseRw(text);
      if (!p.values) continue;
      const r = solveRw(p.values);
      for (const pol of ['readers', 'writers', 'fair'] as RwPolicy[]) {
        const rows = r.runs[pol].rows;
        let prevWaiting: string[] = [];
        for (const row of rows) {
          // Safety: a writer is alone.
          if (row.writing) expect(row.reading).toEqual([]);
          // Nobody waits for no reason.
          if (!row.writing && !row.reading.length) expect(row.waiting).toEqual([]);
          if (pol === 'readers' && !row.writing) expect(row.waiting.filter((x) => x[0] === 'R')).toEqual([]);
          if (pol === 'writers' && row.waiting.some((x) => x[0] === 'W')) {
            const newReaders = row.admitted.filter((x) => x[0] === 'R');
            expect(newReaders).toEqual([]);
          }
          if (pol === 'fair') {
            // Admitted processes come from the front of the earlier queue, in order.
            const fromQueue = row.admitted.filter((x) => prevWaiting.includes(x));
            expect(fromQueue).toEqual(prevWaiting.slice(0, fromQueue.length));
          }
          prevWaiting = row.waiting;
        }
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseRw('').error).toBe('Type the steps, such as R1+ W1+ R1- W1-: + asks to come in, − leaves.');
    expect(parseRw(Array.from({ length: 41 }, () => 'R1+').join(' ')).error).toBe('Use at most 40 steps.');
    expect(parseRw('R1+ X2+').error).toBe('"X2+" is not a step. Write a reader R1 to R9 or a writer W1 to W9 followed by + (asks to come in) or − (leaves).');
    expect(parseRw('R10+').error).toBe('"R10+" is not a step. Write a reader R1 to R9 or a writer W1 to W9 followed by + (asks to come in) or − (leaves).');
    expect(parseRw('R1- W1−').error).toBe('No process asks to come in: add a step with +, such as R1+.');
    expect(parseRw('r1+ w1− r1-').values!.steps.map((s) => `${s.who}${s.enter}`)).toEqual(['R1true', 'W1false', 'R1false']);
  });
});
