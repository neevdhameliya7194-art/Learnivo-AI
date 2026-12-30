import { describe, expect, it } from 'vitest';
import { EDGECHASE_EXAMPLES, parseEdgeChase, solveEdgeChase } from '../src/edgechase';

const run = (sites: string, waits: string, start: string) => {
  const p = parseEdgeChase(sites, waits, start);
  if (!p.values) throw new Error(p.error);
  return solveEdgeChase(p.values);
};
const ex = (i: number) => run(EDGECHASE_EXAMPLES[i]!.sites, EDGECHASE_EXAMPLES[i]!.waits, EDGECHASE_EXAMPLES[i]!.start);

describe('Edge chasing (Chandy–Misra–Haas)', () => {
  it('a cycle over three sites comes back after three probes', () => {
    const r = ex(0);
    expect(r).toMatchObject({ deadlock: true, probes: 3, cycle: [1, 2, 3, 4, 5, 6, 1], remoteWaits: 3 });
    expect(r.steps.map((s) => s.kind)).toEqual(['start', 'local', 'probe', 'local', 'probe', 'local', 'found']);
    expect(r.steps[2]!.note).toBe('Probe (1, 2, 3) goes from site 1 to site 2. P3 is blocked too, so the chase goes on from it.');
    expect(r.steps.at(-1)!.note).toBe('Probe (1, 6, 1) goes from site 3 to site 1. P1 started this check, so it is waiting for itself: deadlock.');
    expect(r.answer).toBe('Deadlock: P1 → P2 → P3 → P4 → P5 → P6 → P1. Found with 3 probes between sites.');
  });

  it('no cycle, a cycle elsewhere, and a cycle inside one site', () => {
    const none = ex(1);
    expect(none).toMatchObject({ deadlock: false, otherCycle: [] });
    expect(none.answer).toBe('P1 is not on a cycle. 3 probes were sent.');
    const other = ex(2);
    expect(other).toMatchObject({ deadlock: false, otherCycle: [2, 3, 4, 2] });
    expect(other.answer).toBe('P1 is not on a cycle. 2 probes were sent, but it waits for a deadlock: P2 → P3 → P4 → P2.');
    expect(ex(3)).toMatchObject({ deadlock: true, cycle: [1, 2, 3, 1] });
  });

  it('a running process has nothing to check', () => {
    const r = run('1\n2', '1>2', '2');
    expect(r.steps).toHaveLength(1);
    expect(r.answer).toBe('P2 is not on a cycle. No probe was sent.');
  });

  it('matches reachability on 500 random systems, with at most one probe for each remote wait', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let found = 0;
    for (let t = 0; t < 500; t++) {
      const n = 4 + Math.floor(rnd() * 6);
      const sites: number[][] = [[], [], []];
      for (let p = 1; p <= n; p++) sites[p % 3]!.push(p);
      const waits: [number, number][] = [];
      for (let a = 1; a <= n; a++) for (let b = 1; b <= n; b++) if (a !== b && rnd() < 0.16) waits.push([a, b]);
      const r = solveEdgeChase({ sites, waits, start: 1 });
      // Transitive closure by Warshall's method.
      const m = Array.from({ length: n + 1 }, (_, a) => Array.from({ length: n + 1 }, (_, b) => waits.some((w) => w[0] === a && w[1] === b)));
      for (let k = 1; k <= n; k++) for (let a = 1; a <= n; a++) for (let b = 1; b <= n; b++) if (m[a]![k] && m[k]![b]) m[a]![b] = true;
      expect(r.deadlock).toBe(m[1]![1]);
      expect(r.probes).toBeLessThanOrEqual(r.remoteWaits);
      const c = r.deadlock ? r.cycle : r.otherCycle;
      for (let i = 1; i < c.length; i++) expect(waits.some((w) => w[0] === c[i - 1] && w[1] === c[i])).toBe(true);
      if (r.deadlock) {
        found++;
        expect(c[0]).toBe(1);
        expect(c.at(-1)).toBe(1);
        expect(new Set(c).size).toBe(c.length - 1);
      } else expect(r.otherCycle.length > 0).toBe(Array.from({ length: n }, (_, i) => i + 1).some((p) => m[1]![p] && m[p]![p]));
    }
    expect(found).toBeGreaterThan(50);
  });

  it('clear mistakes', () => {
    const err = (s: string, w: string, a: string) => parseEdgeChase(s, w, a).error;
    expect(err('1 2', '1>2', '1')).toBe('Give 2 to 4 sites, one on each line.');
    expect(err('1 a\n2', '1>2', '1')).toBe('List the process numbers of each site, such as 1 2.');
    expect(err('1 2 3 4 5\n6', '1>2', '1')).toBe('A site holds at most 4 processes here.');
    expect(err('1 2\n2', '1>2', '1')).toBe('Process 2 is listed twice.');
    expect(err('1\n2', '1-2', '1')).toBe('“1-2” is not a wait. Write 1>2 when process 1 waits for process 2.');
    expect(err('1\n2', '1>3', '1')).toBe('Process 3 is not at any site.');
    expect(err('1\n2', '1>1', '1')).toBe('Process 1 cannot wait for itself.');
    expect(err('1\n2', '', '1')).toBe('Give at least one wait, such as 1>2.');
    expect(err('1\n2', '1>2', '5')).toBe('The process that starts the check must be at one of the sites.');
    expect(parseEdgeChase('P1\nP2', 'P1>P2 P1→P2', 'P1').values).toEqual({ sites: [[1], [2]], waits: [[1, 2]], start: 1 });
  });
});
