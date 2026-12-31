import { describe, expect, it } from 'vitest';
import { SWITCH_EXAMPLES, parseSwitch, solveSwitch, switchGroups, type SwitchFields } from '../src/switchcomp';

const base = SWITCH_EXAMPLES[0]!.fields;
const run = (f: Partial<SwitchFields>) => {
  const p = parseSwitch({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveSwitch(p.values);
};

/** Every way of cutting the sorted cases into groups, keeping the smallest allowed number. */
function fewest(v: number[], density: number): number {
  let best = Infinity;
  for (let cuts = 0; cuts < 2 ** (v.length - 1); cuts++) {
    const groups: number[][] = [[v[0]!]];
    for (let i = 1; i < v.length; i++) cuts & (1 << (i - 1)) ? groups.push([v[i]!]) : groups.at(-1)!.push(v[i]!);
    if (groups.every((g) => g.length === 1 || (g.length >= 4 && g.length / (g.at(-1)! - g[0]! + 1) >= density / 100 - 1e-12))) best = Math.min(best, groups.length);
  }
  return best;
}

describe('Translating a switch', () => {
  it('seven days', () => {
    const r = run({});
    expect([r.chain, r.search.length, r.slots, r.slot, r.fill]).toEqual([6, 2, 7, 5, 100]);
    expect(r.search.map((p) => [p.against, p.outcome])).toEqual([[4, 'more'], [6, 'equal']]);
    expect(r.answer).toBe('Case 6 takes 6 tests in a chain, 2 tests in a binary search and always 1 with a jump table. The table has 7 slots for 7 cases.');
  });

  it('sparse cases, a gap and a value outside', () => {
    const e = run(SWITCH_EXAMPLES[2]!.fields);
    expect([e.slots, e.tableAllowed, e.groups.length]).toEqual([304, false, 5]);
    expect(e.answer).toContain('304 slots for 5 cases, too empty to be worth it.');
    const g = run(SWITCH_EXAMPLES[3]!.fields);
    expect([g.found, g.slot, g.chain, g.tableAllowed]).toEqual([false, 4, 6, true]);
    expect(run({ value: '-3' }).slot).toBeNull();
    expect(run({ value: '-3' }).answer).toContain('−3 (default) takes 7 tests');
  });

  it('splits into two tables', () => {
    const r = run(SWITCH_EXAMPLES[1]!.fields);
    expect(r.groups).toEqual([{ cases: [10, 11, 12, 13, 14], table: true, slots: 5 }, { cases: [200, 201, 203, 204], table: true, slots: 5 }]);
    expect(r.tableAllowed).toBe(false);
  });

  it('random switches: fewest groups by trying every cut, and all methods agree on the case', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 250; t++) {
      const cases = [...new Set(Array.from({ length: 2 + Math.floor(rnd() * 9) }, () => Math.floor(rnd() * 40) - 10))];
      if (cases.length < 2) continue;
      const density = 10 + Math.floor(rnd() * 90);
      const value = Math.floor(rnd() * 44) - 12;
      const r = solveSwitch({ cases, value, density });
      expect(r.groups).toHaveLength(fewest(r.sorted, density));
      expect(r.groups.flatMap((g) => g.cases)).toEqual(r.sorted);
      expect(r.search.at(-1)!.outcome === 'equal').toBe(cases.includes(value));
      expect(r.search.length).toBeLessThanOrEqual(r.searchWorst);
      expect(Math.max(...cases.map((v) => solveSwitch({ cases, value: v, density }).search.length))).toBe(r.searchWorst);
      // Walk the table itself: slot i belongs to the value smallest + i.
      const table = Array.from({ length: r.slots }, (_, i) => cases.includes(r.sorted[0]! + i));
      expect(r.slot !== null && table[r.slot]).toBe(r.found);
    }
    expect(switchGroups([1, 2, 3], 40)).toHaveLength(3);
  });

  it('clear mistakes', () => {
    const err = (f: Partial<SwitchFields>) => parseSwitch({ ...base, ...f }).error;
    expect(err({ cases: '1' })).toBe('Type 2 to 14 case values, such as 1 2 3 4.');
    expect(err({ cases: '1 a' })).toBe('"a" is not a whole number of up to 4 digits.');
    expect(err({ cases: '1 2 1' })).toBe('Case 1 is there twice. A compiler refuses that too.');
    expect(err({ value: '' })).toBe('The value to look up is a whole number of up to 4 digits.');
    expect(err({ density: '0' })).toBe('The smallest filling is 1 to 100 percent (a whole number).');
  });
});
