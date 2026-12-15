import { describe, expect, it } from 'vitest';
import { evalMasonPoly, parseMason, parseMasonGain, showMasonPoly, solveMason, type MasonInput } from '../src/mason';

const run = (b: string, i = 'R', o = 'C') => {
  const p = parseMason(b, i, o);
  if (!p.values) throw new Error(p.error);
  return solveMason(p.values);
};

/** Independent check: x_input = 1 and x_j = Σ gain·x_i, solved by Gaussian elimination. */
function linearGain(inp: MasonInput, values: Record<string, number>): number {
  const nodes = [...new Set(inp.branches.flatMap((b) => [b.from, b.to]))];
  const n = nodes.length;
  const A = nodes.map(() => Array<number>(n + 1).fill(0));
  nodes.forEach((v, j) => {
    A[j]![j] = 1;
    if (v === inp.input) A[j]![n] = 1;
  });
  for (const b of inp.branches) {
    const g = b.gain.vars.reduce((t, s) => t * values[s]!, b.gain.coef);
    A[nodes.indexOf(b.to)]![nodes.indexOf(b.from)]! -= g;
  }
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    [A[c], A[p]] = [A[p]!, A[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = A[r]![c]! / A[c]![c]!;
      for (let k = c; k <= n; k++) A[r]![k]! -= f * A[c]![k]!;
    }
  }
  const o = nodes.indexOf(inp.output);
  return A[o]![n]! / A[o]![o]!;
}

describe("Mason's gain formula", () => {
  it('two non-touching loops: T = G1G2G3 / (1 + G1H1 + G3H2 + G1G3H1H2)', () => {
    const r = run('R x1 1\nx1 x2 G1\nx2 x3 G2\nx3 x4 G3\nx4 C 1\nx2 x1 -H1\nx4 x3 -H2');
    expect(r.nodes).toEqual(['R', 'x1', 'x2', 'x3', 'x4', 'C']);
    expect(r.lines).toEqual([
      'Forward paths: P1 = G1G2G3 (R → x1 → x2 → x3 → x4 → C)',
      'Loops: L1 = −G1H1 (x1 → x2 → x1); L2 = −G3H2 (x3 → x4 → x3)',
      'Non-touching pairs: L1L2',
      'Δ = 1 − ΣL + Σ(pairs) = 1 + G1H1 + G3H2 + G1G3H1H2',
      'Δ1 = 1 (every loop touches P1)',
      'T = C/R = ΣPkΔk / Δ = G1G2G3 / (1 + G1H1 + G3H2 + G1G3H1H2)',
    ]);
    expect(r.answer).toBe('C/R = G1G2G3 / (1 + G1H1 + G3H2 + G1G3H1H2), from 1 forward path and 2 loops (1 non-touching pair).');
  });

  it('two forward paths, Δ2 keeps the loop that P2 does not touch', () => {
    const r = run('R x1 1\nx1 x2 G1\nx2 x3 G2\nx3 C G3\nx1 x4 G4\nx4 C G5\nx3 x2 -H1\nC x1 -H2');
    expect(r.paths.map((p) => showMasonPoly(p.delta!))).toEqual(['1', '1 + G2H1']);
    expect(showMasonPoly(r.delta)).toBe('1 + G2H1 + G4G5H2 + G1G2G3H2 + G2G4G5H1H2');
    expect(r.transfer).toBe('(G4G5 + G1G2G3 + G2G4G5H1) / (1 + G2H1 + G4G5H2 + G1G2G3H2 + G2G4G5H1H2)');
    expect(r.lines[5]).toBe('Δ2 = 1 + G2H1 (loops not touching P2: L3)');
  });

  it('numbers only: a self-loop, a triple-free Δ = 4.5 and T = 24/4.5 = 5.333', () => {
    const r = run('R a 1\na b 2\nb c 3\nc b -0.5\nb a -1\nc a 0.25\nc d 4\nd d -0.5', 'R', 'd');
    expect(r.loops.map((l) => l.gain.coef)).toEqual([1.5, -2, -1.5, -0.5]);
    expect(r.groups[0]).toEqual([[0, 3], [1, 3], [2, 3]]);
    expect(r.value).toBeCloseTo(24 / 4.5, 12);
    expect(r.answer).toBe('d/R = 5.333, from 1 forward path and 4 loops (3 non-touching pairs).');
  });

  it('a self-loop on a node and loops that all touch', () => {
    const r = run('R x1 1\nx1 x2 G1\nx2 C G2\nx2 x1 -H1\nx2 x2 -H2\nC x2 -H3');
    expect(r.lines[2]).toBe('Non-touching loops: none; every pair of loops shares a node');
    expect(r.transfer).toBe('G1G2 / (1 + H2 + G1H1 + G2H3)');
  });

  it('no forward path and no loops', () => {
    expect(run('R a 2\nb C 3').answer).toBe('C/R = 0: there is no forward path from R to C.');
    const r = run('R a 2\na C 3; R C 1');
    expect(r.value).toBe(7);
    expect(r.lines).toContain('Loops: none, so Δ = 1');
  });

  it('three mutually non-touching loops give a triple term', () => {
    const r = run('R a 1\na b 1\nb c 1\nc C 1\na a -A1\nb b -B1\nc c -C1');
    expect(r.groups.map((g) => g.length)).toEqual([3, 1]);
    expect(showMasonPoly(r.delta)).toBe('1 + A1 + B1 + C1 + A1B1 + A1C1 + B1C1 + A1B1C1');
    expect(r.lines[4]).toBe('Δ = 1 − ΣL + Σ(pairs) − Σ(triples) = 1 + A1 + B1 + C1 + A1B1 + A1C1 + B1C1 + A1B1C1');
  });

  it('random graphs: Mason agrees with solving the node equations directly', () => {
    let seed = 42;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let checked = 0;
    for (let t = 0; t < 300; t++) {
      const k = 3 + Math.floor(rnd() * 5);
      const names = ['R', ...Array.from({ length: k - 2 }, (_, i) => `x${i + 1}`), 'C'];
      const lines: string[] = ['R x1 1'];
      const m = 3 + Math.floor(rnd() * 8);
      for (let e = 0; e < m; e++) {
        const a = 1 + Math.floor(rnd() * (k - 1));
        const b = 1 + Math.floor(rnd() * (k - 1));
        lines.push(`${names[a]} ${names[b]} ${rnd() < 0.5 ? '-' : ''}G${e + 1}`);
      }
      const p = parseMason(lines.join('\n'), 'R', 'C');
      if (!p.values) continue;
      const r = solveMason(p.values);
      const values: Record<string, number> = {};
      for (let e = 1; e <= m; e++) values[`G${e}`] = Math.round((rnd() * 1.2 - 0.6) * 100) / 100 || 0.1;
      const d = evalMasonPoly(r.delta, values);
      if (Math.abs(d) < 0.05) continue;
      expect(evalMasonPoly(r.numerator, values) / d).toBeCloseTo(linearGain(p.values, values), 8);
      checked++;
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('gains: numbers, symbols, signs and powers', () => {
    expect(parseMasonGain('-0.5')).toEqual({ coef: -0.5, vars: [] });
    expect(parseMasonGain('2G1')).toEqual({ coef: 2, vars: ['G1'] });
    expect(parseMasonGain('H1*G2')).toEqual({ coef: 1, vars: ['G2', 'H1'] });
    expect(parseMasonGain('−G1G1')).toEqual({ coef: -1, vars: ['G1', 'G1'] });
    expect(parseMasonGain('G1*')).toBeNull();
    expect(parseMasonGain('1/2')).toBeNull();
    expect(run('R a G1\na C G1\nC a -H1').transfer).toBe('G1² / (1 + G1H1)');
  });

  it('clear mistakes', () => {
    expect(parseMason('', 'R', 'C').error).toBe('Type one branch per line: from-node, to-node and gain, such as "R x1 1" or "x2 x1 -H1".');
    expect(parseMason('R C', 'R', 'C').error).toBe('"R C" should have three parts: from-node, to-node and gain.');
    expect(parseMason('R a-b 1', 'R', 'C').error).toBe('"a-b" is not a node name. Use letters and digits, such as R, x1, C.');
    expect(parseMason('R x.1 1', 'R', 'x.1').error).toBe('"x.1" is not a node name. Use letters and digits, such as R, x1, C.');
    expect(parseMason('R C 1/2', 'R', 'C').error).toBe('"1/2" is not a gain. Use a number (-0.5) or symbols such as G1, -H2, 2K or G1*H1.');
    expect(parseMason('R C 0', 'R', 'C').error).toBe('The branch R → C has gain 0; leave it out instead.');
    expect(parseMason('R C 2000000', 'R', 'C').error).toBe('Keep numeric gains between −1000000 and 1000000.');
    expect(parseMason('R C G1G2G3G4G5', 'R', 'C').error).toBe('"G1G2G3G4G5" multiplies too many symbols; use at most 4 in one branch.');
    expect(parseMason(Array.from({ length: 21 }, () => 'R C 1').join('\n'), 'R', 'C').error).toBe('Use at most 20 branches.');
    expect(parseMason(Array.from({ length: 10 }, (_, i) => `n${i} n${i + 1} 1`).join('\n'), 'n0', 'n10').error).toBe('Use at most 10 nodes.');
    expect(parseMason('R C 1', 'X', 'C').error).toBe('The input node "X" is not in any branch.');
    expect(parseMason('R C 1', 'R', 'Y').error).toBe('The output node "Y" is not in any branch.');
    expect(parseMason('R C 1', 'R', 'R').error).toBe('The input and output must be different nodes.');
    expect(parseMason('R C 1\nC R -1', 'R', 'C').error).toBe("A branch comes into the input node R. Mason's formula needs a source node: add a new input node with a branch of gain 1.");
  });

  it('Δ = 0 is reported, not divided by', () => {
    expect(run('R a 1\na C 1\nC a 1').transfer).toBe('undefined (Δ = 0)');
  });
});
