import { describe, expect, it } from 'vitest';
import { parseStp, solveStp, type StpInput, type StpRole } from '../src/stp';

const run = (b: string, l: string) => {
  const r = parseStp(b, l);
  if (!r.values) throw new Error(r.error);
  return solveStp(r.values);
};

/** Independent check: BPDUs exchanged round by round until nothing changes, then port roles. */
function simulate(input: StpInput): Map<string, StpRole> {
  type V = [number, number, number]; // root ID, cost, sender bridge ID
  const lt = (x: V, y: V) => x[0] !== y[0] ? x[0] < y[0] : x[1] !== y[1] ? x[1] < y[1] : x[2] < y[2];
  const id = new Map(input.bridges.map((b) => [b.name, b.id]));
  const best = new Map<string, V>(input.bridges.map((b) => [b.name, [b.id, 0, b.id]]));
  for (let round = 0; round < 50; round++) {
    let changed = false;
    for (const b of input.bridges) {
      let mine: V = [b.id, 0, b.id];
      for (const l of input.links) {
        const v = l.a === b.name ? l.b : l.b === b.name ? l.a : null;
        if (!v) continue;
        const adv = best.get(v)!;
        const cand: V = [adv[0], adv[1] + l.cost, id.get(v)!];
        if (lt(cand, mine)) mine = cand;
      }
      const old = best.get(b.name)!;
      if (old.join() !== mine.join()) changed = true;
      best.set(b.name, mine);
    }
    if (!changed) break;
  }
  const roles = new Map<string, StpRole>();
  input.links.forEach((l, i) => {
    const adv = (x: string): V => [best.get(x)![0], best.get(x)![1], id.get(x)!];
    const aWins = lt(adv(l.a), adv(l.b));
    const loser = aWins ? l.b : l.a;
    const winner = aWins ? l.a : l.b;
    const lb = best.get(loser)!;
    // The loser's port is its root port if its best vector came in over this link from the winner.
    const viaHere = lb[2] === id.get(winner) && lb[1] === best.get(winner)![1] + l.cost && lb[0] !== id.get(loser);
    roles.set(`${i}:${winner}`, 'designated');
    roles.set(`${i}:${loser}`, viaHere ? 'root' : 'blocked');
  });
  return roles;
}

describe('Spanning Tree Protocol', () => {
  it('a square with a diagonal: root A, two links blocked', () => {
    const r = run('A 4096, B 8192, C 12288, D 16384', 'A-B 19, A-C 19, B-D 19, C-D 19, B-C 100');
    expect(r.root).toBe('A');
    expect(r.bridges.map((b) => b.cost)).toEqual([0, 19, 19, 38]);
    expect(r.bridges.map((b) => b.via)).toEqual([null, 'A', 'A', 'B']);
    expect(r.links.map((l) => [l.roleA, l.roleB])).toEqual([
      ['designated', 'root'],
      ['designated', 'root'],
      ['designated', 'root'],
      ['designated', 'blocked'],
      ['designated', 'blocked'],
    ]);
    expect(r.blocked).toBe(2);
    expect(r.answer).toBe('Root bridge A. Blocked: C-D (at D), B-C (at C). Root ports: B→A, C→A, D→B.');
    expect(r.steps[0]).toBe('Root bridge: A, with the lowest ID (4096). All its ports are designated.');
    expect(r.steps[4]).toBe("D: root port towards B (cost 19 + B's 19 = 38).");
    expect(r.steps[9]).toBe("Link B-C: designated port on B (root path cost 19, tie broken by the lower ID 8192); C's port is blocked.");
    expect(r.steps[10]).toBe('5 links − (4 − 1) = 2 links blocked, so the active links form a spanning tree with no loops.');
  });

  it('a tree blocks nothing; the root need not be listed first', () => {
    const r = run('X 300, Y 100, Z 200', 'X-Y 4, Y-Z 4');
    expect(r.root).toBe('Y');
    expect(r.blocked).toBe(0);
    expect(r.answer).toBe('Root bridge Y. No port is blocked: the links already form a tree. Root ports: X→Y, Z→Y.');
  });

  it('random networks: roles match a round-by-round BPDU simulation and the active links form a spanning tree', () => {
    let seed = 41;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 7);
      const names = Array.from({ length: n }, (_, i) => `S${i}`);
      const ids = names.map((_, i) => i * 7 + 1).sort(() => rnd() - 0.5);
      const links: { a: string; b: string; cost: number }[] = [];
      for (let i = 1; i < n; i++) links.push({ a: names[Math.floor(rnd() * i)]!, b: names[i]!, cost: [2, 4, 19, 100][Math.floor(rnd() * 4)]! });
      for (let k = 0; k < Math.floor(rnd() * 5); k++) {
        const a = names[Math.floor(rnd() * n)]!;
        const b = names[Math.floor(rnd() * n)]!;
        if (a !== b && !links.some((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))) links.push({ a, b, cost: [2, 4, 19, 100][Math.floor(rnd() * 4)]! });
      }
      const input = { bridges: names.map((nm, i) => ({ name: nm, id: ids[i]! })), links };
      const r = solveStp(input);
      const sim = simulate(input);
      r.links.forEach((l, i) => {
        expect(l.roleA).toBe(sim.get(`${i}:${l.a}`));
        expect(l.roleB).toBe(sim.get(`${i}:${l.b}`));
      });
      // Active links: n − 1 of them, connecting every bridge.
      const active = r.links.filter((l) => l.active);
      expect(active).toHaveLength(n - 1);
      const parent = new Map(names.map((x) => [x, x]));
      const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
      for (const l of active) parent.set(find(l.a), find(l.b));
      expect(new Set(names.map(find)).size).toBe(1);
      // Every non-root bridge has exactly one root port.
      for (const b of r.bridges) {
        const rootPorts = r.links.filter((l) => (l.a === b.name && l.roleA === 'root') || (l.b === b.name && l.roleB === 'root'));
        expect(rootPorts).toHaveLength(b.name === r.root ? 0 : 1);
      }
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseStp('A 1', 'A-B 1').error).toBe('List 2 to 10 bridges with their IDs, like "A 4096, B 32768".');
    expect(parseStp('A, B 2', 'A-B 1').error).toBe('"A" needs a bridge name and its ID, like "A 4096".');
    expect(parseStp('ABCDE 1, B 2', 'A-B 1').error).toBe('The bridge name "ABCDE" is too long: use at most 4 letters or digits.');
    expect(parseStp('A x, B 2', 'A-B 1').error).toBe('The ID of A must be a whole number from 0 to 65535.');
    expect(parseStp('A 1, A 2', 'A-B 1').error).toBe('Bridge A is listed twice.');
    expect(parseStp('A 5, B 5', 'A-B 1').error).toBe('Bridges A and B have the same ID 5: bridge IDs must be unique.');
    expect(parseStp('A 1, B 2', '').error).toBe('List 1 to 16 links with their costs, like "A-B 19".');
    expect(parseStp('A 1, B 2', 'A B 4').error).toBe('"A B 4" needs two bridges and a cost, like "A-B 19".');
    expect(parseStp('A 1, B 2', 'A-C 4').error).toBe('The link A-C uses bridge C, which is not in the bridge list.');
    expect(parseStp('A 1, B 2', 'A-A 4').error).toBe('The link A-A joins a bridge to itself.');
    expect(parseStp('A 1, B 2', 'A-B 0').error).toBe('The cost of A-B must be a whole number from 1 to 65535.');
    expect(parseStp('A 1, B 2', 'A-B 4, B-A 2').error).toBe('B and A are joined twice: use one link between two bridges.');
    expect(parseStp('A 1, B 2, C 3', 'A-B 4').error).toBe('C is not connected to A: every bridge must be reachable.');
    expect(parseStp('A: 1; B=2', 'A–B 4').values).toEqual({ bridges: [{ name: 'A', id: 1 }, { name: 'B', id: 2 }], links: [{ a: 'A', b: 'B', cost: 4 }] });
  });
});
