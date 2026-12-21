/**
 * Centralised bus arbitration: daisy chaining against polling.
 * Devices 1…n share one bus. Each request is (device, time, cycles): the device asks for the bus at
 * `time` and holds it for `cycles` once granted. Whenever the bus is free the arbiter grants one
 * pending request:
 *   - daisy chain: the grant passes along the chain from device 1, so the lowest-numbered device
 *     waiting wins (fixed priority; independent requests with fixed priority give the same order);
 *   - polling: the controller's count carries on from the last device it granted, so priority rotates
 *     (the count starts at device 1).
 * A device's own requests are served oldest first. Arbitration itself takes no time here.
 * Control lines: daisy chain 3 (bus request, bus grant, bus busy), polling ⌈log₂ n⌉ count lines + 2,
 * independent requests 2n + 1. Deterministic, no AI.
 */

export const BUSARB_LIMITS = { minDevices: 2, maxDevices: 16, maxRequests: 20, maxCycles: 20, maxTime: 100 } as const;

export interface BusRequest {
  device: number;
  time: number;
  cycles: number;
}

export interface BusArbInput {
  devices: number;
  requests: BusRequest[];
}

export type BusPolicy = 'daisy' | 'polling';

export interface BusGrant {
  /** Index of the request in the input list. */
  index: number;
  device: number;
  time: number;
  start: number;
  end: number;
  wait: number;
}

export interface BusPolicyResult {
  policy: BusPolicy;
  grants: BusGrant[];
  meanWait: number;
  maxWait: number;
  /** Device of the first grant with the longest wait. */
  maxDevice: number;
  finish: number;
}

export interface BusArbResult {
  input: BusArbInput;
  daisy: BusPolicyResult;
  polling: BusPolicyResult;
  lines: { daisy: number; polling: number; independent: number };
  answer: string;
}

const sig = (v: number) => String(Number(v.toPrecision(4)));

export function parseBusArb(devicesText: string, requestsText: string): { values?: BusArbInput; error?: string } {
  const L = BUSARB_LIMITS;
  const dt = devicesText.trim();
  const devices = /^\d+$/.test(dt) ? Number(dt) : NaN;
  if (!(devices >= L.minDevices && devices <= L.maxDevices)) return { error: `Give the number of devices as a whole number from ${L.minDevices} to ${L.maxDevices}.` };
  const parts = requestsText
    .split(/[;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'List at least one request as device, time and cycles, such as 1 0 2.' };
  if (parts.length > L.maxRequests) return { error: `Use at most ${L.maxRequests} requests.` };
  const requests: BusRequest[] = [];
  for (const p of parts) {
    const nums = p.split(/[\s,]+/);
    if (nums.length !== 3 || !nums.every((x) => /^\d+$/.test(x))) return { error: 'Write each request as three whole numbers: device, time and cycles, such as 2 1 3.' };
    const [device, time, cycles] = nums.map(Number) as [number, number, number];
    if (device < 1 || device > devices) return { error: `Device numbers must be from 1 to ${devices}.` };
    if (time > L.maxTime) return { error: `Request times must be from 0 to ${L.maxTime}.` };
    if (cycles < 1 || cycles > L.maxCycles) return { error: `Each request needs from 1 to ${L.maxCycles} bus cycles.` };
    requests.push({ device, time, cycles });
  }
  return { values: { devices, requests } };
}

function simulate(input: BusArbInput, policy: BusPolicy): BusPolicyResult {
  const { devices, requests } = input;
  const done = requests.map(() => false);
  const grants: BusGrant[] = [];
  let now = 0;
  let last = 0; // polling count: the next device asked is last + 1
  while (grants.length < requests.length) {
    const pending = requests.map((q, i) => ({ ...q, i })).filter((q) => !done[q.i] && q.time <= now);
    if (!pending.length) {
      now = Math.min(...requests.filter((_, i) => !done[i]).map((q) => q.time));
      continue;
    }
    const oldest = (d: number) =>
      pending
        .filter((q) => q.device === d)
        .sort((a, b) => a.time - b.time || a.i - b.i)[0];
    let chosen: (typeof pending)[number] | undefined;
    for (let k = 1; k <= devices && !chosen; k++) {
      const d = policy === 'daisy' ? k : ((last + k - 1) % devices) + 1;
      chosen = oldest(d);
    }
    const q = chosen!;
    done[q.i] = true;
    grants.push({ index: q.i, device: q.device, time: q.time, start: now, end: now + q.cycles, wait: now - q.time });
    now += q.cycles;
    last = q.device;
  }
  const waits = grants.map((g) => g.wait);
  const maxWait = Math.max(...waits);
  return {
    policy,
    grants,
    meanWait: waits.reduce((s, w) => s + w, 0) / waits.length,
    maxWait,
    maxDevice: grants.find((g) => g.wait === maxWait)!.device,
    finish: Math.max(...grants.map((g) => g.end)),
  };
}

export function solveBusArb(input: BusArbInput): BusArbResult {
  const daisy = simulate(input, 'daisy');
  const polling = simulate(input, 'polling');
  const n = input.devices;
  const lines = { daisy: 3, polling: Math.ceil(Math.log2(n)) + 2, independent: 2 * n + 1 };
  const part = (name: string, r: BusPolicyResult) => `${name}: mean wait ${sig(r.meanWait)} cycles, longest ${r.maxWait} (device ${r.maxDevice}).`;
  const answer = `${part('Daisy chain', daisy)} ${part('Polling', polling)} Control lines for ${n} devices: daisy chain ${lines.daisy}, polling ${lines.polling}, independent requests ${lines.independent}.`;
  return { input, daisy, polling, lines, answer };
}
