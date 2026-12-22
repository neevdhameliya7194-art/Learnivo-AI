import { describe, expect, it } from 'vitest';
import { parseFaultTree, showFaultTree, solveFaultTree } from '../src/faulttree';

const run = (gates: string, events: string) => {
  const p = parseFaultTree({ gates, events });
  if (!p.values) throw new Error(p.error);
  return solveFaultTree(p.values);
};
const error = (gates: string, events = 'A 0.1, B 0.2') => parseFaultTree({ gates, events }).error;

describe('Fault tree analysis', () => {
  it('a pump station by hand', () => {
    const r = run('Flood = NoPower | Pumps; Pumps = P1 & P2', 'NoPower 0.01, P1 0.1, P2 0.1');
    // 1 − (1 − 0.01)(1 − 0.1 × 0.1) = 0.0199
    expect(r.top).toBeCloseTo(0.0199, 12);
    expect(r.rareEvent).toBeCloseTo(0.02, 12);
    expect(r.cutSets.map((c) => c.events)).toEqual([['NoPower'], ['P1', 'P2']]);
    expect(r.answer).toBe('The chance of Flood is 0.0199. It has 2 minimal cut sets. Single point of failure: NoPower.');
    expect(r.rows.map((x) => [x.depth, x.name, x.gate])).toEqual([[0, 'Flood', 'OR'], [1, 'NoPower', null], [1, 'Pumps', 'AND'], [2, 'P1', null], [2, 'P2', null]]);
    expect(r.importance[0]).toMatchObject({ name: 'NoPower' }); // a tie at 0.01, settled by the larger Birnbaum measure
    expect(r.importance[0]!.without).toBeCloseTo(0.01, 12);
  });

  it('a shared event: multiplying the gates would be wrong', () => {
    const r = run('Top = X & Y; X = A | C; Y = B | C', 'A 0.1, B 0.1, C 0.05');
    // C, or both A and B: 1 − 0.95 × (1 − 0.01)
    expect(r.top).toBeCloseTo(1 - 0.95 * 0.99, 12);
    expect(r.cutSets.map((c) => c.events)).toEqual([['C'], ['A', 'B']]);
    const x = r.rows.find((q) => q.name === 'X')!.p;
    expect(x * x).toBeLessThan(r.top);
  });

  it('two out of three', () => {
    const r = run('Trip = 2 of S1, S2, S3', 'S1 0.1, S2 0.1, S3 0.1');
    expect(r.top).toBeCloseTo(3 * 0.01 * 0.9 + 0.001, 12);
    expect(r.cutSets).toHaveLength(3);
    expect(r.rows[0]!.gate).toBe('2 of 3');
    expect(r.answer).toContain('No single event can cause it alone.');
    expect(r.lines[3]).toContain('if S1 or S2 or S3 never happened, the chance of Trip would fall from 0.028 to 0.01.');
  });

  it('random trees: cut sets against expansion of the gates, chances against inclusion–exclusion', () => {
    let seed = 3;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    const E = ['A', 'B', 'C', 'D', 'F', 'G'];
    let done = 0;
    for (let t = 0; t < 400; t++) {
      const some = (from: string[]) => [...from].sort(() => rnd(3) - 1).slice(0, 2 + rnd(2));
      const g2 = some(E), g1 = some(E);
      const op = () => (rnd(2) ? ' & ' : ' | ');
      const text = `Top = G1${op()}G2; G1 = ${g1.join(op())}; G2 = ${rnd(2) ? g2.join(op()) : `2 of ${some(E).join(', ')}`}`;
      const names = E.filter((e) => new RegExp(`\\b${e}\\b`).test(text));
      const p = parseFaultTree({ gates: text, events: names.map((e) => `${e} 0.${1 + rnd(8)}`).join(',') });
      if (!p.values) continue; // a gate that mixes & and |
      done++;
      const r = solveFaultTree(p.values);
      // MOCUS-style expansion, then keep the sets that contain no other set.
      const expand = (name: string): Set<string>[] => {
        const g = p.values!.gates.find((x) => x.name === name);
        if (!g) return [new Set([name])];
        const parts = g.inputs.map(expand);
        const pick = (i: number, left: number): Set<string>[] =>
          left === 0 ? [new Set()] : i >= parts.length ? [] : [...parts[i]!.flatMap((a) => pick(i + 1, left - 1).map((b) => new Set([...a, ...b]))), ...pick(i + 1, left)];
        return pick(0, g.k);
      };
      const all = expand('Top').map((x) => [...x].sort().join(''));
      const minimal = [...new Set(all)].filter((x) => !all.some((y) => y !== x && [...y].every((ch) => x.includes(ch))));
      expect(r.cutSets.map((c) => [...c.events].sort().join('')).sort()).toEqual(minimal.sort());
      let exact = 0;
      if (minimal.length > 10) continue;
      for (let m = 1; m < 1 << minimal.length; m++) {
        const joined = new Set(minimal.filter((_, i) => m & (1 << i)).join(''));
        const sign = minimal.filter((_, i) => m & (1 << i)).length % 2 ? 1 : -1;
        exact += sign * [...joined].reduce((w, e) => w * p.values!.events.find((x) => x.name === e)!.p, 1);
      }
      expect(r.top).toBeCloseTo(exact, 9);
      expect(r.rareEvent).toBeGreaterThanOrEqual(r.top - 1e-12);
      for (const i of r.importance) expect(i.p * (i.without + i.birnbaum) + (1 - i.p) * i.without).toBeCloseTo(r.top, 9);
    }
    expect(done).toBeGreaterThan(150);
  });

  it('shows small numbers in powers of ten', () => {
    expect(showFaultTree(0.0000123)).toBe('1.23 × 10⁻⁵');
    expect(showFaultTree(0.0199)).toBe('0.0199');
    expect(showFaultTree(0.02 * 0.05)).toBe('0.001');
    expect(showFaultTree(0)).toBe('0');
    expect(run('T = A & B', 'A 0, B 0.5').lines[3]).toBe('With these chances, removing any one basic event does not lower the chance of T.');
  });

  it('explains every mistake', () => {
    expect(error(' ')).toBe('Type at least one gate, such as Top = A & B.');
    expect(error(Array.from({ length: 11 }, (_, i) => `G${i} = A & B`).join(';'))).toBe('Use at most 10 gates.');
    expect(error('A & B')).toContain('"A & B" is not a gate.');
    expect(error('1T = A & B')).toContain('"1T" is not a usable name.');
    expect(error('T = A & B; T = A | B')).toBe('T is defined twice.');
    expect(error('T = A & B | C')).toBe('T mixes & and |. Give each gate its own line.');
    expect(error('T = A & 9x')).toContain('"9x" in T is not a usable name.');
    expect(error('T = A &')).toBe('T has an empty input.');
    expect(error('T = A')).toBe('T needs at least 2 inputs.');
    expect(error('T = A & A')).toBe('T has the same input twice.');
    expect(error('T = 3 of A, B')).toBe('T has 2 inputs, so the number before "of" must be 1 to 2.');
    expect(error('T = A & B', 'A 0.1, B 2')).toContain('"B 2" is not readable.');
    expect(error('T = A & B', 'A 0.1, B 0.1, T 0.2')).toBe('T is a gate, so its chance is worked out, not typed.');
    expect(error('T = A & B', 'A 0.1, A 0.2')).toBe('A has two chances.');
    expect(error('T = A & B', 'A 0.1')).toBe('Give a chance for B, or define it as a gate.');
    expect(error('T = A & B', 'A 0.1, B 0.1, C 0.1')).toBe('C is not used by any gate. The first gate is the top event.');
    expect(error('T = A & X; X = B | T')).toBe('T depends on itself. A fault tree has no loops.');
    const many = Array.from({ length: 11 }, (_, i) => `E${i}`);
    expect(error(`T = ${many.join(' | ')}`, many.map((e) => `${e} 0.1`).join(','))).toBe('Use at most 10 basic events.');
    const wide = 'A | B | C | D | E | F';
    expect(error(`T = X & Y & Z & W & V; X = ${wide}; Y = ${wide}; Z = ${wide}; W = ${wide}; V = ${wide}`, 'A 0.1, B 0.1, C 0.1, D 0.1, E 0.1, F 0.1')).toBe('Written out in full this tree has more than 30 boxes. Make it smaller.');
  });
});
