/**
 * Simple and compound gear trains of external spur gears. The train is typed as meshing pairs
 * "driver-driven"; the driven gear of one pair shares a shaft with the driver of the next, so
 * "20-40, 40-60" has an idler and "20-60, 15-45" is a compound train. From the input speed and
 * torque: the train value, the speed, direction and torque of every shaft, and the power out with
 * a mesh efficiency. Deterministic, no AI.
 */

export interface GearsInput {
  pairs: [number, number][];
  /** Input shaft speed, rpm (clockwise). */
  speed: number;
  /** Input torque, N·m. */
  torque: number;
  /** Efficiency of each mesh, 0–1. */
  eta: number;
}

export interface GearShaft {
  /** 1 = input shaft. */
  index: number;
  speed: number;
  /** 1 = clockwise, −1 = anticlockwise. */
  dir: 1 | -1;
  torque: number;
  /** Teeth of the gears on this shaft: [driven by the previous pair, driver of the next pair]. */
  gears: (number | null)[];
}

export interface GearsResult {
  input: GearsInput;
  /** Output speed ÷ input speed (always positive; direction is separate). */
  trainValue: number;
  /** Input speed ÷ output speed. */
  ratio: number;
  shafts: GearShaft[];
  powerIn: number;
  powerOut: number;
  /** Shafts whose single gear is both driven and driver (an idler: it changes direction only). */
  idlers: number[];
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showGears = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseGears(pairs: string, speed: string, torque: string, eta: string): { values?: GearsInput; error?: string } {
  const items = pairs
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length === 0) return { error: 'Type each meshing pair as driver-driven teeth, such as 20-40, 15-45.' };
  if (items.length > 5) return { error: 'Use 1 to 5 meshing pairs.' };
  const out: [number, number][] = [];
  for (const item of items) {
    const m = /^(\d+)\s*[-–:]\s*(\d+)$/.exec(item);
    if (!m) return { error: `"${item}" should be two tooth counts joined by a dash, such as 20-40.` };
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (a < 8 || a > 400 || b < 8 || b > 400) return { error: `Use 8 to 400 teeth per gear ("${item}").` };
    out.push([a, b]);
  }
  const n = num(speed, 'the input speed (rpm)', 1, 100000);
  if (n.error) return { error: n.error };
  const t = num(torque, 'the input torque (N·m)', 0, 100000);
  if (t.error) return { error: t.error };
  const e = num(eta, 'the efficiency of each mesh (%)', 50, 100);
  if (e.error) return { error: e.error };
  return { values: { pairs: out, speed: n.value!, torque: t.value!, eta: e.value! / 100 } };
}

export function solveGears(input: GearsInput): GearsResult {
  const { pairs, speed, torque, eta } = input;
  const shafts: GearShaft[] = [{ index: 1, speed, dir: 1, torque, gears: [null, pairs[0]![0]] }];
  pairs.forEach(([a, b], i) => {
    const prev = shafts[i]!;
    const next = pairs[i + 1];
    shafts.push({
      index: i + 2,
      speed: (prev.speed * a) / b,
      dir: prev.dir === 1 ? -1 : 1,
      torque: ((prev.torque * b) / a) * eta,
      gears: [b, next ? next[0] : null],
    });
  });
  const last = shafts.at(-1)!;
  const trainValue = last.speed / speed;
  const ratio = 1 / trainValue;
  const powerIn = (2 * Math.PI * speed * torque) / 60 / 1000;
  const powerOut = (2 * Math.PI * last.speed * last.torque) / 60 / 1000;
  // A gear is an idler when it is both the driven and the driver on its shaft (same gear).
  const idlers = shafts.filter((s) => s.gears[0] !== null && s.gears[0] === s.gears[1]).map((s) => s.index);
  const turn = (d: 1 | -1) => (d === 1 ? 'clockwise' : 'anticlockwise');
  const tv = pairs.map(([a, b]) => `${a}/${b}`).join(' × ');
  const lines = [
    `Train value = product of (driver ÷ driven) = ${tv} = ${s4(trainValue)}, so the speed ratio is ${s4(ratio)} : 1 (${ratio > 1 ? 'a reduction' : ratio < 1 ? 'a step-up' : 'no change'})`,
    `Output speed = ${s4(speed)} × ${s4(trainValue)} = ${s4(last.speed)} rpm`,
    `${pairs.length} external mesh${pairs.length === 1 ? '' : 'es'}: each one reverses the direction, so the output turns ${turn(last.dir)}`,
    idlers.length ? `Shaft${idlers.length === 1 ? '' : 's'} ${idlers.join(', ')} carr${idlers.length === 1 ? 'ies an idler' : 'y idlers'}: ${idlers.length === 1 ? 'it changes' : 'they change'} the direction but not the train value` : 'No idlers: every intermediate shaft carries two different gears (a compound train) or the train is a single mesh',
    `Output torque = ${s4(torque)} ÷ ${s4(trainValue)}${eta < 1 ? ` × ${s4(eta * 100)}%^${pairs.length}` : ''} = ${s4(last.torque)} N·m`,
    `Power in = 2πNT ÷ 60 = ${s4(powerIn)} kW; power out = ${s4(powerOut)} kW${eta < 1 && powerIn > 0 ? ` (${s4((powerOut / powerIn) * 100)}% overall)` : ''}`,
  ];
  const answer = `Output ${s4(last.speed)} rpm ${turn(last.dir)}, ${s4(last.torque)} N·m; speed ratio ${s4(ratio)} : 1.`;
  return { input, trainValue, ratio, shafts, powerIn, powerOut, idlers, lines, answer };
}
