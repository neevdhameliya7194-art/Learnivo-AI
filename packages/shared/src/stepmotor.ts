/**
 * Stepper motors: a variable-reluctance motor with 3 or 4 phases (6 or 8 stator poles) and a
 * two-phase hybrid motor. Which windings carry current at each pulse, where the rotor settles, the
 * step angle, speed and the travel of a lead screw. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export type StepKind = 'vr3' | 'vr4' | 'hybrid';
export type StepMode = 'one' | 'two' | 'half' | 'micro';

export const STEP_KINDS: { id: StepKind; label: string }[] = [
  { id: 'vr3', label: 'Reluctance, 3 phases' },
  { id: 'vr4', label: 'Reluctance, 4 phases' },
  { id: 'hybrid', label: 'Hybrid, 2 phases' },
];
export const STEP_MODES: { id: StepMode; label: string }[] = [
  { id: 'one', label: 'One phase on' },
  { id: 'two', label: 'Two phases on' },
  { id: 'half', label: 'Half step' },
  { id: 'micro', label: '1/8 microstep' },
];

export interface StepInput {
  kind: StepKind;
  mode: StepMode;
  /** Rotor teeth. */
  teeth: number;
  /** Pulses sent; negative runs the sequence backwards. */
  pulses: number;
  /** Pulses per second. */
  rate: number;
  /** Travel of a lead screw for each turn, mm; 0 for none. */
  lead: number;
}

export interface StepRow {
  /** Pulses sent so far. */
  pulse: number;
  /** Current in each phase, as a part of the full current, −1 to 1. */
  currents: number[];
  /** Rotor angle from its start, degrees. Positive is anticlockwise. */
  angle: number;
}

export interface StepResult {
  input: StepInput;
  phases: string[];
  /** Angle of one full step and of one pulse in the chosen mode, degrees. */
  full: number;
  step: number;
  perTurn: number;
  /** Pulses until the winding pattern repeats. */
  cycle: number;
  /** +1 if the rotor of a reluctance motor follows the order of the poles, −1 if it runs against it. */
  sense: 1 | -1;
  /** Total angle turned, degrees, with its sign. */
  turned: number;
  rpm: number;
  seconds: number;
  travel: number;
  /** The start and the first pulses, up to 24. */
  rows: StepRow[];
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const PARTS: Record<StepMode, number> = { one: 1, two: 1, half: 2, micro: 8 };
const phasesOf = (kind: StepKind) => (kind === 'vr3' ? 3 : kind === 'vr4' ? 4 : 2);

/** How far the rotor moves, in tooth pitches, when current passes from one pole to the next. */
function offset(m: number, teeth: number): number {
  // Neighbouring poles are 180/m degrees apart, which is teeth/(2m) tooth pitches.
  const x = teeth / (2 * m);
  return x - Math.round(x);
}

/** Rotor teeth that let m phases on 2m poles move the rotor by equal steps of 1/m tooth pitch. */
export function stepTeethFits(m: number, teeth: number): boolean {
  return teeth % 2 === 0 && Math.abs(Math.abs(offset(m, teeth)) - 1 / m) < 1e-9;
}

export function parseStepMotor(f: { kind: StepKind; mode: StepMode; teeth: string; pulses: string; rate: string; lead: string }): { values?: StepInput; error?: string } {
  const num = (t: string) => Number(t.trim().replace('−', '-') || NaN);
  const [teeth, pulses, rate, lead] = [num(f.teeth), num(f.pulses), num(f.rate), num(f.lead)];
  if (f.kind === 'hybrid') {
    if (!(Number.isInteger(teeth) && teeth >= 2 && teeth <= 200)) return { error: 'A hybrid rotor needs 2 to 200 teeth. The usual number is 50.' };
  } else {
    const m = phasesOf(f.kind);
    const fits = Array.from({ length: 30 }, (_, i) => i + 1).filter((t) => t > 2 && stepTeethFits(m, t));
    if (!fits.includes(teeth)) return { error: `With ${2 * m} stator poles, equal steps need ${fits.slice(0, -1).join(', ')} or ${fits.at(-1)} rotor teeth.` };
    if (f.mode === 'micro') return { error: 'Microstepping is for the hybrid motor here. Choose another way of driving this one.' };
  }
  if (!(Number.isInteger(pulses) && pulses !== 0 && Math.abs(pulses) <= 100000)) return { error: 'The pulses must be a whole number up to 100000, not 0. A minus sign runs the motor backwards.' };
  if (!(rate > 0 && rate <= 100000)) return { error: 'The pulse rate must be above 0 and up to 100000 pulses a second.' };
  if (!(lead >= 0 && lead <= 100)) return { error: 'The lead of the screw must be 0 to 100 mm. Use 0 for no screw.' };
  return { values: { kind: f.kind, mode: f.mode, teeth, pulses, rate, lead } };
}

export function solveStepMotor(input: StepInput): StepResult {
  const { kind, mode, teeth, pulses, rate, lead } = input;
  const m = phasesOf(kind);
  const hybrid = kind === 'hybrid';
  // A hybrid motor has four full steps to a tooth pitch: A, B, then both with the current reversed.
  const states = hybrid ? 4 : m;
  const full = 360 / (states * teeth);
  const parts = PARTS[mode];
  const step = full / parts;
  const sense: 1 | -1 = hybrid || offset(m, teeth) > 0 ? 1 : -1;
  const phases = Array.from({ length: m }, (_, i) => 'ABCD'[i]!);
  const tidy = (x: number) => (Math.abs(x) < 1e-12 ? 0 : Math.abs(Math.abs(x) - 1) < 1e-12 ? Math.sign(x) : x);
  /** Phase currents with the pattern at position p, counted in full steps from phase A alone. */
  const currents = (p: number): number[] => {
    const at = ((p % states) + states) % states;
    if (hybrid) {
      const e = (at * Math.PI) / 2;
      const [a, b] = [tidy(Math.cos(e)), tidy(Math.sin(e))];
      return mode === 'micro' ? [a, b] : [Math.abs(a) < 1e-9 ? 0 : Math.sign(a), Math.abs(b) < 1e-9 ? 0 : Math.sign(b)];
    }
    const low = Math.floor(at);
    return phases.map((_, i) => (i === low || (at > low && i === (low + 1) % m) ? 1 : 0));
  };
  const start = mode === 'two' ? 0.5 : 0;
  const dir = Math.sign(pulses);
  const rows: StepRow[] = Array.from({ length: Math.min(Math.abs(pulses), 24) + 1 }, (_, i) => ({ pulse: i, currents: currents(start + (dir * i) / parts), angle: dir * sense * i * step || 0 }));
  const perTurn = 360 / step;
  const turned = dir * sense * Math.abs(pulses) * step;
  const rpm = (rate * 60) / perTurn;
  const seconds = Math.abs(pulses) / rate;
  const travel = (Math.abs(turned) / 360) * lead;
  const way = turned > 0 ? 'anticlockwise' : 'clockwise';
  const s = Math.abs(pulses) === 1 ? '' : 's';
  const lines = [
    hybrid ? `The two phases give 4 full steps for each tooth: A, B, A reversed, B reversed. Full step = 360°/(4 × ${teeth}) = ${s4(full)}°.` : `The ${m} phases take turns to pull a tooth into line. Full step = 360°/(phases × rotor teeth) = 360°/(${m} × ${teeth}) = ${s4(full)}°.`,
    ...(parts > 1 ? [`${mode === 'half' ? 'Half stepping puts' : 'Microstepping puts'} ${parts} pulses in each full step, so one pulse turns the rotor ${s4(step)}°.`] : mode === 'two' ? ['With two phases on, the rotor rests midway between two poles. The step is the same, and the torque is higher.'] : []),
    `Pulses for one turn = 360°/${s4(step)}° = ${s4(perTurn)}.`,
    `${Math.abs(pulses)} pulse${s} × ${s4(step)}° = ${s4(Math.abs(turned))}°, which is ${s4(Math.abs(turned) / 360)} ${Math.abs(turned) === 360 ? 'turn' : 'turns'} ${way}.`,
    `Speed = ${s4(rate)} pulses a second × 60 ÷ ${s4(perTurn)} = ${s4(rpm)} rev/min. The move takes ${s4(seconds)} s.`,
    ...(lead ? [`A screw with a lead of ${s4(lead)} mm moves ${s4(travel)} mm, or ${s4(lead / perTurn)} mm for each pulse.`] : []),
    ...(hybrid ? [] : [sense === 1 ? 'The rotor turns the same way as the order of the poles, A to B to C.' : 'The rotor turns against the order of the poles: the nearest tooth to the next pole is on its far side.']),
  ];
  return {
    input,
    phases,
    full,
    step,
    perTurn,
    cycle: states * parts,
    sense,
    turned,
    rpm,
    seconds,
    travel,
    rows,
    lines,
    answer: `Each pulse turns the rotor ${s4(step)}°. ${Math.abs(pulses)} pulse${s} turn${s ? '' : 's'} it ${s4(Math.abs(turned))}° ${way} at ${s4(rpm)} rev/min${lead ? ` and move the screw ${s4(travel)} mm` : ''}.`,
  };
}
