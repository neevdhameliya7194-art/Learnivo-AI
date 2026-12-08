/**
 * Projectile motion without air resistance: a body launched with a given speed and angle from a
 * given height. Time of flight, greatest height, range, impact velocity and the path, with the
 * working. Deterministic, no AI.
 */

export interface ProjectileInput {
  /** Launch speed in m/s. */
  speed: number;
  /** Launch angle above the horizontal in degrees (negative = thrown downwards). */
  angle: number;
  /** Launch height above the ground in metres. */
  height: number;
  /** Acceleration due to gravity in m/s². */
  g: number;
}
export interface ProjectileLine {
  id: 'ux' | 'uy' | 'tpeak' | 'hmax' | 'time' | 'range' | 'impact' | 'best';
  text: string;
}
export interface ProjectileResult extends ProjectileInput {
  ux: number;
  uy: number;
  /** Time to the highest point; 0 when thrown level or downwards. */
  tPeak: number;
  /** Greatest height above the ground. */
  hMax: number;
  time: number;
  range: number;
  /** Speed and direction (degrees below the horizontal) when it lands. */
  impactSpeed: number;
  impactAngle: number;
  lines: ProjectileLine[];
  /** The path at eleven equally spaced times. */
  samples: { t: number; x: number; y: number }[];
}

/** Five significant figures, with a proper minus sign. */
export const showSi = (x: number): string => {
  const v = Number(x.toPrecision(5));
  return String(Math.abs(v) < 1e-9 ? 0 : v).replace('-', '−');
};

export function parseProjectile(speedText: string, angleText: string, heightText: string, gText: string): { input?: ProjectileInput; error?: string } {
  const numRe = /^[-−]?(\d+(\.\d+)?|\.\d+)$/;
  const val = (t: string) => Number(t.trim().replace('−', '-'));
  if (!numRe.test(speedText.trim()) || val(speedText) < 0) return { error: 'Type the launch speed in m/s as zero or a positive number, like 20.' };
  if (val(speedText) > 100000) return { error: 'Use a launch speed of at most 100,000 m/s.' };
  if (!numRe.test(angleText.trim()) || val(angleText) < -90 || val(angleText) > 90) return { error: 'Type the launch angle in degrees, from −90 (straight down) to 90 (straight up), like 30.' };
  const h = heightText.trim() === '' ? '0' : heightText;
  if (!numRe.test(h.trim()) || val(h) < 0) return { error: 'Type the launch height in metres as zero or a positive number, like 0 or 45.' };
  if (val(h) > 1e7) return { error: 'Use a launch height of at most 10,000,000 m.' };
  if (!numRe.test(gText.trim()) || val(gText) <= 0) return { error: 'Type g in m/s² as a positive number, like 9.81.' };
  if (val(gText) > 1000) return { error: 'Use a value of g of at most 1000 m/s².' };
  const input = { speed: val(speedText), angle: val(angleText), height: val(h), g: val(gText) };
  if (input.height === 0 && (input.speed === 0 || input.angle <= 0)) return { error: 'From ground level the body must be thrown upwards: give an angle above 0° and a speed above 0, or a launch height.' };
  return { input };
}

export function solveProjectile(input: ProjectileInput): ProjectileResult {
  const { speed, angle, height, g } = input;
  const n = showSi;
  const rad = (angle * Math.PI) / 180;
  // Exact values at the right angles, so that cos 90° is 0 and not 6 × 10⁻¹⁷.
  const ux = Math.abs(angle) === 90 ? 0 : speed * Math.cos(rad);
  const uy = angle === 0 ? 0 : speed * Math.sin(rad);
  const tPeak = uy > 0 ? uy / g : 0;
  const hMax = height + (uy > 0 ? (uy * uy) / (2 * g) : 0);
  const root = Math.sqrt(uy * uy + 2 * g * height);
  const time = (uy + root) / g;
  const range = ux * time;
  const vy = uy - g * time;
  const impactSpeed = Math.hypot(ux, vy);
  const impactAngle = ux === 0 ? 90 : (Math.atan2(-vy, ux) * 180) / Math.PI;
  const lines: ProjectileLine[] = [
    { id: 'ux', text: `Horizontal velocity: ux = u cos θ = ${n(speed)} × cos ${n(angle)}° = ${n(ux)} m/s (it never changes)` },
    { id: 'uy', text: `Initial vertical velocity: uy = u sin θ = ${n(speed)} × sin ${n(angle)}° = ${n(uy)} m/s` },
  ];
  if (uy > 0) {
    lines.push({ id: 'tpeak', text: `Time to the highest point: t = uy/g = ${n(uy)}/${n(g)} = ${n(tPeak)} s` });
    lines.push({ id: 'hmax', text: height > 0 ? `Greatest height: H = h + uy²/(2g) = ${n(height)} + ${n(uy)}²/(2 × ${n(g)}) = ${n(hMax)} m above the ground` : `Greatest height: H = uy²/(2g) = ${n(uy)}²/(2 × ${n(g)}) = ${n(hMax)} m` });
  } else {
    lines.push({ id: 'hmax', text: `It is not thrown upwards, so the greatest height is the launch height, ${n(height)} m.` });
  }
  lines.push({
    id: 'time',
    text: height > 0 ? `Time of flight: solve h + uy·t − ½g·t² = 0, so T = (uy + √(uy² + 2gh))/g = (${n(uy)} + √(${n(uy * uy)} + ${n(2 * g * height)}))/${n(g)} = ${n(time)} s` : `Time of flight: T = 2uy/g = 2 × ${n(uy)}/${n(g)} = ${n(time)} s`,
  });
  lines.push({ id: 'range', text: `Range: R = ux × T = ${n(ux)} × ${n(time)} = ${n(range)} m` });
  lines.push({
    id: 'impact',
    text: `It lands with vertical velocity uy − gT = ${n(vy)} m/s, so its speed is √(${n(ux)}² + ${n(Math.abs(vy))}²) = ${n(impactSpeed)} m/s, ${ux === 0 ? 'straight down' : `at ${n(impactAngle)}° below the horizontal`}`,
  });
  if (height === 0) {
    lines.push({
      id: 'best',
      text: `On level ground R = u² sin 2θ/g = ${n(speed)}² × sin ${n(2 * angle)}°/${n(g)} = ${n((speed * speed * Math.sin(2 * rad)) / g)} m. The greatest range for this speed is u²/g = ${n((speed * speed) / g)} m, at 45°${angle === 45 ? ', which is this angle.' : angle === 90 ? '; thrown straight up, it comes back to where it started.' : `; ${n(90 - angle)}° gives the same range as ${n(angle)}°.`}`,
    });
  }
  const samples = Array.from({ length: 11 }, (_, i) => {
    const t = (time * i) / 10;
    const y = i === 10 ? 0 : height + uy * t - 0.5 * g * t * t;
    return { t, x: ux * t, y };
  });
  return { ...input, ux, uy, tPeak, hMax, time, range, impactSpeed, impactAngle, lines, samples };
}
