/**
 * Omega network (Lawrie): N = 2^n inputs reach N outputs through n stages of N/2 two-by-two
 * switches, each stage fed by a perfect shuffle (rotate the line number left by one bit).
 * Destination-tag routing: at stage i a message leaves its switch on the upper output when
 * bit i of its destination (most significant first) is 0 and on the lower output when it is
 * 1. Two messages that want the same switch output in the same pass conflict: the one listed
 * first goes on and the other is blocked and retries in a later pass. Deterministic, no AI.
 */

export const OMEGA_SIZES = [4, 8, 16] as const;

export interface OmegaInput {
  n: number;
  /** [source, destination] pairs, in priority order. */
  requests: [number, number][];
}

export interface OmegaHop {
  stage: number;
  /** Line number after the shuffle, entering the switch. */
  inLine: number;
  /** Line number leaving the switch. */
  outLine: number;
  switchNo: number;
  setting: 'straight' | 'exchange';
}

export interface OmegaRoute {
  source: number;
  destination: number;
  pass: number;
  hops: OmegaHop[];
  /** Stage (1-based) where the message was blocked in an earlier pass, or 0. */
  blockedAt: number[];
}

export interface OmegaPass {
  pass: number;
  through: string[];
  blocked: string[];
  note: string;
}

export interface OmegaResult {
  input: OmegaInput;
  bits: number;
  switches: number;
  settings: number;
  routes: OmegaRoute[];
  passes: OmegaPass[];
  firstPass: number;
  /** For a full permutation: the share of the N! permutations one pass can realise. */
  share?: number;
  answer: string;
}

const fmt = (n: number) => {
  const s = Number(n.toPrecision(4)).toString();
  return s.startsWith('-') ? `−${s.slice(1)}` : s;
};

/** The perfect shuffle on b-bit line numbers: rotate left by one bit. */
export function omegaShuffle(line: number, bits: number): number {
  const top = (line >> (bits - 1)) & 1;
  return ((line << 1) & ((1 << bits) - 1)) | top;
}

/** The hops of one message through the network, ignoring other messages. */
export function omegaPath(source: number, destination: number, bits: number): OmegaHop[] {
  const hops: OmegaHop[] = [];
  let line = source;
  for (let s = 0; s < bits; s++) {
    const inLine = omegaShuffle(line, bits);
    const bit = (destination >> (bits - 1 - s)) & 1;
    const outLine = (inLine & ~1) | bit;
    hops.push({ stage: s + 1, inLine, outLine, switchNo: inLine >> 1, setting: (inLine & 1) === bit ? 'straight' : 'exchange' });
    line = outLine;
  }
  return hops;
}

export function parseOmega(nText: string, requestText: string): { values?: OmegaInput; error?: string } {
  const n = Number(nText.trim());
  if (!(OMEGA_SIZES as readonly number[]).includes(n)) return { error: 'Pick 4, 8 or 16 inputs.' };
  const text = requestText
    .replace(/->/g, '→')
    .replace(/[-:]/g, '→')
    .replace(/\s*→\s*/g, '→')
    .trim();
  if (!text) return { error: 'Type the requests as source→destination pairs, such as 0→5, 3→1, or a destination for every input.' };
  const requests: [number, number][] = [];
  const range = (x: number) => (Number.isInteger(x) && x >= 0 && x < n ? null : `Input and output numbers run from 0 to ${n - 1}; ${x} is outside.`);
  if (text.includes('→')) {
    for (const t of text.split(/[,;\s]+/).filter(Boolean)) {
      const m = /^(\d+)→(\d+)$/.exec(t);
      if (!m) return { error: `"${t}" is not a request. Write source→destination, such as 3→6.` };
      const s = Number(m[1]);
      const d = Number(m[2]);
      const bad = range(s) ?? range(d);
      if (bad) return { error: bad };
      requests.push([s, d]);
    }
  } else {
    const toks = text.split(/[\s,;]+/).filter(Boolean);
    for (const t of toks) if (!/^\d+$/.test(t)) return { error: `"${t}" is not a request. Write source→destination, such as 3→6.` };
    if (toks.length !== n) return { error: `A list of destinations needs exactly ${n} numbers, one for each input; this has ${toks.length}.` };
    for (const [i, t] of toks.entries()) {
      const bad = range(Number(t));
      if (bad) return { error: bad };
      requests.push([i, Number(t)]);
    }
  }
  const srcs = new Set<number>();
  const dsts = new Set<number>();
  for (const [s, d] of requests) {
    if (srcs.has(s)) return { error: `Input ${s} is used twice: each input sends one message.` };
    if (dsts.has(d)) return { error: `Output ${d} is used twice: each output takes one message.` };
    srcs.add(s);
    dsts.add(d);
  }
  return { values: { n, requests } };
}

const factorial = (k: number) => {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return f;
};

export function solveOmega(input: OmegaInput): OmegaResult {
  const bits = Math.log2(input.n);
  const switches = (input.n / 2) * bits;
  const label = (s: number, d: number) => `${s}→${d}`;
  const routes: OmegaRoute[] = input.requests.map(([s, d]) => ({ source: s, destination: d, pass: 0, hops: omegaPath(s, d, bits), blockedAt: [] }));
  const passes: OmegaPass[] = [];
  let left = routes.slice();
  for (let pass = 1; left.length; pass++) {
    const taken = new Map<string, OmegaRoute>();
    const through: OmegaRoute[] = [];
    const blocked: string[] = [];
    const why: string[] = [];
    for (const r of left) {
      let ok = true;
      for (const h of r.hops) {
        const key = `${h.stage}:${h.outLine}`;
        const owner = taken.get(key);
        if (owner) {
          ok = false;
          r.blockedAt.push(h.stage);
          blocked.push(label(r.source, r.destination));
          why.push(`${label(r.source, r.destination)} is blocked at stage ${h.stage}, switch ${h.switchNo}: its ${h.outLine & 1 ? 'lower' : 'upper'} output is taken by ${label(owner.source, owner.destination)}`);
          break;
        }
      }
      if (ok) {
        for (const h of r.hops) taken.set(`${h.stage}:${h.outLine}`, r);
        r.pass = pass;
        through.push(r);
      }
    }
    const names = through.map((r) => label(r.source, r.destination));
    const note = `Pass ${pass}: ${names.join(', ')} ${names.length === 1 ? 'gets' : 'get'} through.${why.length ? ` ${why.join('; ')}.` : ''}`;
    passes.push({ pass, through: names, blocked, note });
    left = left.filter((r) => r.pass === 0);
  }
  const m = routes.length;
  const firstPass = passes[0]!.through.length;
  const full = m === input.n;
  const settings = 2 ** switches;
  const share = full ? settings / factorial(input.n) : undefined;
  const answer =
    firstPass === m
      ? `All ${m} message${m === 1 ? '' : 's'} get${m === 1 ? 's' : ''} through in one pass: the ${input.n}×${input.n} omega network can set its ${switches} switches to route ${full ? 'this permutation' : 'these requests'} without a conflict.`
      : `${firstPass} of ${m} messages ${firstPass === 1 ? 'gets' : 'get'} through in the first pass and ${m - firstPass} ${m - firstPass === 1 ? 'is' : 'are'} blocked by switch conflicts, so the requests need ${passes.length} passes.`;
  return { input, bits, switches, settings, routes, passes, firstPass, share, answer };
}

/** Text form of a share such as 4096 / 40320 for the explanation. */
export function omegaShareText(r: OmegaResult): string {
  return `${r.switches} switches have 2^${r.switches} = ${r.settings} settings, each giving a different permutation, against ${r.input.n}! = ${factorial(r.input.n)} permutations: one pass realises ${fmt(100 * (r.settings / factorial(r.input.n)))}% of them.`;
}
