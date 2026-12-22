/**
 * A sun–planet–ring epicyclic gear train. Willis: (N_sun − N_arm)/(N_ring − N_arm) = −T_ring/T_sun.
 * Two of the three speeds are given and the third is found, with the table of motions, the planet's
 * speed, the torques and whether equally spaced planets can be fitted. Deterministic, no AI.
 */

export const EPICYCLIC_LIMITS = { minSun: 10, maxRing: 300, minPlanet: 8, maxPlanets: 8, maxSpeed: 20000, maxTorque: 100000 } as const;

export type EpicyclicMember = 'sun' | 'ring' | 'arm';

export interface EpicyclicInput {
  sun: number;
  ring: number;
  planets: number;
  find: EpicyclicMember;
  /** Speeds in rpm; the entry for `find` is ignored. Positive is one way round, negative the other. */
  speeds: Record<EpicyclicMember, number>;
  /** Torque applied to the sun, N·m. */
  sunTorque: number;
}

export interface EpicyclicResult {
  input: EpicyclicInput;
  planet: number;
  speeds: Record<EpicyclicMember, number>;
  planetSpeed: number;
  torques: Record<EpicyclicMember, number>;
  /** Power fed in (+) or taken out (−) at each member, in watts. */
  powers: Record<EpicyclicMember, number>;
  /** Input speed ÷ output speed, when one member is held and the output moves. */
  ratio: number | null;
  assembles: boolean;
  clears: boolean;
  /** Table of motions: rows of [label, arm, sun, planet, ring]. */
  table: string[][];
  lines: string[];
  answer: string;
}

export const showEpicyclic = (x: number) => {
  const r = Number(x.toPrecision(4));
  return (Math.abs(r) < 1e-9 ? '0' : String(r)).replace('-', '−');
};

export const EPICYCLIC_NAMES: Record<EpicyclicMember, string> = { sun: 'sun', ring: 'ring', arm: 'arm' };

export function parseEpicyclic(
  sunText: string,
  ringText: string,
  planetsText: string,
  find: EpicyclicMember,
  speedText: Record<EpicyclicMember, string>,
  torqueText: string,
): { values?: EpicyclicInput; error?: string } {
  const num = (t: string) => (t.trim() === '' ? NaN : Number(t.trim().replace(/−/g, '-')));
  const sun = num(sunText);
  const ring = num(ringText);
  if (!Number.isInteger(sun) || sun < EPICYCLIC_LIMITS.minSun) return { error: `The sun needs a whole number of teeth, at least ${EPICYCLIC_LIMITS.minSun}.` };
  if (!Number.isInteger(ring) || ring > EPICYCLIC_LIMITS.maxRing) return { error: `The ring needs a whole number of teeth, at most ${EPICYCLIC_LIMITS.maxRing}.` };
  if (ring < sun + 2 * EPICYCLIC_LIMITS.minPlanet) return { error: `The ring is too small: a planet of at least ${EPICYCLIC_LIMITS.minPlanet} teeth must fit, so the ring needs ${sun + 2 * EPICYCLIC_LIMITS.minPlanet} teeth or more.` };
  if ((ring - sun) % 2) return { error: 'Ring teeth minus sun teeth must be even, because the planet has half of that difference.' };
  const planets = num(planetsText);
  if (!Number.isInteger(planets) || planets < 1 || planets > EPICYCLIC_LIMITS.maxPlanets) return { error: `Use 1 to ${EPICYCLIC_LIMITS.maxPlanets} planets.` };
  const speeds: Record<EpicyclicMember, number> = { sun: 0, ring: 0, arm: 0 };
  for (const m of ['sun', 'ring', 'arm'] as const) {
    if (m === find) continue;
    const v = num(speedText[m]);
    if (!Number.isFinite(v) || Math.abs(v) > EPICYCLIC_LIMITS.maxSpeed) return { error: `The ${m} speed must be a number from −${EPICYCLIC_LIMITS.maxSpeed} to ${EPICYCLIC_LIMITS.maxSpeed} rpm.` };
    speeds[m] = v;
  }
  if (!speeds.sun && !speeds.ring && !speeds.arm) return { error: 'Both given speeds are 0, so nothing turns. Make one of them different from 0.' };
  const sunTorque = num(torqueText);
  if (!Number.isFinite(sunTorque) || Math.abs(sunTorque) > EPICYCLIC_LIMITS.maxTorque) return { error: `The torque on the sun must be a number up to ${EPICYCLIC_LIMITS.maxTorque} N·m.` };
  return { values: { sun, ring, planets, find, speeds, sunTorque } };
}

export function solveEpicyclic(input: EpicyclicInput): EpicyclicResult {
  const { sun: S, ring: R, planets, find } = input;
  const P = (R - S) / 2;
  const n = { ...input.speeds };
  // S·N_sun + R·N_ring = (S + R)·N_arm
  if (find === 'arm') n.arm = (S * n.sun + R * n.ring) / (S + R);
  else if (find === 'sun') n.sun = ((S + R) * n.arm - R * n.ring) / S;
  else n.ring = ((S + R) * n.arm - S * n.sun) / R;
  if (Math.abs(n[find]) < 1e-9) n[find] = 0;
  const x = n.sun - n.arm;
  const planetSpeed = n.arm - (x * S) / P;
  const torques = { sun: input.sunTorque, ring: (input.sunTorque * R) / S, arm: (-input.sunTorque * (S + R)) / S };
  const omega = (rpm: number) => (rpm * 2 * Math.PI) / 60;
  const powers = { sun: torques.sun * omega(n.sun), ring: torques.ring * omega(n.ring), arm: torques.arm * omega(n.arm) };
  const assembles = (S + R) % planets === 0;
  // Neighbouring planet centres must be further apart than one outside diameter (P + 2 modules).
  const clears = planets < 2 || (S + P) * Math.sin(Math.PI / planets) > P + 2;

  const given = (['sun', 'ring', 'arm'] as const).filter((m) => m !== find);
  const held = given.find((m) => n[m] === 0);
  const driver = held ? given.find((m) => m !== held)! : null;
  const ratio = driver && n[find] !== 0 ? n[driver] / n[find] : null;
  const f = showEpicyclic;
  const table = [
    ['Arm held, sun turned', '0', f(x), f((-x * S) / P), f((-x * S) / R)],
    ['Turn everything', f(n.arm), f(n.arm), f(n.arm), f(n.arm)],
    ['Add', f(n.arm), f(n.sun), f(planetSpeed), f(n.ring)],
  ];
  const out = n[find];
  let answer: string;
  if (out === 0) answer = `The ${find} stands still with these two speeds.`;
  else if (driver && ratio !== null) {
    const size = Math.abs(ratio);
    const way = ratio > 0 ? 'the same way as' : 'the opposite way to';
    const kind = Math.abs(size - 1) < 1e-9 ? 'at the same speed' : size > 1 ? `a reduction of ${f(size)} to 1` : `a speed-up of 1 to ${f(1 / size)}`;
    answer = `With the ${held} held, the ${find} turns at ${f(out)} rpm, ${way} the ${driver}: ${kind}.`;
  } else answer = `The ${find} turns at ${f(out)} rpm.`;
  const power = (m: EpicyclicMember) => `${m} ${f(powers[m])} W`;
  return {
    input,
    planet: P,
    speeds: n,
    planetSpeed,
    torques,
    powers,
    ratio,
    assembles,
    clears,
    table,
    lines: [
      `Planet teeth = (${R} − ${S})/2 = ${P}. Willis: (N_sun − N_arm)/(N_ring − N_arm) = −${R}/${S} = ${f(-R / S)}.`,
      `Each planet turns at ${f(planetSpeed)} rpm seen from outside, and ${f(planetSpeed - n.arm)} rpm on its own pin.`,
      `Torques applied from outside: sun ${f(torques.sun)}, ring ${f(torques.ring)}, arm ${f(torques.arm)} N·m; they add up to 0.`,
      `Power in (+) and out (−): ${power('sun')}, ${power('ring')}, ${power('arm')}. Without friction these add up to 0.`,
      !assembles
        ? `${planets} equally spaced planets cannot be fitted: (${S} + ${R})/${planets} is not a whole number.`
        : !clears
          ? `${planets} planets would touch each other: there is no room between their tips.`
          : `${planets === 1 ? 'One planet fits' : `${planets} equally spaced planets fit`}: (${S} + ${R})/${planets} = ${(S + R) / planets} is a whole number${planets === 1 ? '' : ' and their tips clear'}.`,
    ],
    answer,
  };
}
