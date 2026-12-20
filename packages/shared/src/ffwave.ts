/**
 * Flip-flop and latch output waveforms. Time is split into equal slots; the clock and the inputs
 * hold one value per slot. An edge-triggered flip-flop changes only at a clock edge (rising or
 * falling between slots t − 1 and t), using the inputs held just before the edge, and its new
 * output shows from slot t. A level-triggered latch is transparent while the clock is 1: the
 * output follows the inputs in that slot, and a toggle (T = 1 or J = K = 1) while enabled races
 * around, so the output becomes unknown. S = R = 1 is not allowed and also makes it unknown.
 * Deterministic, no AI.
 */

export const FFWAVE_LIMITS = { minSlots: 2, maxSlots: 32 } as const;

export type FfWaveKind = 'D' | 'T' | 'JK' | 'SR';
export type FfWaveTrigger = 'rise' | 'fall' | 'level';
/** An output level, or null when it is unknown. */
export type FfWaveLevel = 0 | 1 | null;

export interface FfWaveInput {
  kind: FfWaveKind;
  trigger: FfWaveTrigger;
  clk: (0 | 1)[];
  /** D, T, J or S. */
  a: (0 | 1)[];
  /** K or R (empty for D and T). */
  b: (0 | 1)[];
  q0: 0 | 1;
}

export interface FfSlot {
  t: number;
  /** True when the flip-flop could change in this slot (an active edge, or the latch enabled). */
  active: boolean;
  q: FfWaveLevel;
  /** The input changed at the same moment as the active edge. */
  setup: boolean;
  note: string;
}

export interface FfWaveResult {
  input: FfWaveInput;
  slots: FfSlot[];
  /** Slots where Q differs from the slot before (or from Q₀ at t = 0). */
  changes: number[];
  activeCount: number;
  /** The first slot where Q is unknown, or null. */
  unknownFrom: number | null;
  setupWarnings: number[];
  answer: string;
}

export const FFWAVE_EXAMPLES = [
  { label: 'D flip-flop', kind: 'D', trigger: 'rise', clk: '0011001100110011', a: '0110000111110000', b: '', q0: '0' },
  { label: 'D latch', kind: 'D', trigger: 'level', clk: '0011001100110011', a: '0110000111110000', b: '', q0: '0' },
  { label: 'JK flip-flop', kind: 'JK', trigger: 'fall', clk: '00110011001100110011', a: '01111000011110000000', b: '00000111111110000000', q0: '0' },
  { label: 'JK race-around', kind: 'JK', trigger: 'level', clk: '00111000111000', a: '00111110000000', b: '00111110011100', q0: '0' },
  { label: 'T flip-flop', kind: 'T', trigger: 'rise', clk: '0011001100110011', a: '1111111100000111', b: '', q0: '0' },
  { label: 'SR invalid', kind: 'SR', trigger: 'rise', clk: '0011001100110011', a: '0111000011110000', b: '0000011111111111', q0: '0' },
] as const;

export const ffWaveInputNames = (kind: FfWaveKind): [string, string | null] => (kind === 'D' ? ['D', null] : kind === 'T' ? ['T', null] : kind === 'JK' ? ['J', 'K'] : ['S', 'R']);

export const showFfLevel = (q: FfWaveLevel) => (q === null ? '?' : String(q));

function bits(text: string, name: string): { v?: (0 | 1)[]; error?: string } {
  const s = text.replace(/[\s,]+/g, '');
  if (!s) return { error: `Type the ${name} waveform as 0s and 1s, one per time slot.` };
  if (!/^[01]+$/.test(s)) return { error: `The ${name} waveform may only hold 0s and 1s.` };
  return { v: [...s].map((c) => (c === '1' ? 1 : 0)) };
}

export function parseFfWave(kind: FfWaveKind, trigger: FfWaveTrigger, clkText: string, aText: string, bText: string, q0Text: string): { values?: FfWaveInput; error?: string } {
  const [an, bn] = ffWaveInputNames(kind);
  const c = bits(clkText, 'CLK');
  if (c.error) return { error: c.error };
  const clk = c.v!;
  if (clk.length < FFWAVE_LIMITS.minSlots || clk.length > FFWAVE_LIMITS.maxSlots) return { error: `Use ${FFWAVE_LIMITS.minSlots} to ${FFWAVE_LIMITS.maxSlots} time slots; CLK has ${clk.length}.` };
  const a = bits(aText, an);
  if (a.error) return { error: a.error };
  if (a.v!.length !== clk.length) return { error: `${an} has ${a.v!.length} slots but CLK has ${clk.length}. Give every waveform the same length.` };
  let b: (0 | 1)[] = [];
  if (bn) {
    const p = bits(bText, bn);
    if (p.error) return { error: p.error };
    if (p.v!.length !== clk.length) return { error: `${bn} has ${p.v!.length} slots but CLK has ${clk.length}. Give every waveform the same length.` };
    b = p.v!;
  }
  const q = q0Text.trim();
  if (q !== '0' && q !== '1') return { error: 'The starting output Q₀ is 0 or 1.' };
  return { values: { kind, trigger, clk, a: a.v!, b, q0: q === '1' ? 1 : 0 } };
}

/** The next output and a short reason, from the present output and the inputs. */
function next(kind: FfWaveKind, q: FfWaveLevel, a: 0 | 1, b: 0 | 1, latch: boolean): { q: FfWaveLevel; why: string } {
  const flip = (x: FfWaveLevel): FfWaveLevel => (x === null ? null : x === 1 ? 0 : 1);
  if (kind === 'D') return { q: a, why: `D = ${a}, so Q = ${a}` };
  if (kind === 'T') {
    if (!a) return { q, why: `T = 0: hold, Q stays ${showFfLevel(q)}` };
    return latch ? { q: null, why: 'T = 1 while the latch is enabled: Q keeps toggling (race-around), so it is unknown' } : { q: flip(q), why: `T = 1: toggle, Q ${showFfLevel(q)} → ${showFfLevel(flip(q))}` };
  }
  const [x, y] = kind === 'JK' ? ['J', 'K'] : ['S', 'R'];
  const pair = `${x} = ${a}, ${y} = ${b}`;
  if (!a && !b) return { q, why: `${pair}: hold, Q stays ${showFfLevel(q)}` };
  if (!a && b) return { q: 0, why: `${pair}: reset, Q = 0` };
  if (a && !b) return { q: 1, why: `${pair}: set, Q = 1` };
  if (kind === 'SR') return { q: null, why: `${pair}: not allowed, so Q is unknown` };
  return latch ? { q: null, why: `${pair} while the latch is enabled: Q keeps toggling (race-around), so it is unknown` } : { q: flip(q), why: `${pair}: toggle, Q ${showFfLevel(q)} → ${showFfLevel(flip(q))}` };
}

export function solveFfWave(input: FfWaveInput): FfWaveResult {
  const { kind, trigger, clk, a, b, q0 } = input;
  const two = kind === 'JK' || kind === 'SR';
  const slots: FfSlot[] = [];
  let q: FfWaveLevel = q0;
  const edgeWord = trigger === 'rise' ? 'rising' : 'falling';
  for (let t = 0; t < clk.length; t++) {
    let active = false;
    let setup = false;
    let note: string;
    if (trigger === 'level') {
      if (clk[t]) {
        active = true;
        const n = next(kind, q, a[t]!, b[t] ?? 0, true);
        q = n.q;
        note = `t = ${t}: CLK = 1, the latch is transparent. ${n.why}.`;
      } else note = `t = ${t}: CLK = 0, the latch holds Q = ${showFfLevel(q)}.`;
    } else {
      const edge = t > 0 && (trigger === 'rise' ? !clk[t - 1] && clk[t] : clk[t - 1] && !clk[t]);
      if (edge) {
        active = true;
        setup = a[t] !== a[t - 1] || (two && b[t] !== b[t - 1]);
        const n = next(kind, q, a[t - 1]!, b[t - 1] ?? 0, false);
        q = n.q;
        note = `t = ${t}: ${edgeWord} edge. Just before it ${n.why}.${setup ? ' An input changes at this edge too; the value held before the edge is used (a real circuit needs it steady for the setup time).' : ''}`;
      } else note = `t = ${t}: no ${edgeWord} edge, so Q holds ${showFfLevel(q)}.`;
    }
    slots.push({ t, active, q, setup, note });
  }
  const changes: number[] = [];
  let prev: FfWaveLevel = q0;
  for (const s of slots) {
    if (s.q !== prev) changes.push(s.t);
    prev = s.q;
  }
  const activeCount = slots.filter((s) => s.active).length;
  const firstNull = slots.find((s) => s.q === null);
  const unknownFrom = firstNull ? firstNull.t : null;
  const setupWarnings = slots.filter((s) => s.setup).map((s) => s.t);
  const wave = slots.map((s) => showFfLevel(s.q)).join('');
  const what = trigger === 'level' ? `${kind} latch` : `${edgeWord}-edge ${kind} flip-flop`;
  const when = trigger === 'level' ? `${activeCount} slot${activeCount === 1 ? '' : 's'} with CLK = 1` : `${activeCount} ${edgeWord} edge${activeCount === 1 ? '' : 's'}`;
  let answer = `${what[0]!.toUpperCase()}${what.slice(1)}: Q = ${wave} over ${clk.length} slots, ${changes.length ? `changing at t = ${changes.join(', ')}` : 'never changing'}; ${when}.`;
  if (unknownFrom !== null) answer += ` Q is unknown (?) from t = ${unknownFrom}: ${kind === 'SR' ? 'S = R = 1 is not allowed' : 'a toggle while the latch is enabled races around'}.`;
  return { input, slots, changes, activeCount, unknownFrom, setupWarnings, answer };
}
