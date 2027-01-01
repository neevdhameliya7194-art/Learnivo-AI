import { describe, expect, it } from 'vitest';
import { bayesPatterns, bayesSeparated, parseBayesNet, solveBayesNet, type BayesFact, type BayesNetNode } from '../src/bayesnet';

const ALARM = 'Burglary = 0.001\nQuake = 0.002\nAlarm | Burglary Quake = 0.95 0.94 0.29 0.001\nJohn | Alarm = 0.9 0.05\nMary | Alarm = 0.7 0.01';
const net = (t: string) => {
  const p = parseBayesNet(t);
  if (!p.values) throw new Error(p.error);
  return p.values;
};
const ask = (t: string, q: string, facts: Record<string, boolean> = {}) => {
  const nodes = net(t);
  const r = solveBayesNet(nodes, nodes.map((n) => facts[n.name] ?? null), nodes.findIndex((n) => n.name === q));
  if (!r.values) throw new Error(r.error);
  return r.values;
};
const error = (t: string) => parseBayesNet(t).error;

describe('Bayesian network', () => {
  it('the textbook burglar alarm: 0.284 when both neighbours call', () => {
    const r = ask(ALARM, 'Burglary', { John: true, Mary: true });
    expect(r.posterior[0]).toBeCloseTo(0.284172, 5);
    expect(r.answer).toBe('P(Burglary | John, Mary) = 0.2842. Without the facts it was 0.001.');
    // The textbook joint: both call, the alarm rings, no burglary, no earthquake.
    expect(r.terms.find((t) => !t.world[0] && !t.world[1] && t.world[2])!.p).toBeCloseTo(0.9 * 0.7 * 0.001 * 0.999 * 0.998, 12);
    expect(ask(ALARM, 'Alarm').posterior[2]).toBeCloseTo(0.002516442, 9);
  });

  it('explaining away: an earthquake makes the burglary less likely again', () => {
    const alarm = ask(ALARM, 'Burglary', { Alarm: true });
    const both = ask(ALARM, 'Burglary', { Alarm: true, Quake: true });
    expect(alarm.posterior[0]).toBeCloseTo(0.3736, 4);
    // By hand: 0.95 × 0.001 against 0.29 × 0.999.
    expect(both.posterior[0]).toBeCloseTo(0.00095 / (0.00095 + 0.29 * 0.999), 12);
    expect(both.posterior[0]).toBeLessThan(alarm.posterior[0]!);
  });

  it('d-separation on the three basic shapes', () => {
    const sep = (t: string, q: string, known: string[]) => {
      const nodes = net(t);
      return bayesSeparated(nodes, nodes.map((n) => (known.includes(n.name) ? true : null)), nodes.findIndex((n) => n.name === q)).map((i) => nodes[i]!.name);
    };
    const chain = 'A = 0.5\nB | A = 0.7 0.2\nC | B = 0.6 0.1';
    expect(sep(chain, 'C', [])).toEqual([]);
    expect(sep(chain, 'C', ['B'])).toEqual(['A']);
    const fork = 'A = 0.5\nB | A = 0.7 0.2\nC | A = 0.6 0.1';
    expect(sep(fork, 'C', [])).toEqual([]);
    expect(sep(fork, 'C', ['A'])).toEqual(['B']);
    const meet = 'A = 0.5\nB = 0.3\nC | A B = 0.9 0.7 0.6 0.1\nD | C = 0.8 0.3';
    expect(sep(meet, 'A', [])).toEqual(['B']);
    expect(sep(meet, 'A', ['C'])).toEqual(['D']);
    // A child of the meeting point opens the path as well.
    expect(sep(meet, 'A', ['D'])).toEqual([]);
  });

  it('random networks: agrees with sampling-free elimination, and separated means exactly "no effect"', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let [cut, open] = [0, 0];
    for (let t = 0; t < 250; t++) {
      const n = 3 + Math.floor(rnd() * 4);
      const nodes: BayesNetNode[] = Array.from({ length: n }, (_, i) => {
        const parents = Array.from({ length: i }, (_, j) => j).filter(() => rnd() < 0.4).slice(0, 3);
        return { name: `V${i}`, parents, table: Array.from({ length: 2 ** parents.length }, () => 0.05 + 0.9 * rnd()) };
      });
      const q = Math.floor(rnd() * n);
      const facts: BayesFact[] = nodes.map((_, i) => (i !== q && rnd() < 0.35 ? rnd() < 0.5 : null));
      const r = solveBayesNet(nodes, facts, q).values!;
      // Recursive chain-rule sum, variable by variable, instead of whole products.
      const sum = (i: number, w: boolean[], want: BayesFact[]): number => {
        if (i === n) return 1;
        const row = Number.parseInt(nodes[i]!.parents.map((p) => (w[p] ? '0' : '1')).join('') || '0', 2);
        const yes = nodes[i]!.table[row]!;
        return [true, false].reduce((a, v) => (want[i] !== null && want[i] !== v ? a : a + (v ? yes : 1 - yes) * sum(i + 1, [...w, v], want)), 0);
      };
      const set = (i: number, v: boolean) => facts.map((f, j) => (j === i ? v : f));
      expect(r.pFacts).toBeCloseTo(sum(0, [], facts), 12);
      expect(r.posterior[q]).toBeCloseTo(sum(0, [], set(q, true)) / sum(0, [], facts), 10);
      for (let x = 0; x < n; x++) {
        if (x === q || facts[x] !== null) continue;
        const [a, b] = [true, false].map((v) => solveBayesNet(nodes, set(x, v), q).values!.posterior[q]!) as [number, number];
        if (r.separated.includes(x)) {
          expect(a).toBeCloseTo(b, 10);
          cut++;
        } else {
          expect(Math.abs(a - b)).toBeGreaterThan(1e-9);
          open++;
        }
      }
    }
    expect(cut).toBeGreaterThan(100);
    expect(open).toBeGreaterThan(100);
  });

  it('words for special cases', () => {
    expect(bayesPatterns(2)).toEqual(['TT', 'TF', 'FT', 'FF']);
    expect(ask(ALARM, 'John', { John: false }).answer).toBe('John is already known to be false. Choose another question.');
    expect(ask(ALARM, 'Quake', { Burglary: true }).lines[3]).toBe('Before any facts, P(Quake) = 0.002. The facts change nothing.');
    expect(ask('A = 0.5\nB | A = 0.7 0.2', 'A', { B: true }).lines[4]).toBe('Every variable except A is known.');
    const never = net('A = 0\nB | A = 0.5 0.5');
    expect(solveBayesNet(never, [true, null], 1).error).toBe('These facts cannot happen together in this network: their chance is 0.');
  });

  it('mistakes', () => {
    expect(error('A = 0.5')).toBe('Write at least 2 variables, one on each line.');
    expect(error('ABCDEFGHI'.split('').map((x) => `${x} = 0.5`).join('\n'))).toBe('Use at most 8 variables.');
    expect(error('A 0.5\nB = 1')).toBe('“A 0.5” needs one = sign, as in Rain = 0.2 or Wet | Rain = 0.9 0.1.');
    expect(error('A = 0.5\nB | A | A = 1 1')).toBe('“B | A | A = 1 1” has more than one | sign.');
    expect(error('2A = 0.5\nB = 1')).toBe('“2A” is not a name. Use 1 to 10 letters and digits, starting with a letter.');
    expect(error('A = 0.5\nA = 1')).toBe('A is written twice.');
    expect(error('A = 0.5\nB | = 1')).toBe('Write the parents of B after the | sign.');
    expect(error('A = 1\nB = 1\nC = 1\nD = 1\nE | A B C D = 1')).toBe('E has 4 parents. Use at most 3.');
    expect(error('A = 0.5\nB | A A = 1 1 1 1')).toBe('B has the same parent twice.');
    expect(error('A | B = 0.5 0.1\nB = 1')).toBe('B is a parent of A, so its own line must come above.');
    expect(error('A = 0.5\nB | A = 1')).toBe('B needs 2 numbers, one for each case of its parents (T, F).');
    expect(error('A = 0.5 0.2\nB = 1')).toBe('A needs 1 number.');
    expect(error('A = 1.5\nB = 1')).toBe('Each chance of A must be a number from 0 to 1.');
  });
});
