/**
 * A static CMOS complex gate from its pull-down expression: AND puts nMOS in series, OR in
 * parallel, and the pull-up network is the dual made of pMOS. Gives the switch state for any
 * input, the truth table, transistor counts and widths, and a drawing plan. Deterministic, no AI.
 */

export const CMOS_LIMITS = { maxInputs: 5, maxLiterals: 8 } as const;

export type CmosNet = { t: 'in'; v: string } | { t: 'series' | 'parallel'; kids: CmosNet[] };

export interface CmosDevice {
  v: string;
  /** Centre, in units of one transistor cell. */
  x: number;
  y: number;
  /** Width relative to the nMOS of a unit inverter. */
  width: number;
}

export interface CmosPlan {
  w: number;
  h: number;
  devices: CmosDevice[];
  wires: [number, number, number, number][];
}

export interface CmosGate {
  expr: string;
  inputs: string[];
  down: CmosNet;
  up: CmosNet;
  downPlan: CmosPlan;
  upPlan: CmosPlan;
  literals: number;
  transistors: number;
  /** Most transistors in series between the output and each rail. */
  downDepth: number;
  upDepth: number;
  /** Such as NAND3 or AOI21, when the gate has a usual name. */
  name: string | null;
  /** Output for each row of inputs, counting up in binary with the first input as the top bit. */
  table: (0 | 1)[];
  lines: string[];
  answer: string;
}

export function parseCmos(text: string): { values?: CmosNet; error?: string } {
  const src = text.toUpperCase().replace(/[·*&.]/g, ' ').replace(/\|/g, '+').replace(/\s+/g, ' ').trim();
  if (!src) return { error: 'Type the pull-down expression, such as AB + C.' };
  if (/['’!~]/.test(src)) return { error: 'Leave out complements: the gate itself inverts the whole expression.' };
  const bad = /[^A-Z+() ]/.exec(src);
  if (bad) return { error: `"${bad[0]}" is not allowed. Use letters, + for OR, letters side by side for AND, and brackets.` };
  const s = src.replace(/ /g, '');
  let i = 0;
  const join = (t: 'series' | 'parallel', kids: CmosNet[]): CmosNet => (kids.length === 1 ? kids[0]! : { t, kids: kids.flatMap((k) => (k.t === t ? k.kids : [k])) });
  const sum = (): CmosNet | null => {
    const kids: CmosNet[] = [];
    for (;;) {
      const p = product();
      if (!p) return null;
      kids.push(p);
      if (s[i] !== '+') return join('parallel', kids);
      i++;
    }
  };
  const product = (): CmosNet | null => {
    const kids: CmosNet[] = [];
    while (i < s.length && s[i] !== '+' && s[i] !== ')') {
      if (s[i] === '(') {
        i++;
        const inner = sum();
        if (!inner || s[i] !== ')') return null;
        kids.push(inner);
      } else kids.push({ t: 'in', v: s[i]! });
      i++;
    }
    return kids.length ? join('series', kids) : null;
  };
  const net = sum();
  if (!net || i < s.length) return { error: 'Check the brackets and the + signs: something is missing.' };
  const lits = cmosLiterals(net);
  if (lits.length > CMOS_LIMITS.maxLiterals) return { error: `Use at most ${CMOS_LIMITS.maxLiterals} letters in all, counting repeats (found ${lits.length}).` };
  if (new Set(lits).size > CMOS_LIMITS.maxInputs) return { error: `Use at most ${CMOS_LIMITS.maxInputs} different inputs.` };
  return { values: net };
}

export function cmosLiterals(n: CmosNet): string[] {
  return n.t === 'in' ? [n.v] : n.kids.flatMap(cmosLiterals);
}

export function cmosDual(n: CmosNet): CmosNet {
  return n.t === 'in' ? n : { t: n.t === 'series' ? 'parallel' : 'series', kids: n.kids.map(cmosDual) };
}

/** True when there is a closed path through the network, given which inputs close their switch. */
export function cmosConducts(n: CmosNet, closed: (v: string) => boolean): boolean {
  if (n.t === 'in') return closed(n.v);
  return n.t === 'series' ? n.kids.every((k) => cmosConducts(k, closed)) : n.kids.some((k) => cmosConducts(k, closed));
}

const depth = (n: CmosNet): number => (n.t === 'in' ? 1 : n.t === 'series' ? n.kids.reduce((a, k) => a + depth(k), 0) : Math.max(...n.kids.map(depth)));

export function cmosText(n: CmosNet, inside = false): string {
  if (n.t === 'in') return n.v;
  if (n.t === 'series') return n.kids.map((k) => cmosText(k, true)).join('');
  const t = n.kids.map((k) => cmosText(k)).join(' + ');
  return inside ? `(${t})` : t;
}

const span = (n: CmosNet): [number, number] => {
  if (n.t === 'in') return [1, 1];
  const s = n.kids.map(span);
  const sum = (k: 0 | 1) => s.reduce((a, q) => a + q[k], 0);
  const max = (k: 0 | 1) => Math.max(...s.map((q) => q[k]));
  return n.t === 'series' ? [max(0), sum(1)] : [sum(0), max(1)];
};

/** Places every transistor and wire; `unit` is the width of a single transistor that drives like the inverter. */
function plan(net: CmosNet, unit: number): CmosPlan {
  const devices: CmosDevice[] = [];
  const wires: CmosPlan['wires'] = [];
  // `share` is the part of the inverter's resistance that this piece may use.
  const place = (n: CmosNet, x: number, y: number, h: number, share: number): void => {
    const [w, natural] = span(n);
    const mid = x + w / 2;
    if (n.t === 'in') {
      const cy = y + h / 2;
      devices.push({ v: n.v, x: mid, y: cy, width: unit / share });
      wires.push([mid, y, mid, cy - 0.3], [mid, cy + 0.3, mid, y + h]);
    } else if (n.t === 'series') {
      let top = y;
      const total = depth(n);
      for (const k of n.kids) {
        const [kw, kh] = span(k);
        const tall = (kh * h) / natural;
        place(k, mid - kw / 2, top, tall, (share * depth(k)) / total);
        top += tall;
      }
    } else {
      let left = x;
      const mids: number[] = [];
      for (const k of n.kids) {
        const kw = span(k)[0];
        place(k, left, y, h, share);
        mids.push(left + kw / 2);
        left += kw;
      }
      for (const row of [y, y + h]) wires.push([mids[0]!, row, mids.at(-1)!, row]);
    }
  };
  const [w, h] = span(net);
  place(net, 0, 0, h, 1);
  return { w, h, devices, wires };
}

function usualName(n: CmosNet): string | null {
  if (n.t === 'in') return 'Inverter';
  if (n.kids.every((k) => k.t === 'in')) return `${n.t === 'series' ? 'NAND' : 'NOR'}${n.kids.length}`;
  const sizes = n.kids.map((k) => (k.t === 'in' ? 1 : k.kids.every((q) => q.t === 'in') ? k.kids.length : 0));
  if (sizes.includes(0)) return null;
  return `${n.t === 'parallel' ? 'AOI' : 'OAI'}${sizes.sort((a, b) => b - a).join('')}`;
}

export const showCmosWidth = (w: number): string => String(Number(w.toFixed(2)));

export function solveCmos(down: CmosNet): CmosGate {
  const up = cmosDual(down);
  const lits = cmosLiterals(down);
  const inputs = [...new Set(lits)].sort();
  const n = inputs.length;
  const table = Array.from({ length: 2 ** n }, (_, row): 0 | 1 => (cmosConducts(down, (v) => ((row >> (n - 1 - inputs.indexOf(v))) & 1) === 1) ? 0 : 1));
  const name = usualName(down);
  const expr = cmosText(down);
  const [dn, du] = [depth(down), depth(up)];
  const transistors = 2 * lits.length;
  return {
    expr,
    inputs,
    down,
    up,
    downPlan: plan(down, 1),
    upPlan: plan(up, 2),
    literals: lits.length,
    transistors,
    downDepth: dn,
    upDepth: du,
    name,
    table,
    lines: [
      `Pull-down (nMOS) follows ${expr}: AND is in series, OR is in parallel.`,
      `Pull-up (pMOS) is the dual, ${cmosText(up)} with series and parallel swapped.`,
      `Longest path: ${dn} nMOS in series to ground, ${du} pMOS in series to VDD.`,
      `The output is 1 in ${table.filter(Boolean).length} of the ${table.length} input rows.`,
    ],
    answer: `F = (${expr})′ needs ${transistors} transistors: ${lits.length} nMOS and ${lits.length} pMOS.${name ? ` It is ${/^[AIO]/.test(name) ? 'an' : 'a'} ${name === 'Inverter' ? 'inverter' : `${name} gate`}.` : ''}`,
  };
}
