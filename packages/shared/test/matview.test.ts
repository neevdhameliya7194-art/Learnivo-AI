import { describe, expect, it } from 'vitest';
import { MATVIEW_EXAMPLES, matViewFull, parseMatView, solveMatView, type MatViewChange, type MatViewFields, type MatViewItem } from '../src/matview';

const base = MATVIEW_EXAMPLES[0]!.fields;
const run = (f: Partial<MatViewFields>) => {
  const p = parseMatView({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveMatView(p.values);
};

describe('Materialised view', () => {
  it('inserts never read the table', () => {
    const r = run({});
    expect(r.answer).toBe('Incremental upkeep reads 0 rows of the table for 3 changes. A full refresh after each change reads 18.');
    expect(r.steps.at(-1)!.view).toEqual([
      { group: 'East', count: 1, sum: 30, min: 30, max: 30 },
      { group: 'North', count: 3, sum: 75, min: 10, max: 40 },
      { group: 'South', count: 2, sum: 80, min: 20, max: 60 },
      { group: 'West', count: 1, sum: 15, min: 15, max: 15 },
    ]);
    expect(r.steps[2]!.touched).toEqual(['count', 'sum', 'max']);
  });

  it('deleting the largest reads the table, and a last row takes the group away', () => {
    const r = run(MATVIEW_EXAMPLES[1]!.fields);
    expect(r.steps.map((s) => s.reads)).toEqual([0, 4, 0, 0]);
    expect(r.steps[1]!.reread).toEqual(['max']);
    expect(r.steps[1]!.view.find((g) => g.group === 'North')).toEqual({ group: 'North', count: 2, sum: 35, min: 10, max: 25 });
    expect(r.steps[3]!.view.map((g) => g.group)).toEqual(['East', 'North']);
    expect([r.reads, r.fullEach, r.fullOnce]).toEqual([4, 13, 4]);
  });

  it('deleting a middle value is free', () => {
    expect(run(MATVIEW_EXAMPLES[2]!.fields).reads).toBe(0);
  });

  it('random changes: the view always equals one built from the whole table', () => {
    let seed = 77;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const make = (): MatViewItem => ({ group: 'ABC'[Math.floor(rnd() * 3)]!, amount: 1 + Math.floor(rnd() * 9) });
    for (let t = 0; t < 400; t++) {
      const rows = Array.from({ length: 1 + Math.floor(rnd() * 10) }, make);
      const table = rows.slice();
      const states = [table.slice()];
      const changes: MatViewChange[] = [];
      for (let i = 0; i < 8; i++) {
        if (table.length && rnd() < 0.55) changes.push({ ...table.splice(Math.floor(rnd() * table.length), 1)[0]!, kind: 'delete' });
        else {
          const x = make();
          table.push(x);
          changes.push({ ...x, kind: 'insert' });
        }
        states.push(table.slice());
      }
      const r = solveMatView({ rows, changes });
      r.steps.forEach((s, i) => {
        expect(s.view).toEqual(matViewFull(states[i]!));
        expect(s.tableRows).toBe(states[i]!.length);
        expect([0, s.tableRows]).toContain(s.reads);
      });
      expect(r.reads).toBeLessThanOrEqual(r.fullEach);
    }
  });

  it('clear mistakes', () => {
    const err = (f: Partial<MatViewFields>) => parseMatView({ ...base, ...f }).error;
    expect(err({ rows: '' })).toBe('Type 1 to 14 rows with commas between, such as North 40, South 20.');
    expect(err({ rows: 'North' })).toBe('"North" is not a row. Write a name of up to 6 letters and an amount from 1 to 999.');
    expect(err({ changes: '' })).toBe('Type 1 to 8 changes, such as +North 25, -South 20.');
    expect(err({ changes: 'North 5' })).toBe('"North 5" is not a change. Start with + (insert) or - (delete), such as +North 25.');
    expect(err({ changes: '-North 99' })).toBe('There is no row North 99 left to delete.');
    expect(err({ changes: '+A 1, +B 1, +C 1' })).toBe('Use at most 5 different names.');
  });
});
