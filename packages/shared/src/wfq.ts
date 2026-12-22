/**
 * Weighted fair queuing: virtual time, start and finish tags of every packet, the order they leave
 * in, and the same packets under first come first served and under the ideal bit-by-bit sharing (GPS).
 * Deterministic, no AI.
 */

export const WFQ_LIMITS = { maxFlows: 4, maxPackets: 12 } as const;

export interface WfqPacket {
  /** Flow and its running number, such as A2. */
  id: string;
  flow: string;
  arrival: number;
  /** Length in kilobits. */
  size: number;
}

export interface WfqInput {
  /** Link rate in Mb/s, which is kilobits per millisecond. */
  rate: number;
  weights: { flow: string; weight: number }[];
  /** In order of arrival; packets arriving together keep the typed order. */
  packets: WfqPacket[];
}

export interface WfqRow {
  packet: WfqPacket;
  /** Virtual time when it arrives. */
  virtual: number;
  startTag: number;
  finishTag: number;
  /** When ideal bit-by-bit sharing would finish it. */
  ideal: number;
}

export interface WfqSlot {
  id: string;
  flow: string;
  start: number;
  end: number;
}

export interface WfqResult {
  input: WfqInput;
  rows: WfqRow[];
  wfq: WfqSlot[];
  fifo: WfqSlot[];
  /** Mean time from arrival to the last bit leaving, for each flow. */
  delays: { flow: string; wfq: number; fifo: number }[];
  steps: { slot: WfqSlot; waiting: string[]; note: string }[];
  lines: string[];
  answer: string;
}

export const showWfq = (x: number): string => String(Number((Math.abs(x) < 1e-9 ? 0 : x).toFixed(3))).replace('-', '−');

export function parseWfq(f: { rate: string; weights: string; packets: string }): { values?: WfqInput; error?: string } {
  const L = WFQ_LIMITS;
  const num = (s: string | undefined) => (s && /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN);
  const rate = num(f.rate.trim());
  if (!(rate >= 0.1 && rate <= 1000)) return { error: 'The link rate must be from 0.1 to 1000 Mb/s.' };
  const w = f.weights.split(/[\s,=:]+/).filter(Boolean);
  if (!w.length || w.length % 2) return { error: 'Give each flow a letter and a weight, such as A 2 B 1.' };
  const weights: WfqInput['weights'] = [];
  for (let i = 0; i < w.length; i += 2) {
    const flow = w[i]!.toUpperCase();
    const weight = num(w[i + 1]);
    if (!/^[A-Z]$/.test(flow)) return { error: `"${w[i]}" is not a flow. Use one letter, then its weight, such as A 2.` };
    if (!(weight >= 0.1 && weight <= 100)) return { error: `The weight of flow ${flow} must be from 0.1 to 100.` };
    if (weights.some((x) => x.flow === flow)) return { error: `Flow ${flow} has two weights.` };
    weights.push({ flow, weight });
  }
  if (weights.length > L.maxFlows) return { error: `Keep it to ${L.maxFlows} flows.` };
  const lines = f.packets.split(/\n+/).map((l) => l.split(/[\s,]+/).filter(Boolean)).filter((l) => l.length);
  if (!lines.length || lines.length > L.maxPackets) return { error: `Type 1 to ${L.maxPackets} packets, one on each line: flow, arrival in ms, length in kb.` };
  const typed: Omit<WfqPacket, 'id'>[] = [];
  for (const [i, l] of lines.entries()) {
    const flow = l[0]!.toUpperCase();
    const [arrival, size] = [num(l[1]), num(l[2])];
    if (l.length !== 3 || !(arrival <= 1000) || !(size > 0 && size <= 1000)) return { error: `Line ${i + 1} needs a flow, an arrival time up to 1000 ms and a length up to 1000 kb, such as A 0 4.` };
    if (!weights.some((x) => x.flow === flow)) return { error: `Line ${i + 1} uses flow ${flow}, which has no weight.` };
    typed.push({ flow, arrival, size });
  }
  const seen: Record<string, number> = {};
  const packets = typed.sort((a, b) => a.arrival - b.arrival).map((p) => ({ id: `${p.flow}${(seen[p.flow] = (seen[p.flow] ?? 0) + 1)}`, ...p }));
  return { values: { rate, weights, packets } };
}

export function solveWfq(input: WfqInput): WfqResult {
  const { rate, weights, packets } = input;
  const s = showWfq;
  const EPS = 1e-9;
  const weightOf = (flow: string) => weights.find((w) => w.flow === flow)!.weight;

  // Virtual time grows at rate / (sum of the weights of the flows that ideal sharing still serves).
  const rows: WfqRow[] = [];
  const lastTag: Record<string, number> = {};
  let t = 0;
  let v = 0;
  const advance = (until: number) => {
    while (t < until - EPS) {
      const busy = weights.filter((w) => (lastTag[w.flow] ?? 0) > v + EPS);
      if (!busy.length) {
        t = until;
        return;
      }
      const slope = rate / busy.reduce((a, w) => a + w.weight, 0);
      const next = Math.min(...rows.filter((r) => r.finishTag > v + EPS).map((r) => r.finishTag));
      const step = Math.min(until - t, (next - v) / slope);
      t += step;
      v += step * slope;
      for (const r of rows) if (r.ideal < 0 && r.finishTag <= v + EPS) r.ideal = t;
    }
  };
  for (const packet of packets) {
    advance(packet.arrival);
    const startTag = Math.max(lastTag[packet.flow] ?? 0, v);
    const finishTag = startTag + packet.size / weightOf(packet.flow);
    lastTag[packet.flow] = finishTag;
    rows.push({ packet, virtual: v, startTag, finishTag, ideal: -1 });
  }
  advance(Infinity);

  const send = (better: (a: number, b: number) => number) => {
    const left = packets.map((_, i) => i);
    const out: { i: number; start: number; end: number; waiting: number[] }[] = [];
    let now = 0;
    while (left.length) {
      now = Math.max(now, Math.min(...left.map((i) => packets[i]!.arrival)));
      const here = left.filter((i) => packets[i]!.arrival <= now + EPS).sort((a, b) => better(a, b) || a - b);
      const i = here[0]!;
      const end = now + packets[i]!.size / rate;
      out.push({ i, start: now, end, waiting: here.slice(1) });
      now = end;
      left.splice(left.indexOf(i), 1);
    }
    return out;
  };
  const fair = send((a, b) => (Math.abs(rows[a]!.finishTag - rows[b]!.finishTag) < EPS ? 0 : rows[a]!.finishTag - rows[b]!.finishTag));
  const first = send(() => 0);
  const slot = (x: { i: number; start: number; end: number }): WfqSlot => ({ id: packets[x.i]!.id, flow: packets[x.i]!.flow, start: x.start, end: x.end });
  const wfq = fair.map(slot);
  const fifo = first.map(slot);
  const active = weights.filter((w) => packets.some((p) => p.flow === w.flow));
  const mean = (slots: WfqSlot[], flow: string) => {
    const mine = slots.filter((x) => x.flow === flow);
    return mine.reduce((a, x) => a + x.end - packets.find((p) => p.id === x.id)!.arrival, 0) / mine.length;
  };
  const delays = active.map((w) => ({ flow: w.flow, wfq: mean(wfq, w.flow), fifo: mean(fifo, w.flow) }));
  const names = (xs: WfqSlot[]) => xs.map((x) => x.id).join(', ');
  const total = weights.reduce((a, w) => a + w.weight, 0);
  const same = names(wfq) === names(fifo);
  return {
    input,
    rows,
    wfq,
    fifo,
    delays,
    steps: fair.map((x) => {
      const r = rows[x.i]!;
      const waiting = x.waiting.map((i) => rows[i]!.packet.id);
      return {
        slot: slot(x),
        waiting,
        note: `At ${s(x.start)} ms ${waiting.length ? `${r.packet.id} has the smallest finish tag, ${s(r.finishTag)}, ahead of ${x.waiting.map((i) => `${rows[i]!.packet.id} (${s(rows[i]!.finishTag)})`).join(', ')}` : `only ${r.packet.id} is waiting, with finish tag ${s(r.finishTag)}`}. It is sent until ${s(x.end)} ms.`,
      };
    }),
    lines: [
      ...rows.map((r) => `${r.packet.id}: arrives at ${s(r.packet.arrival)} ms, when V = ${s(r.virtual)}. S = ${s(r.startTag)}, F = ${s(r.startTag)} + ${s(r.packet.size)}/${s(weightOf(r.packet.flow))} = ${s(r.finishTag)}.`),
      `Guaranteed rates while every flow is busy: ${weights.map((w) => `${w.flow} ${s((rate * w.weight) / total)} Mb/s`).join(', ')}.`,
    ],
    answer: `Fair queuing sends ${names(wfq)}. ${same ? 'First come, first served gives the same order here.' : `First come, first served would send ${names(fifo)}.`} Mean delay: ${delays.map((d) => `flow ${d.flow} ${s(d.wfq)} ms${same ? '' : ` instead of ${s(d.fifo)}`}`).join(', ')}.`,
  };
}
