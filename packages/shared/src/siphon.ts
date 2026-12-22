/**
 * A siphon: a pipe that lifts liquid over a crest and lets it out below the surface it came from.
 * Bernoulli's equation from the tank to the outlet gives the speed, and from the tank to the crest
 * gives the pressure there, which must stay above the vapour pressure. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

const G = 9.81;

export interface SiphonInput {
  /** Height of the crest above the tank surface, m. */
  crest: number;
  /** Depth of the outlet below the tank surface, m. */
  drop: number;
  /** Pipe diameter, m. */
  d: number;
  /** Total loss coefficient of the pipe up to the crest, and from there to the outlet. */
  kUp: number;
  kDown: number;
  /** Density, kg/m³. */
  rho: number;
  /** Atmospheric and vapour pressure, Pa absolute. */
  atm: number;
  vapour: number;
}

export interface SiphonResult {
  input: SiphonInput;
  v: number;
  q: number;
  /** Absolute pressure at the crest, Pa. Can come out negative, which only means that no flow is possible. */
  pCrest: number;
  /** Highest crest and deepest outlet for which the crest pressure just reaches the vapour pressure, m. */
  maxCrest: number;
  maxDrop: number;
  works: boolean;
  lines: string[];
  answer: string;
}

const s4 = showPlate;

export function parseSiphon(f: { crest: string; drop: string; d: string; kUp: string; kDown: string; rho: string; atm: string; vapour: string }): { values?: SiphonInput; error?: string } {
  const num = (t: string) => Number(t.trim() || NaN);
  const [crest, drop, d, kUp, kDown, rho, atm, vapour] = [num(f.crest), num(f.drop), num(f.d), num(f.kUp), num(f.kDown), num(f.rho), num(f.atm), num(f.vapour)];
  if (!(crest >= 0 && crest <= 100)) return { error: 'The crest must be 0 to 100 m above the surface.' };
  if (!(drop > 0 && drop <= 100)) return { error: 'The outlet must be below the surface, by up to 100 m. Otherwise nothing flows.' };
  if (!(d >= 1 && d <= 2000)) return { error: 'The pipe diameter must be 1 to 2000 mm.' };
  if (!(kUp >= 0 && kUp <= 500 && kDown >= 0 && kDown <= 500)) return { error: 'Each loss coefficient must be 0 to 500. Use 0 for no losses.' };
  if (!(rho >= 100 && rho <= 20000)) return { error: 'The density must be 100 to 20000 kg/m³.' };
  if (!(atm >= 1 && atm <= 200)) return { error: 'The atmospheric pressure must be 1 to 200 kPa.' };
  if (!(vapour >= 0 && vapour < atm)) return { error: 'The vapour pressure must be 0 or more, and below the atmospheric pressure.' };
  return { values: { crest, drop, d: d / 1000, kUp, kDown, rho, atm: atm * 1000, vapour: vapour * 1000 } };
}

export function solveSiphon(input: SiphonInput): SiphonResult {
  const { crest, drop, d, kUp, kDown, rho, atm, vapour } = input;
  const total = 1 + kUp + kDown;
  // Surface to outlet, both at atmospheric pressure: g·drop = (1 + K)·v²/2.
  const v = Math.sqrt((2 * G * drop) / total);
  const q = (Math.PI / 4) * d * d * v;
  const head = (v * v) / (2 * G);
  const pCrest = atm - rho * G * (crest + (1 + kUp) * head);
  const room = (atm - vapour) / (rho * G);
  const maxCrest = room - (1 + kUp) * head;
  const maxDrop = ((room - crest) * total) / (1 + kUp);
  const works = pCrest > vapour;
  const kpa = (x: number) => s4(x / 1000);
  const losses = kUp + kDown > 0;
  const lines = [
    `Surface to outlet: both are at atmospheric pressure, so the drop of ${s4(drop)} m gives the speed${losses ? ` and pays for the losses: ${s4(drop)} = (1 + ${s4(kUp + kDown)})·v²/2g` : ': v²/2g = ' + s4(drop)}.`,
    `v = √(2g × ${s4(drop)}${losses ? ` ÷ ${s4(total)}` : ''}) = ${s4(v)} m/s, and Q = πd²/4 × v = ${s4(q * 1000)} litres a second.`,
    `Surface to crest: p = atmospheric − ρg(crest height + ${kUp > 0 ? `(1 + ${s4(kUp)})·` : ''}v²/2g) = ${kpa(atm)} − ${kpa(rho * G)} × (${s4(crest)} + ${s4((1 + kUp) * head)}) = ${kpa(pCrest)} kPa absolute.`,
    works ? `That is above the vapour pressure of ${kpa(vapour)} kPa, so the liquid stays liquid and the siphon runs.` : `${pCrest < 0 ? 'A liquid cannot have a negative absolute pressure here, so this flow is impossible.' : `That is not above the vapour pressure of ${kpa(vapour)} kPa.`} The liquid boils at the crest, vapour collects there and the flow breaks.`,
    maxCrest > 0 ? `With this outlet, the crest can be at most ${s4(maxCrest)} m above the surface.` : 'With this outlet, no crest above the surface works: the speed alone takes the pressure too low.',
    maxDrop > 0 ? `With this crest, the outlet can be at most ${s4(maxDrop)} m below the surface.` : `With this crest, no outlet works. Even at rest the liquid can rise only ${s4(room)} m.`,
  ];
  return {
    input,
    v,
    q,
    pCrest,
    maxCrest,
    maxDrop,
    works,
    lines,
    answer: works ? `The siphon delivers ${s4(q * 1000)} litres a second at ${s4(v)} m/s. The pressure at the crest is ${kpa(pCrest)} kPa absolute.` : `This siphon does not work. The crest would need ${kpa(pCrest)} kPa absolute, and the liquid boils at ${kpa(vapour)} kPa.`,
  };
}
