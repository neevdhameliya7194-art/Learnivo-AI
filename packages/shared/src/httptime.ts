/**
 * HTTP response time: how long a web page with n small embedded objects takes to arrive under
 * non-persistent HTTP (one object at a time, or over k parallel connections) and persistent HTTP
 * (without and with pipelining). Every new TCP connection costs one RTT for the handshake, then
 * one RTT for the request and the first byte of the reply, plus the transmission time of the
 * object. Objects sent at the same time share the link, so their transmission times add up.
 * An optional DNS time is added once at the start. Deterministic, no AI.
 */

export const HTTP_LIMITS = { maxMs: 10000, maxObjects: 100, maxParallel: 20 } as const;

export interface HttpInput {
  /** Round-trip time to the server, ms. */
  rtt: number;
  /** Number of embedded objects (images and so on) besides the base HTML file. */
  objects: number;
  /** Transmission time of one object (and of the base file), ms. */
  trans: number;
  /** Parallel connections the browser may open. */
  parallel: number;
  /** Total DNS lookup time before the first connection, ms. */
  dns: number;
}

export type HttpSegmentKind = 'dns' | 'tcp' | 'req' | 'tx';

export interface HttpSegment {
  kind: HttpSegmentKind;
  ms: number;
}

export type HttpMethodId = 'serial' | 'parallel' | 'persistent' | 'pipelined';

export interface HttpMethod {
  id: HttpMethodId;
  name: string;
  total: number;
  /** Time line from 0: DNS, handshakes, requests and transmissions in order. */
  segments: HttpSegment[];
  /** The working with the numbers filled in. */
  line: string;
}

export interface HttpResult {
  input: HttpInput;
  methods: HttpMethod[];
  /** Rounds of parallel connections after the base file, ⌈n ÷ k⌉. */
  rounds: number;
  fastest: HttpMethod;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
/** A time in ms with 4 significant figures. */
export const showHttpMs = (x: number) => `${s4(x)} ms`;

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-').replace(/\s*ms$/i, '').trim();
  return x === '' ? NaN : Number(x);
}

export function parseHttpTime(rttText: string, objectsText: string, transText: string, parallelText: string, dnsText: string): { values?: HttpInput; error?: string } {
  const rtt = num(rttText);
  if (!Number.isFinite(rtt) || rtt <= 0 || rtt > HTTP_LIMITS.maxMs) return { error: `The RTT must be a number of milliseconds above 0 and at most ${HTTP_LIMITS.maxMs}.` };
  const objects = num(objectsText);
  if (!Number.isInteger(objects) || objects < 0 || objects > HTTP_LIMITS.maxObjects) return { error: `The number of embedded objects must be a whole number from 0 to ${HTTP_LIMITS.maxObjects}.` };
  const trans = transText.trim() === '' ? 0 : num(transText);
  if (!Number.isFinite(trans) || trans < 0 || trans > HTTP_LIMITS.maxMs) return { error: `The transmission time must be from 0 to ${HTTP_LIMITS.maxMs} ms (0 for very small objects).` };
  const parallel = num(parallelText);
  if (!Number.isInteger(parallel) || parallel < 1 || parallel > HTTP_LIMITS.maxParallel) return { error: `The parallel connections must be a whole number from 1 to ${HTTP_LIMITS.maxParallel}.` };
  const dns = dnsText.trim() === '' ? 0 : num(dnsText);
  if (!Number.isFinite(dns) || dns < 0 || dns > HTTP_LIMITS.maxMs) return { error: `The DNS time must be from 0 to ${HTTP_LIMITS.maxMs} ms (0 if the address is cached).` };
  return { values: { rtt, objects, trans, parallel, dns } };
}

export function solveHttpTime(input: HttpInput): HttpResult {
  const { rtt, objects: n, trans: t, parallel: k, dns: d } = input;
  const start: HttpSegment[] = d > 0 ? [{ kind: 'dns', ms: d }] : [];
  const fetch = (m: number): HttpSegment[] => [
    { kind: 'tcp', ms: rtt },
    { kind: 'req', ms: rtt },
    ...(t > 0 ? [{ kind: 'tx' as const, ms: m * t }] : []),
  ];
  const sum = (s: HttpSegment[]) => s.reduce((a, x) => a + x.ms, 0);
  const dTerm = d > 0 ? `${s4(d)} + ` : '';
  const tTerm = t > 0 ? ` + ${n + 1} × ${s4(t)}` : '';

  // Non-persistent, one object at a time: a new connection for every object.
  const serialSeg = [...start];
  for (let i = 0; i <= n; i++) serialSeg.push(...fetch(1));
  // Non-persistent with k parallel connections: the base file, then rounds of up to k objects.
  const rounds = Math.ceil(n / k);
  const parSeg = [...start, ...fetch(1)];
  for (let i = 0; i < rounds; i++) parSeg.push(...fetch(Math.min(k, n - i * k)));
  // Persistent without pipelining: one handshake, then one RTT per object.
  const perSeg = [...start, ...fetch(1)];
  for (let i = 0; i < n; i++) perSeg.push({ kind: 'req', ms: rtt }, ...(t > 0 ? [{ kind: 'tx' as const, ms: t }] : []));
  // Persistent with pipelining: one handshake, then all requests back to back in one RTT.
  const pipeSeg = [...start, ...fetch(1)];
  if (n > 0) pipeSeg.push({ kind: 'req', ms: rtt }, ...(t > 0 ? [{ kind: 'tx' as const, ms: n * t }] : []));

  const methods: HttpMethod[] = [
    {
      id: 'serial',
      name: 'Non-persistent, one at a time',
      total: sum(serialSeg),
      segments: serialSeg,
      line: `Non-persistent, one at a time: ${dTerm}${n + 1} × (2 × ${s4(rtt)}${t > 0 ? ` + ${s4(t)}` : ''}) = ${showHttpMs(sum(serialSeg))}`,
    },
    {
      id: 'parallel',
      name: `Non-persistent, ${k} parallel`,
      total: sum(parSeg),
      segments: parSeg,
      line: `Non-persistent, ${k} parallel: ${dTerm}2 × ${s4(rtt)} for the base file + ${rounds} round${rounds === 1 ? '' : 's'} (⌈${n} ÷ ${k}⌉) × 2 × ${s4(rtt)}${tTerm} = ${showHttpMs(sum(parSeg))}`,
    },
    {
      id: 'persistent',
      name: 'Persistent, no pipelining',
      total: sum(perSeg),
      segments: perSeg,
      line: `Persistent, no pipelining: ${dTerm}2 × ${s4(rtt)} + ${n} × ${s4(rtt)}${tTerm} = ${showHttpMs(sum(perSeg))}`,
    },
    {
      id: 'pipelined',
      name: 'Persistent with pipelining',
      total: sum(pipeSeg),
      segments: pipeSeg,
      line: `Persistent with pipelining: ${dTerm}2 × ${s4(rtt)}${n > 0 ? ` + 1 × ${s4(rtt)}` : ''}${tTerm} = ${showHttpMs(sum(pipeSeg))}`,
    },
  ];
  const fastest = methods.reduce((a, m) => (m.total < a.total - 1e-9 ? m : a));
  const lines = [
    `A new TCP connection costs 1 RTT (${showHttpMs(rtt)}) for the handshake and 1 RTT for the request and the first byte of the reply${t > 0 ? `, then ${showHttpMs(t)} to send each object` : ''}.`,
    ...(d > 0 ? [`DNS lookups add ${showHttpMs(d)} once, before the first connection.`] : []),
    ...methods.map((m) => m.line),
  ];
  const serial = methods[0]!;
  const best = methods.filter((m) => m.total < fastest.total + 1e-9);
  const answer =
    n === 0
      ? `With no embedded objects every method takes ${showHttpMs(serial.total)}: one connection and one request.`
      : `${best.map((m, i) => (i === 0 ? m.name : `${m.name.charAt(0).toLowerCase()}${m.name.slice(1)}`)).join(' and ')} ${best.length > 1 ? 'tie as fastest' : 'is fastest'} at ${showHttpMs(fastest.total)} (${methods
          .filter((m) => !best.includes(m))
          .map((m) => `${m.name.charAt(0).toLowerCase()}${m.name.slice(1)}: ${showHttpMs(m.total)}`)
          .join('; ')}).`;
  return { input, methods, rounds, fastest, lines, answer };
}
