import { describe, expect, it } from 'vitest';
import { parseNodal, solveNodal } from '../src/nodal';

const run = (t: string) => {
  const p = parseNodal(t);
  if (!p.values) throw new Error(p.error);
  return solveNodal(p.values);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Nodal analysis', () => {
  it('two nodes with a current source: exact equations, matrix and voltages', () => {
    const r = run('I 0 1 3\nR 1 0 4\nR 1 2 2\nR 2 0 4');
    expect(r.volts[0]).toBeCloseTo(7.2, 12);
    expect(r.volts[1]).toBeCloseTo(4.8, 12);
    expect(r.answer).toBe('V1 = 7.2 V, V2 = 4.8 V.');
    expect(r.lines[1]).toBe('Node 1: V1/4 + (V1 − V2)/2 = 3');
    expect(r.lines[2]).toBe('Node 2: (V2 − V1)/2 + V2/4 = 0');
    expect(r.lines[3]).toBe('In matrix form G·V = I with G = [[0.75, −0.5], [−0.5, 0.75]] S and I = [3, 0] A');
    expect(r.lines.at(-1)).toBe('Power balance: the sources deliver 21.6 W and the resistors turn 21.6 W into heat');
  });

  it('matches Cramer’s rule for a 2-node circuit with a practical voltage source', () => {
    const r = run('V 1 0 12 2; R 1 0 6; R 1 2 3; R 2 0 6; I 0 2 1');
    // G = [[1/2 + 1/6 + 1/3, −1/3], [−1/3, 1/3 + 1/6]], I = [12/2, 1].
    const [a, b, d] = [1, -1 / 3, 0.5];
    const det = a * d - b * b;
    expect(r.volts[0]).toBeCloseTo((6 * d - b * 1) / det, 12);
    expect(r.volts[1]).toBeCloseTo((a * 1 - b * 6) / det, 12);
    expect(r.lines[1]).toBe('Node 1: (V1 − 12)/2 + V1/6 + (V1 − V2)/3 = 0');
    expect(r.answer).toBe('V1 = 8.571 V, V2 = 7.714 V.');
    expect(r.branches[0]!.text).toBe('V1 (12 V with 2 Ω): 1.714 A out of its + terminal, EMF delivers 20.57 W, 5.878 W lost in its 2 Ω');
  });

  it('a single node: a divider fed by a source with series resistance', () => {
    const r = run('V 1 0 10 1\nR 1 0 4');
    expect(r.volts[0]).toBeCloseTo(8, 12);
    expect(r.branches[1]!.current).toBeCloseTo(2, 12);
  });

  it('voltage source written the other way round and a reversed current source', () => {
    const r = run('V 0 1 10 1\nR 1 0 4\nI 1 0 1');
    // EMF + at node 0 drives node 1 to −8 V from the source, and 1 A is drawn out of node 1: −8 − 0.8.
    expect(r.volts[0]).toBeCloseTo(-8.8, 12);
    expect(r.lines[1]).toBe('Node 1: (V1 + 10)/1 + V1/4 = −1');
  });

  it('random networks: KCL holds at every node, power balances and superposition adds up', () => {
    const r = rng(5);
    for (let k = 0; k < 200; k++) {
      const n = 1 + Math.floor(r() * 4);
      const rows: string[] = [];
      // A resistor from every node to the one before keeps the network connected to node 0.
      for (let j = 1; j <= n; j++) rows.push(`R ${j} ${j - 1} ${1 + Math.floor(r() * 20)}`);
      for (let j = 0; j < 3; j++) {
        const a = Math.floor(r() * (n + 1));
        let b = Math.floor(r() * (n + 1));
        if (a === b) b = (b + 1) % (n + 1);
        const t = r();
        rows.push(t < 0.4 ? `R ${a} ${b} ${1 + Math.floor(r() * 20)}` : t < 0.7 ? `I ${a} ${b} ${Math.floor(r() * 10) - 4}` : `V ${a} ${b} ${Math.floor(r() * 30) - 10} ${1 + Math.floor(r() * 5)}`);
      }
      const out = run(rows.join('\n'));
      const v = (j: number) => (j ? out.volts[j - 1]! : 0);
      for (let node = 1; node <= n; node++) {
        let net = 0;
        for (const br of out.branches) {
          const e = br.element;
          // Current leaving the node through each element.
          const leavingAtA = e.kind === 'R' ? (v(e.a) - v(e.b)) / e.value : e.kind === 'I' ? e.value : -(e.value - (v(e.a) - v(e.b))) / e.rs;
          if (e.a === node) net += leavingAtA;
          if (e.b === node) net -= leavingAtA;
        }
        expect(Math.abs(net)).toBeLessThan(1e-9);
      }
      expect(out.delivered).toBeCloseTo(out.absorbed, 8);
      // Superposition: each source alone (others zeroed), then summed.
      const sources = out.input.elements.map((e, i) => i).filter((i) => out.input.elements[i]!.kind !== 'R');
      const sum = new Array<number>(n).fill(0);
      for (const s of sources) {
        const only = out.input.elements.map((e, i) => (e.kind === 'R' || i === s ? e : { ...e, value: 0 }));
        const part = solveNodal({ elements: only, nodes: n });
        part.volts.forEach((x, j) => (sum[j]! += x));
      }
      sum.forEach((x, j) => expect(x).toBeCloseTo(out.volts[j]!, 8));
    }
  });

  it('rejects bad netlists with friendly messages', () => {
    const e = (t: string) => parseNodal(t).error;
    expect(e('')).toContain('Enter at least one element.');
    expect(e(Array(13).fill('R 1 0 1').join('\n'))).toBe('Use at most 12 elements.');
    expect(e('X 1 0 4')).toBe('Line 1: start with R, I or V, e.g. R 1 2 10.');
    expect(e('R 1 0')).toBe('Line 1: R needs two nodes and a resistance, e.g. R 1 0 10.');
    expect(e('R 1 0 4\nI 0 1')).toBe('Line 2: I needs two nodes and a current, e.g. I 0 1 2 for 2 A from node 0 into node 1.');
    expect(e('V 1 0 12')).toBe('Line 1: V needs two nodes, a voltage and its series resistance, e.g. V 1 0 12 2.');
    expect(e('R 1 5 4')).toBe('Line 1: nodes are whole numbers from 0 (the reference) to 4.');
    expect(e('R 1.5 0 4')).toBe('Line 1: nodes are whole numbers from 0 (the reference) to 4.');
    expect(e('R 1 1 4')).toBe('Line 1: an element must join two different nodes.');
    expect(e('R 1 0 0')).toBe('Line 1: keep the resistance above 0 and at most 1000000 Ω.');
    expect(e('R 1 0 4\nI 0 1 5000')).toBe('Line 2: keep the current between −1000 and 1000 A.');
    expect(e('V 1 0 20000 1')).toBe('Line 1: keep the voltage between −10000 and 10000 V.');
    expect(e('V 1 0 12 0')).toBe('Line 1: a voltage source needs a series resistance above 0 Ω (an ideal source would need a supernode).');
    expect(e('I 0 0 1')).toBe('Line 1: an element must join two different nodes.');
    expect(e('R 2 0 4')).toBe('Number the nodes 1, 2, 3 … without gaps: node 1 is missing.');
    expect(e('R 1 0 4\nI 0 2 1')).toBe('Node 2 has no path of resistors to node 0, so its voltage is not fixed. Add a resistor.');
    expect(e('R 1 0 4\nR 2 3 4')).toBe('Node 2 has no path of resistors to node 0, so its voltage is not fixed. Add a resistor.');
  });
});
