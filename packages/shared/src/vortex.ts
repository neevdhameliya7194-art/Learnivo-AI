/**
 * Forced vortex: an open cylinder of liquid spun about its own axis. The surface becomes a
 * paraboloid; liquid may spill over the rim and the floor may run dry in the middle.
 * Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export const VORTEX_G = 9.81;

export interface VortexInput {
  /** Radius and height of the cylinder, and depth of the liquid at rest, metres. */
  radius: number;
  height: number;
  depth: number;
  rpm: number;
  /** Density, kg/m³. */
  rho: number;
}

export interface VortexResult {
  input: VortexInput;
  omega: number;
  /** Height from the lowest point of the full paraboloid up to the liquid's edge at the wall. */
  rise: number;
  /** Height of the paraboloid's lowest point above the floor; negative when it lies below the floor. */
  bottom: number;
  /** Liquid height at the wall. */
  wall: number;
  /** Radius of the dry circle on the floor, 0 when the floor is covered. */
  dry: number;
  /** Liquid lost over the rim, m³, and what was there at the start. */
  spilled: number;
  volume: number;
  /** Speeds in rev/min at which liquid first spills, and at which the floor first shows. */
  spillRpm: number;
  dryRpm: number;
  /** Gauge pressure on the floor at the axis and at the wall, Pa. */
  axisPressure: number;
  wallPressure: number;
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const cm = (m: number) => `${s4(m * 100)} cm`;

/** Height of the liquid surface at radius r; 0 on dry floor. */
export function vortexSurface(res: Pick<VortexResult, 'bottom' | 'omega'>, r: number): number {
  return Math.max(0, res.bottom + (res.omega * r) ** 2 / (2 * VORTEX_G));
}

export function parseVortex(f: { radius: string; height: string; depth: string; rpm: string; rho: string }): { values?: VortexInput; error?: string } {
  const [radius, height, depth, rpm, rho] = [f.radius, f.height, f.depth, f.rpm, f.rho].map((t) => Number(t.trim() || NaN)) as [number, number, number, number, number];
  if (!(radius >= 1 && radius <= 200)) return { error: 'The radius must be 1 to 200 cm.' };
  if (!(height >= 1 && height <= 500)) return { error: 'The height must be 1 to 500 cm.' };
  if (!(depth > 0 && depth <= height)) return { error: 'The depth at rest must be above 0 and at most the height of the cylinder.' };
  if (!(rpm >= 0 && rpm <= 3000)) return { error: 'The speed must be 0 to 3000 rev/min.' };
  if (!(rho >= 500 && rho <= 14000)) return { error: 'The density must be 500 to 14000 kg/m³.' };
  return { values: { radius: radius / 100, height: height / 100, depth: depth / 100, rpm, rho } };
}

export function solveVortex(input: VortexInput): VortexResult {
  const { radius: R, height: H, depth: h, rpm, rho } = input;
  const g = VORTEX_G;
  const omega = (rpm * 2 * Math.PI) / 60;
  const area = Math.PI * R * R;
  const volume = area * h;
  const rise = (omega * R) ** 2 / (2 * g);
  // Wall height if nothing spilled: the mean depth stays h while the floor is covered.
  const free = rise <= 2 * h ? h + rise / 2 : Math.sqrt(2 * h * rise);
  const spills = free > H * (1 + 1e-12);
  const wall = spills ? H : free;
  const bottom = wall - rise;
  // Liquid that a paraboloid ending at this wall height can hold.
  const kept = bottom >= 0 ? area * (wall - rise / 2) : (area * wall * wall) / (2 * rise);
  const spilled = spills ? Math.max(0, volume - kept) : 0;
  const dry = bottom < 0 ? R * Math.sqrt(-bottom / rise) : 0;
  const speed = (height: number) => (Math.sqrt(2 * g * height) / R / (2 * Math.PI)) * 60;
  // Spilling starts at rise = 2(H − h) with the floor covered, else at rise = H²/(2h).
  const spillRpm = speed(H - h <= h ? 2 * (H - h) : (H * H) / (2 * h));
  // The floor shows at rise = 2h when nothing has spilled, else when the paraboloid is as tall as the cylinder.
  const dryRpm = speed(H - h >= h ? 2 * h : H);
  const axisPressure = rho * g * Math.max(0, bottom);
  const wallPressure = rho * g * wall;
  const litres = (v: number) => `${s4(v * 1000)} litres`;
  const lines = [
    `ω = 2π × ${s4(rpm)} ÷ 60 = ${s4(omega)} rad/s.`,
    `Height of the paraboloid: ω²R² ÷ 2g = ${cm(rise)}.`,
    rpm === 0
      ? 'At rest the surface is flat.'
      : spills
        ? `Without a rim the edge would climb to ${cm(free)}, above the ${cm(H)} wall. So liquid spills until the edge is level with the rim.`
        : bottom >= 0
          ? `Nothing spills. A paraboloid fills half of its cylinder, so the edge rises by half of this, ${cm(rise / 2)}, and the centre sinks by the same.`
          : `Nothing spills, but the centre would lie below the floor. The same liquid then forms a ring: edge height = √(2 × depth × paraboloid height) = ${cm(wall)}.`,
    `At the wall the liquid stands ${cm(wall)} high. ${bottom >= 0 ? `At the centre it is ${cm(bottom)} deep.` : `The floor is dry out to a radius of ${cm(dry)}.`}`,
    spills ? `Spilled: ${litres(spilled)} of ${litres(volume)}.` : `All ${litres(volume)} stay in the cylinder.`,
    `Pressure on the floor above the air: ${s4(axisPressure / 1000)} kPa at the centre and ${s4(wallPressure / 1000)} kPa at the wall.`,
    `Speeding up from rest, liquid first spills ${H === h ? 'at once, because the cylinder is full' : `at ${s4(spillRpm)} rev/min`}, and the floor first shows at ${s4(dryRpm)} rev/min.`,
  ];
  return {
    input,
    omega,
    rise,
    bottom,
    wall,
    dry,
    spilled,
    volume,
    spillRpm,
    dryRpm,
    axisPressure,
    wallPressure,
    lines,
    answer: rpm === 0 ? `At rest the liquid is ${cm(h)} deep everywhere.` : `The liquid stands ${cm(wall)} high at the wall and ${bottom >= 0 ? `${cm(bottom)} at the centre` : `leaves a dry circle of radius ${cm(dry)}`}. ${spills ? `${litres(spilled)} spilled.` : 'Nothing spills.'}`,
  };
}
