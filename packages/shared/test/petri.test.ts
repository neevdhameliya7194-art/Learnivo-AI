import { describe, expect, it } from 'vitest';
import { parsePetri, petriEnabled, petriFire, showMarking, solvePetri } from '../src/petri';

const run = (net: string, start: string, fire = '') => {
  const p = parsePetri({ net, start, fire });
  if (!p.values) throw new Error(p.error);
  return solvePetri(p.values);
};
const error = (net: string, start = '', fire = '') => parsePetri({ net, start, fire }).error;

const PRINTER = 'startA: waitA free -> useA\nendA: useA -> waitA free\nstartB: waitB free -> useB\nendB: useB -> waitB free';
const BUFFER = 'make: idle -> ready\nput: ready gap -> idle item\ntake: hungry item -> eating gap\neat: eating -> hungry';
const LOCKS = 'A1: a0 X -> a1\nA2: a1 Y -> a2\nA3: a2 -> a0 X Y\nB1: b0 Y -> b1\nB2: b1 X -> b2\nB3: b2 -> b0 X Y';

describe('Petri nets', () => {
  it('one printer, two users: safe, live and never both at once', () => {
    const r = run(PRINTER, 'waitA waitB free', 'startA startB endA');
    expect(r.frames.map((f) => f.fired)).toEqual([false, true, false, true]);
    expect(r.frames[1]!.note).toBe('startA fires: takes 1 waitA, 1 free; puts 1 useA. Now 1 useA, 1 waitB. Can fire now: endA.');
    expect(r.frames[2]!.note).toBe('startB cannot fire: free has 0 of the 1 needed. Nothing changes.');
    expect(r.markings).toHaveLength(3);
    const [a, b] = [r.input.places.indexOf('useA'), r.input.places.indexOf('useB')];
    expect(r.markings.every((m) => m[a]! + m[b]! <= 1)).toBe(true);
    expect(r.live).toHaveLength(4);
    expect(r.reversible).toBe(true);
    expect(r.lines[1]).toBe('Safe: no place ever holds more than 1 token.');
    expect(r.answer).toBe('At the end: 1 waitA, 1 free, 1 waitB. 3 markings can be reached, and the net never deadlocks.');
  });

  it('a buffer of n places has 4(n + 1) markings and is n-bounded', () => {
    for (const n of [1, 2, 5, 12]) {
      const r = run(BUFFER, `idle hungry ${n}gap`);
      expect(r.markings).toHaveLength(4 * (n + 1));
      expect(r.most[r.input.places.indexOf('item')]).toBe(n);
      expect(r.live).toHaveLength(4);
      expect(r.deadlocks).toEqual([]);
    }
  });

  it('two locks taken in opposite order deadlock; the same order does not', () => {
    const r = run(LOCKS, 'a0 b0 X Y');
    expect(r.deadlocks).toHaveLength(1);
    expect(r.deadlocks[0]!.path).toEqual(['A1', 'B1']);
    expect(showMarking(r.input.places, r.deadlocks[0]!.marking)).toBe('1 a1, 1 b1');
    expect(r.live).toEqual([]);
    expect(r.reversible).toBe(false);
    const safe = run(LOCKS.replace('B1: b0 Y', 'B1: b0 X').replace('B2: b1 X', 'B2: b1 Y'), 'a0 b0 X Y');
    expect(safe.deadlocks).toEqual([]);
    expect(safe.live).toHaveLength(6);
  });

  it('a producer without a limit is not bounded', () => {
    const r = run('make: p -> p item\nuse: item c -> c', 'p c');
    expect(r.growing).toEqual(['item']);
    expect(r.growBy).toEqual(['make']);
    expect(r.answer).toContain('The net is not bounded.');
    // The shown steps really can be repeated: two steps are needed here.
    const two = run('a: p -> q\nb: q -> p x', 'p');
    expect(two.growBy).toEqual(['a', 'b']);
    expect(two.lines[0]).toContain('a and b, fired in that order, bring back everything taken and leave extra tokens in x.');
    // A transition that needs nothing.
    expect(run('src: -> x', '').growing).toEqual(['x']);
  });

  it('tokens moving round a ring: every way to share k tokens among n places', () => {
    const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);
    for (const [n, k] of [[2, 3], [3, 4], [4, 3], [5, 4]] as const) {
      const net = Array.from({ length: n }, (_, i) => `t${i}: p${i} -> p${(i + 1) % n}`).join('\n');
      expect(run(net, `${k}p0`).markings).toHaveLength(choose(n + k - 1, k));
    }
  });

  it('random nets agree with a plain depth-first search, and growth can be replayed', () => {
    let seed = 11;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    const seen = { bounded: 0, growing: 0, deadlock: 0 };
    for (let k = 0; k < 400; k++) {
      const side = () => Array.from({ length: 1 + rnd(2) }, () => `${1 + rnd(2)}p${rnd(4)}`).join(' ');
      const net = Array.from({ length: 2 + rnd(3) }, (_, i) => `t${i}: ${side()} -> ${side()}`).join('\n');
      const probe = parsePetri({ net, start: '', fire: '' }).values!;
      const r = solvePetri({ ...probe, start: probe.places.map(() => rnd(4)) });
      if (r.growing.length) {
        seen.growing++;
        // Give plenty of tokens: the loop must never lose any, and must gain exactly where it says.
        const by = r.growBy.map((name) => r.input.transitions.find((t) => t.name === name)!);
        const change = probe.places.map((_, i) => by.reduce((a, t) => a + t.give[i]! - t.take[i]!, 0));
        expect(change.every((d) => d >= 0)).toBe(true);
        expect(probe.places.filter((_, i) => change[i]! > 0)).toEqual(r.growing);
        continue;
      }
      if (!r.complete) continue;
      seen.bounded++;
      const all = new Set<string>();
      const stuck = new Set<string>();
      const visit = (m: number[]) => {
        if (all.has(m.join())) return;
        all.add(m.join());
        const on = r.input.transitions.filter((t) => petriEnabled(t, m));
        if (!on.length) stuck.add(m.join());
        for (const t of on) visit(petriFire(t, m));
      };
      visit(r.input.start);
      expect(new Set(r.markings.map((m) => m.join()))).toEqual(all);
      expect(new Set(r.deadlocks.map((d) => d.marking.join()))).toEqual(stuck);
      if (stuck.size) seen.deadlock++;
      for (const d of r.deadlocks) {
        let m = r.input.start;
        for (const name of d.path) {
          const t = r.input.transitions.find((x) => x.name === name)!;
          expect(petriEnabled(t, m)).toBe(true);
          m = petriFire(t, m);
        }
        expect(m).toEqual(d.marking);
      }
    }
    expect(Math.min(seen.bounded, seen.growing, seen.deadlock)).toBeGreaterThan(20);
  });

  it('dead transitions, a start that is stuck, and the search limit', () => {
    const r = run('a: p -> q\nb: r -> p', 'p');
    expect(r.dead).toEqual(['b']);
    expect(r.lines[3]).toBe('Not live. Can never fire: b. No transition is always possible again.');
    expect(run('a: p -> q', '').lines[2]).toBe('Deadlock: 1 reachable marking lets nothing fire. The start is one already.');
    const big = run('a: p -> q\nb: q -> r\nc: r -> s\nd: s -> p', '20p');
    expect(big.complete).toBe(false);
    expect(big.growing).toEqual([]);
    expect(big.answer).toContain('More than 500 markings can be reached.');
  });

  it('mistakes', () => {
    expect(error('')).toBe('Write one transition on each line, such as enter: wait free -> busy.');
    expect(error('a p -> q')).toBe('"a p -> q" is not a transition. Write it as name: places -> places.');
    expect(error('a: p ->q\na: q -> p')).toBe('Two transitions are called a.');
    expect(error('a: p -> 3')).toBe('"3" is not a place. Write a name such as free, or 2free for two tokens.');
    expect(error('a: p -> verylongname')).toBe('"verylongname" is too long. Use names of at most 8 characters.');
    expect(error('verylongname: p -> q')).toBe('"verylongname" is too long. Use names of at most 8 characters.');
    expect(error('a: ->')).toBe('a has no places.');
    expect(error('a: 10p -> q')).toBe('a moves too many tokens at once. Use at most 9 for one place.');
    expect(error('a: p -> q', 'z')).toBe('No transition uses the place z.');
    expect(error('a: p -> q', '21p')).toBe('Start with at most 20 tokens in a place.');
    expect(error('a: p -> q', 'p', 'b')).toBe('There is no transition called b.');
    expect(error('a: p -> q', 'p', 'a '.repeat(31))).toBe('Fire at most 30 transitions.');
    expect(error('a: p1 p2 p3 p4 p5 -> p6 p7 p8 p9')).toBe('Use at most 8 places.');
    expect(error(Array.from({ length: 9 }, (_, i) => `t${i}: p -> q`).join('\n'))).toBe('Use at most 8 transitions.');
  });
});
