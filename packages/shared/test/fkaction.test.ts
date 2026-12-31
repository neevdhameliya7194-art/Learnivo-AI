import { describe, expect, it } from 'vitest';
import { FK_EXAMPLES, FK_ROWS, FK_RULES, solveFkAction, type FkInput } from '../src/fkaction';

const base: FkInput = { dept: 'CASCADE', mentor: 'SET NULL', loan: 'CASCADE', notNull: true, target: 'D:CSE' };
const run = (t: Partial<FkInput>) => solveFkAction({ ...base, ...t });
const all: FkInput[] = [];
for (const dept of FK_RULES) for (const mentor of FK_RULES) for (const loan of FK_RULES) for (const notNull of [true, false]) for (const r of FK_ROWS) if (r.table !== 'Loan') all.push({ dept, mentor, loan, notNull, target: r.id });

describe('foreign key actions', () => {
  it('the three examples', () => {
    expect(FK_EXAMPLES.map((e) => solveFkAction(e.input).answer)).toEqual([
      'The delete is refused, and nothing changes: Asha and Ravi still refer to a deleted row, and student.dept says NO ACTION.',
      '7 rows are deleted, and no value becomes NULL.',
      'The delete is refused, and nothing changes: loan.student should become NULL in loan 103, but the column is NOT NULL.',
    ]);
  });

  it('a row nobody refers to just goes', () => {
    expect(run({ target: 'S:4' }).answer).toBe('1 row is deleted, and no value becomes NULL.');
  });

  it('cascade, then NULL in the rows that stay', () => {
    const r = run({});
    expect(r.deleted).toEqual(['D:CSE', 'S:1', 'S:2', 'L:101', 'L:102']);
    expect(r.nulled).toEqual(['S:3|mentor']);
    expect(r.answer).toBe('5 rows are deleted, and 1 value becomes NULL.');
    expect(r.after.find((x) => x.id === 'S:3')!.refs).toEqual([{ key: 'dept', to: 'D:ECE' }, { key: 'mentor', to: null }]);
  });

  it('SET NULL on a NOT NULL column is refused', () => {
    const r = run({ loan: 'SET NULL', target: 'S:3' });
    expect(r.ok).toBe(false);
    expect(r.answer).toBe('The delete is refused, and nothing changes: loan.student should become NULL in loan 103, but the column is NOT NULL.');
    expect(run({ loan: 'SET NULL', target: 'S:3', notNull: false }).answer).toBe('1 row is deleted, and 1 value becomes NULL.');
  });

  it('NO ACTION looks only at the end: a row that is deleted too does not count', () => {
    // Ravi has Asha as mentor, but both leave with CSE. Meera is the one who blocks.
    expect(run({ mentor: 'NO ACTION' }).blocked).toEqual(['S:3']);
    expect(run({ mentor: 'NO ACTION', target: 'D:ECE' }).ok).toBe(true);
  });

  it('deleting in one-row steps, in any order, ends the same for all 378 settings', () => {
    expect(all).toHaveLength(378);
    for (const input of all) {
      const rows = new Map(FK_ROWS.map((r) => [r.id, Object.fromEntries(r.refs.map((f) => [f.key, f.to])) as Record<string, string | null>]));
      let ok = true;
      const kill = (id: string) => {
        rows.delete(id);
        for (const key of ['loan', 'mentor', 'dept'] as const)
          for (const other of [...rows.keys()].reverse()) {
            const v = rows.get(other);
            if (!v || v[key] !== id) continue;
            if (input[key] === 'CASCADE') kill(other);
            else if (input[key] === 'SET NULL') {
              if (key === 'loan' && input.notNull) ok = false;
              else v[key] = null;
            }
          }
      };
      kill(input.target);
      for (const v of rows.values()) for (const to of Object.values(v)) if (to !== null && !rows.has(to)) ok = false;
      const r = solveFkAction(input);
      expect(r.ok).toBe(ok);
      if (ok) expect(r.after.map((x) => [x.id, Object.fromEntries(x.refs.map((f) => [f.key, f.to]))])).toEqual([...rows]);
      else expect([r.after, r.blocked.length > 0]).toEqual([FK_ROWS, true]);
    }
  });
});
