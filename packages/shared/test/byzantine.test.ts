import { describe, expect, it } from 'vitest';
import { bgMajority, bgMessages, parseBg, solveBg, type BgInput, type BgOrder } from '../src/byzantine';

const run = (n: number, m: number, traitors: string, order: BgOrder = 'attack', lie: 'split' | 'flip' = 'split') => solveBg(parseBg({ n, m, traitors, order, lie }).values!);

describe('Byzantine generals OM(m)', () => {
  it('three generals cannot cope with one traitor, four can', () => {
    const three = run(3, 1, '2', 'attack', 'flip');
    expect(three.trees[0]!.tree).toMatchObject({ value: 'attack', decided: 'retreat', children: [{ path: [0, 2], value: 'retreat' }] });
    expect(three).toMatchObject({ agree: true, obey: false, guaranteed: false });
    expect(three.answer).toBe('The loyal lieutenants agree, but against a loyal commander’s order. L1: retreat.');
    expect(run(4, 1, '3', 'attack', 'flip').answer).toBe('The loyal lieutenants agree and follow the order. L1: attack, L2: attack.');
    // A lying commander: 1 and 3 hear attack, 2 hears retreat, and all three find the same majority.
    expect(run(4, 1, '0').answer).toBe('The loyal lieutenants agree. L1: attack, L2: attack, L3: attack.');
    expect(run(4, 0, '0').answer).toBe('The loyal lieutenants do not agree. L1: attack, L2: retreat, L3: attack.');
  });

  it('n ≥ 3m + 1 holds for every possible lie of one traitor among four', () => {
    for (let traitor = 0; traitor < 4; traitor++)
      for (const order of ['attack', 'retreat'] as const) {
        // All combinations of what the traitor says: per path and receiver one bit.
        const input: BgInput = { n: 4, m: 1, traitors: [traitor], order, lie: 'split' };
        for (let bits = 0; bits < 512; bits++) {
          const slots = new Map<string, number>();
          const r = solveBg(input, (s, to, _h, path) => {
            const key = `${path.join('')}>${to}${s}`;
            if (!slots.has(key)) slots.set(key, slots.size);
            return (bits >> slots.get(key)!) & 1 ? 'attack' : 'retreat';
          });
          expect(slots.size).toBeLessThanOrEqual(9);
          expect(r.agree && r.obey).toBe(true);
        }
      }
  });

  it('seven generals and two traitors, 3,000 random liars; OM(1) is not enough for them', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let broken = 0;
    for (let t = 0; t < 3000; t++) {
      const a = Math.floor(rnd() * 7);
      const traitors = [a, (a + 1 + Math.floor(rnd() * 6)) % 7].sort();
      const order: BgOrder = rnd() < 0.5 ? 'attack' : 'retreat';
      const said = new Map<string, BgOrder>();
      const liar = (_s: number, to: number, _h: BgOrder, path: number[]) => {
        const key = `${path.join('')}>${to}`;
        if (!said.has(key)) said.set(key, rnd() < 0.5 ? 'attack' : 'retreat');
        return said.get(key)!;
      };
      const good = solveBg({ n: 7, m: 2, traitors, order, lie: 'split' }, liar);
      expect(good.agree && good.obey && good.guaranteed).toBe(true);
      const weak = solveBg({ n: 7, m: 1, traitors, order, lie: 'split' }, liar);
      if (!weak.agree || !weak.obey) broken++;
      expect(weak.guaranteed).toBe(false);
    }
    expect(broken).toBeGreaterThan(0);
  }, 30_000);

  it('counts messages and breaks ties with retreat', () => {
    expect([bgMessages(4, 0), bgMessages(4, 1), bgMessages(7, 2), bgMessages(10, 3)]).toEqual([3, 9, 156, 3609]);
    expect(bgMajority(['attack', 'retreat'])).toBe('retreat');
    // Every message is one value in one tree.
    const size = (x: { children: unknown[] }): number => 1 + (x.children as { children: unknown[] }[]).reduce((s, y) => s + size(y), 0);
    expect(run(7, 2, '').trees.reduce((s, x) => s + size(x.tree), 0)).toBe(156);
  });

  it('clear mistakes', () => {
    const e = (traitors: string, n = 4) => parseBg({ n, m: 1, traitors, order: 'attack', lie: 'split' }).error;
    expect(e('4')).toBe('"4" is not a general. Use 0 for the commander and 1 to 3 for the lieutenants.');
    expect(e('x')).toBe('"x" is not a general. Use 0 for the commander and 1 to 3 for the lieutenants.');
    expect(e('1 2 3')).toBe('At least one lieutenant must be loyal.');
    expect(parseBg({ n: 4, m: 1, traitors: 'L3, 0 3', order: 'attack', lie: 'flip' }).values!.traitors).toEqual([0, 3]);
  });
});
