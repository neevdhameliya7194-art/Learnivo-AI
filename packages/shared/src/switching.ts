/**
 * Circuit, message and packet switching: the time to deliver one message across n links of equal
 * rate R, each with propagation delay d.
 *   Circuit: setup + L/R + n·d (one transmission, the bits stream through every switch).
 *   Message: n·(L + h)/R + n·d (the whole message, with one header, is stored and forwarded at
 *            every switch).
 *   Packet:  the message is cut into k packets of up to p payload bytes, each with an h-byte header;
 *            every packet is stored and forwarded, and links work in parallel (a pipeline). Each
 *            packet's start on each link is simulated: max(its arrival, the link being free). With
 *            equal packets this gives (k + n − 1)·tₚ + n·d.
 * No queueing, processing or acknowledgements. Deterministic, no AI.
 */

export const SWITCHING_LIMITS = { maxLinks: 8, maxPackets: 100, maxMessageKB: 10000, maxRate: 100000, maxProp: 1000, maxSetup: 10000, maxPayload: 65535, maxHeader: 1000 } as const;

export interface SwitchingInput {
  /** Message size in kB (1 kB = 1000 bytes). */
  messageKB: number;
  /** Link rate in Mbps (10⁶ bits per second). */
  rateMbps: number;
  /** Number of links (hops) from sender to receiver. */
  links: number;
  /** Propagation delay of each link, ms. */
  propMs: number;
  /** Payload bytes per packet. */
  payload: number;
  /** Header bytes per packet (and once for the whole message in message switching). */
  header: number;
  /** Circuit setup time, ms. */
  setupMs: number;
}

export interface SwitchingSlot {
  packet: number;
  link: number;
  /** Transmission start and end on this link, ms. */
  start: number;
  end: number;
}

export interface SwitchingResult {
  input: SwitchingInput;
  packets: number;
  /** Payload bytes of the last packet. */
  lastPayload: number;
  /** Transmission time of one full packet, ms. */
  packetTx: number;
  circuit: number;
  message: number;
  packet: number;
  /** Total bytes sent on each link by packet switching (payload + headers). */
  packetBytes: number;
  slots: SwitchingSlot[];
  best: 'circuit' | 'message' | 'packet';
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showSwitching = s4;

export function parseSwitching(message: string, rate: string, links: string, prop: string, payload: string, header: string, setup: string): { values?: SwitchingInput; error?: string } {
  const L = SWITCHING_LIMITS;
  const num = (t: string) => (t.trim() ? Number(t.trim().replace(/[−–]/g, '-')) : NaN);
  const messageKB = num(message);
  if (!Number.isFinite(messageKB) || messageKB <= 0 || messageKB > L.maxMessageKB) return { error: `The message size is more than 0 and at most ${L.maxMessageKB} kB.` };
  const rateMbps = num(rate);
  if (!Number.isFinite(rateMbps) || rateMbps <= 0 || rateMbps > L.maxRate) return { error: `The link rate is more than 0 and at most ${L.maxRate} Mbps.` };
  const n = num(links);
  if (!Number.isInteger(n) || n < 1 || n > L.maxLinks) return { error: `The number of links is a whole number from 1 to ${L.maxLinks}.` };
  const propMs = num(prop);
  if (!Number.isFinite(propMs) || propMs < 0 || propMs > L.maxProp) return { error: `The propagation delay per link is 0 to ${L.maxProp} ms.` };
  const p = num(payload);
  if (!Number.isInteger(p) || p < 1 || p > L.maxPayload) return { error: `The payload per packet is a whole number of bytes from 1 to ${L.maxPayload}.` };
  const h = num(header);
  if (!Number.isInteger(h) || h < 0 || h > L.maxHeader) return { error: `The header is a whole number of bytes from 0 to ${L.maxHeader}.` };
  const setupMs = num(setup);
  if (!Number.isFinite(setupMs) || setupMs < 0 || setupMs > L.maxSetup) return { error: `The circuit setup time is 0 to ${L.maxSetup} ms.` };
  const bytes = Math.round(messageKB * 1000);
  if (bytes < 1) return { error: 'The message must be at least 1 byte.' };
  const k = Math.ceil(bytes / p);
  if (k > L.maxPackets) return { error: `That makes ${k} packets; use at most ${L.maxPackets} (bigger packets or a smaller message).` };
  return { values: { messageKB, rateMbps, links: n, propMs, payload: p, header: h, setupMs } };
}

export function solveSwitching(input: SwitchingInput): SwitchingResult {
  const { messageKB, rateMbps, links: n, propMs: d, payload: p, header: h, setupMs } = input;
  const bytes = Math.round(messageKB * 1000);
  const msPerByte = 8 / (rateMbps * 1000); // 8 bits / (R bits per ms)
  const k = Math.ceil(bytes / p);
  const lastPayload = bytes - (k - 1) * p;
  const packetTx = (p + h) * msPerByte;

  const circuit = setupMs + bytes * msPerByte + n * d;
  const message = n * (bytes + h) * msPerByte + n * d;

  // Store and forward, packet by packet, link by link.
  const slots: SwitchingSlot[] = [];
  const linkFree = new Array<number>(n).fill(0);
  let packet = 0;
  for (let i = 0; i < k; i++) {
    const tx = ((i === k - 1 ? lastPayload : p) + h) * msPerByte;
    let ready = 0;
    for (let j = 0; j < n; j++) {
      const start = Math.max(ready, linkFree[j]!);
      const end = start + tx;
      slots.push({ packet: i + 1, link: j + 1, start, end });
      linkFree[j] = end;
      ready = end + d;
    }
    packet = Math.max(packet, ready);
  }
  const packetBytes = bytes + k * h;

  const times = { circuit, message, packet };
  const best = (['packet', 'circuit', 'message'] as const).reduce((b, x) => (times[x] < times[b] - 1e-9 ? x : b), 'packet' as 'circuit' | 'message' | 'packet');
  const name = { circuit: 'Circuit switching', message: 'Message switching', packet: 'Packet switching' } as const;
  const others = (['circuit', 'message', 'packet'] as const).filter((x) => x !== best);

  const R = `${s4(rateMbps)} Mbps`;
  const lines = [
    `The message is ${bytes} bytes = ${bytes * 8} bits. At ${R} one byte takes ${s4(msPerByte * 1000)} µs.`,
    `Circuit: setup + L/R + n·d = ${s4(setupMs)} + ${s4(bytes * msPerByte)} + ${n} × ${s4(d)} = ${s4(circuit)} ms.`,
    `Message: n·(L + h)/R + n·d = ${n} × ${s4((bytes + h) * msPerByte)} + ${n} × ${s4(d)} = ${s4(message)} ms.`,
    `Packets: ⌈${bytes}/${p}⌉ = ${k}${k > 1 && lastPayload !== p ? `, the last carrying ${lastPayload} bytes` : ''}; one full packet of ${p + h} bytes takes tₚ = ${s4(packetTx)} ms.`,
    k === 1
      ? `Packet: one packet, so n·t + n·d = ${n} × ${s4((bytes + h) * msPerByte)} + ${n} × ${s4(d)} = ${s4(packet)} ms.`
      : lastPayload === p
        ? `Packet: (k + n − 1)·tₚ + n·d = (${k} + ${n} − 1) × ${s4(packetTx)} + ${n} × ${s4(d)} = ${s4(packet)} ms.`
        : `Packet: (k + n − 2)·tₚ + tₗ + n·d = (${k} + ${n} − 2) × ${s4(packetTx)} + ${s4((lastPayload + h) * msPerByte)} + ${n} × ${s4(d)} = ${s4(packet)} ms, where tₗ is the short last packet, which waits behind the one ahead.`,
    `Packet switching sends ${packetBytes} bytes per link (${k} headers) against ${bytes + h} for message switching.`,
  ];
  const answer = `${name[best]} is fastest: ${s4(times[best])} ms, against ${s4(times[others[0]!])} ms for ${name[others[0]!].toLowerCase()} and ${s4(times[others[1]!])} ms for ${name[others[1]!].toLowerCase()}.`;
  return { input, packets: k, lastPayload, packetTx, circuit, message, packet, packetBytes, slots, best, lines, answer };
}
