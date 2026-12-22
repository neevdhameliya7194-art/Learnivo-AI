import { describe, expect, it } from 'vitest';
import { parseWfq, solveWfq, type WfqInput } from '../src/wfq';

const base = { rate: '1', weights: 'A 1 B 1', packets: 'A 0 4\nA 0 4\nA 0 4\nB 0 2\nB 0 2' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseWfq({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveWfq(p.values);
};
const error = (f: Partial<typeof base>) => parseWfq({ ...base, ...f }).error;

describe('Weighted fair queuing', () => {
  it('two equal flows worked by hand: tags 4, 8, 12 against 2, 4', () => {
    const r = run();
    expect(r.rows.map((x) => x.finishTag)).toEqual([4, 8, 12, 2, 4]);
    // A1 and B2 tie on 4, and A1 was typed first.
    expect(r.wfq.map((x) => x.id)).toEqual(['B1', 'A1', 'B2', 'A2', 'A3']);
    expect(r.wfq.map((x) => x.end)).toEqual([2, 6, 8, 12, 16]);
    expect(r.fifo.map((x) => x.id)).toEqual(['A1', 'A2', 'A3', 'B1', 'B2']);
    // Shared bit by bit, both get half the link until B is done at 8 ms; then A has 8 kb left.
    expect(r.rows.map((x) => x.ideal)).toEqual([8, 12, 16, 4, 8]);
    expect(r.delays).toEqual([{ flow: 'A', wfq: 34 / 3, fifo: 8 }, { flow: 'B', wfq: 5, fifo: 15 }]);
  });

  it('a double weight halves the tags, and a late packet starts from the virtual time', () => {
    const r = run({ weights: 'A 2 B 1', packets: 'A 0 6\nB 0 6\nA 3 4' });
    // V grows by 1/3 for each ms: at 3 ms V = 1, but A1 already reaches to 3.
    expect(r.rows.map((x) => [x.virtual, x.startTag, x.finishTag])).toEqual([[0, 0, 3], [0, 0, 6], [1, 3, 5]]);
    expect(r.wfq.map((x) => x.id)).toEqual(['A1', 'A2', 'B1']);
    const idle = run({ packets: 'A 0 2\nB 10 2' });
    expect(idle.wfq).toEqual([{ id: 'A1', flow: 'A', start: 0, end: 2 }, { id: 'B1', flow: 'B', start: 10, end: 12 }]);
    expect(idle.answer).toBe('Fair queuing sends A1, B1. First come, first served gives the same order here. Mean delay: flow A 2 ms, flow B 2 ms.');
  });

  it('random traffic: ideal finish times match a fluid simulation, and WFQ is never later than ideal by more than the largest packet', () => {
    let seed = 21;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 250; t++) {
      const flows = 'ABCD'.slice(0, 2 + rnd(3)).split('');
      const rate = 1 + rnd(3);
      const weights = flows.map((flow) => ({ flow, weight: 1 + rnd(4) }));
      const n: Record<string, number> = {};
      const packets = Array.from({ length: 1 + rnd(12) }, () => ({ flow: flows[rnd(flows.length)]!, arrival: rnd(15), size: 1 + rnd(8) }))
        .sort((a, b) => a.arrival - b.arrival)
        .map((p) => ({ id: `${p.flow}${(n[p.flow] = (n[p.flow] ?? 0) + 1)}`, ...p }));
      const input: WfqInput = { rate, weights, packets };
      const r = solveWfq(input);
      // Fluid model kept without virtual time: every busy flow drains its own first packet at its share.
      const left = packets.map((p) => p.size);
      const done = packets.map(() => -1);
      let now = 0;
      while (done.some((d) => d < 0)) {
        const heads = flows.map((f) => packets.findIndex((p, i) => p.flow === f && done[i]! < 0 && p.arrival <= now + 1e-9)).filter((i) => i >= 0);
        const coming = packets.filter((p) => p.arrival > now + 1e-9).map((p) => p.arrival - now);
        const w = (i: number) => weights.find((x) => x.flow === packets[i]!.flow)!.weight;
        const sum = heads.reduce((a, i) => a + w(i), 0);
        const step = Math.min(...coming, ...heads.map((i) => (left[i]! * sum) / (rate * w(i))));
        now += step;
        for (const i of heads) if ((left[i]! -= (step * rate * w(i)) / sum) < 1e-9) done[i] = now;
      }
      r.rows.forEach((row, i) => expect(row.ideal).toBeCloseTo(done[i]!, 6));
      const biggest = Math.max(...packets.map((p) => p.size));
      for (const order of [r.wfq, r.fifo]) {
        expect(order.map((x) => x.id).sort()).toEqual(packets.map((p) => p.id).sort());
        order.forEach((x, i) => {
          const p = packets.find((q) => q.id === x.id)!;
          expect(x.start).toBeGreaterThanOrEqual(Math.max(p.arrival, i ? order[i - 1]!.end : 0) - 1e-9);
          expect(x.end - x.start).toBeCloseTo(p.size / rate, 9);
        });
      }
      // The Parekh–Gallager bound.
      r.wfq.forEach((x) => expect(x.end).toBeLessThanOrEqual(r.rows.find((y) => y.packet.id === x.id)!.ideal + biggest / rate + 1e-6));
      expect(r.wfq.at(-1)!.end).toBeCloseTo(r.fifo.at(-1)!.end, 9);
    }
  });

  it('explains every mistake', () => {
    expect(error({ rate: '0' })).toBe('The link rate must be from 0.1 to 1000 Mb/s.');
    expect(error({ weights: 'A 1 B' })).toBe('Give each flow a letter and a weight, such as A 2 B 1.');
    expect(error({ weights: 'web 1' })).toBe('"web" is not a flow. Use one letter, then its weight, such as A 2.');
    expect(error({ weights: 'A 0' })).toBe('The weight of flow A must be from 0.1 to 100.');
    expect(error({ weights: 'A 1 a 2' })).toBe('Flow A has two weights.');
    expect(error({ weights: 'A 1 B 1 C 1 D 1 E 1' })).toBe('Keep it to 4 flows.');
    expect(error({ packets: '' })).toBe('Type 1 to 12 packets, one on each line: flow, arrival in ms, length in kb.');
    expect(error({ packets: 'A 0' })).toBe('Line 1 needs a flow, an arrival time up to 1000 ms and a length up to 1000 kb, such as A 0 4.');
    expect(error({ packets: 'A 0 4\nC 0 4' })).toBe('Line 2 uses flow C, which has no weight.');
  });
});
