/**
 * Centroid and second moment of area of a composite section built from rectangles (T, I, L,
 * channel and box sections), by the parallel axis theorem:
 *   x̄ = Σ A·x / Σ A,  ȳ = Σ A·y / Σ A,
 *   Ixx = Σ (b·h³/12 + A·(y − ȳ)²),  Iyy = Σ (h·b³/12 + A·(x − x̄)²),  Ixy = Σ A·(x − x̄)(y − ȳ),
 * then the radii of gyration, the section moduli Z = Ixx / y_max and the principal moments
 * I1,2 = (Ixx + Iyy)/2 ± √(((Ixx − Iyy)/2)² + Ixy²). Each rectangle is "b h x y": width, height and
 * its bottom-left corner. Rectangles may touch but not overlap. Units: mm. Deterministic, no AI.
 */

export const INERTIA_LIMITS = { maxRects: 6, maxSize: 10000 } as const;

export interface InertiaRect {
  b: number;
  h: number;
  x: number;
  y: number;
}

export interface InertiaInput {
  rects: InertiaRect[];
}

export interface InertiaRow {
  index: number;
  area: number;
  /** Centroid of this rectangle. */
  cx: number;
  cy: number;
  /** b·h³/12 and h·b³/12 about the rectangle's own centroid. */
  ownXX: number;
  ownYY: number;
  /** Distances from the section centroid. */
  dy: number;
  dx: number;
  /** Parallel-axis terms A·dy² and A·dx². */
  shiftXX: number;
  shiftYY: number;
  note: string;
}

export interface InertiaResult {
  input: InertiaInput;
  rows: InertiaRow[];
  area: number;
  xBar: number;
  yBar: number;
  ixx: number;
  iyy: number;
  ixy: number;
  kx: number;
  ky: number;
  /** Distances from the centroid to the top and bottom fibres, and Z = Ixx / distance. */
  yTop: number;
  yBottom: number;
  zTop: number;
  zBottom: number;
  i1: number;
  i2: number;
  /** Angle of the axis of I1 from the x axis, in degrees, in (−90, 90]; null when Ixy = 0 and Ixx = Iyy. */
  theta: number | null;
  lines: string[];
  answer: string;
}

const sig = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) ? 0 : v).toString().replace('-', '−');
};

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

/** 4 significant figures, as "3.142 × 10⁶" for large or tiny values. */
export function inertiaFmt(x: number): string {
  const r = Math.abs(Number(x.toPrecision(4)));
  if (r === 0 || (r >= 0.01 && r < 1e5)) return sig(x);
  const e = Math.floor(Math.log10(Math.abs(x)));
  let m = Number((x / 10 ** e).toPrecision(4));
  let k = e;
  if (Math.abs(m) >= 10) {
    m /= 10;
    k += 1;
  }
  return `${sig(m)} × 10${String(k)
    .split('')
    .map((d) => SUP[d])
    .join('')}`;
}

export function parseInertia(rectsText: string): { values?: InertiaInput; error?: string } {
  const parts = rectsText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type each rectangle as "b h x y" (width, height, bottom-left corner), separated by semicolons, such as 20 80 40 0; 100 20 0 80.' };
  if (parts.length > INERTIA_LIMITS.maxRects) return { error: `Use at most ${INERTIA_LIMITS.maxRects} rectangles.` };
  const rects: InertiaRect[] = [];
  for (const [i, p] of parts.entries()) {
    const nums = p.split(/[\s,]+/).filter(Boolean);
    if (nums.length !== 4) return { error: `Rectangle ${i + 1} ("${p}") needs four numbers: width b, height h and the corner x, y.` };
    const [b, h, x, y] = nums.map(Number) as [number, number, number, number];
    if (![b, h, x, y].every(Number.isFinite)) return { error: `Rectangle ${i + 1}: all four values must be numbers.` };
    if (b <= 0 || h <= 0) return { error: `Rectangle ${i + 1}: the width and height must be more than 0.` };
    if (x < 0 || y < 0) return { error: `Rectangle ${i + 1}: put the corner at x ≥ 0 and y ≥ 0 (measure from the bottom-left of the section).` };
    if (Math.max(b, h, x + b, y + h) > INERTIA_LIMITS.maxSize) return { error: `Rectangle ${i + 1}: keep the section within ${INERTIA_LIMITS.maxSize} mm.` };
    rects.push({ b, h, x, y });
  }
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i]!;
      const c = rects[j]!;
      const ox = Math.min(a.x + a.b, c.x + c.b) - Math.max(a.x, c.x);
      const oy = Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y);
      if (ox > 1e-9 && oy > 1e-9) return { error: `Rectangles ${i + 1} and ${j + 1} overlap. Split the section so the pieces only touch.` };
    }
  }
  return { values: { rects } };
}

export function solveInertia(input: InertiaInput): InertiaResult {
  const { rects } = input;
  const area = rects.reduce((s, r) => s + r.b * r.h, 0);
  const xBar = rects.reduce((s, r) => s + r.b * r.h * (r.x + r.b / 2), 0) / area;
  const yBar = rects.reduce((s, r) => s + r.b * r.h * (r.y + r.h / 2), 0) / area;
  const rows: InertiaRow[] = rects.map((r, i) => {
    const a = r.b * r.h;
    const cx = r.x + r.b / 2;
    const cy = r.y + r.h / 2;
    const ownXX = (r.b * r.h ** 3) / 12;
    const ownYY = (r.h * r.b ** 3) / 12;
    const dy = cy - yBar;
    const dx = cx - xBar;
    const shiftXX = a * dy * dy;
    const shiftYY = a * dx * dx;
    const note = `Rectangle ${i + 1}, ${sig(r.b)} × ${sig(r.h)}: A = ${inertiaFmt(a)} mm², centroid (${sig(cx)}, ${sig(cy)}), dy = ${sig(dy)} mm, so Ixx part = b·h³/12 + A·dy² = ${inertiaFmt(ownXX)} + ${inertiaFmt(shiftXX)} = ${inertiaFmt(ownXX + shiftXX)} mm⁴.`;
    return { index: i, area: a, cx, cy, ownXX, ownYY, dy, dx, shiftXX, shiftYY, note };
  });
  const ixx = rows.reduce((s, r) => s + r.ownXX + r.shiftXX, 0);
  const iyy = rows.reduce((s, r) => s + r.ownYY + r.shiftYY, 0);
  const rawIxy = rows.reduce((s, r) => s + r.area * r.dx * r.dy, 0);
  const scale = Math.max(ixx, iyy);
  const ixy = Math.abs(rawIxy) < scale * 1e-12 ? 0 : rawIxy;
  const top = Math.max(...rects.map((r) => r.y + r.h));
  const bottom = Math.min(...rects.map((r) => r.y));
  const yTop = top - yBar;
  const yBottom = yBar - bottom;
  const avg = (ixx + iyy) / 2;
  const rad = Math.sqrt(((ixx - iyy) / 2) ** 2 + ixy ** 2);
  const i1 = avg + rad;
  const i2 = avg - rad;
  // I(θ) = Ixx cos²θ + Iyy sin²θ − 2·Ixy sinθ cosθ is largest at θ = ½·atan2(−2Ixy, Ixx − Iyy).
  let theta: number | null = rad < scale * 1e-12 ? null : (0.5 * Math.atan2(-2 * ixy, ixx - iyy) * 180) / Math.PI;
  if (theta !== null && theta <= -90 + 1e-9) theta += 180;
  if (theta !== null && Math.abs(theta) < 1e-9) theta = 0;
  const kx = Math.sqrt(ixx / area);
  const ky = Math.sqrt(iyy / area);
  const zTop = ixx / yTop;
  const zBottom = ixx / yBottom;
  const lines = [
    `Area A = Σ b·h = ${inertiaFmt(area)} mm².`,
    `Centroid: x̄ = Σ A·x / Σ A = ${sig(xBar)} mm, ȳ = Σ A·y / Σ A = ${sig(yBar)} mm from the bottom-left corner.`,
    `Ixx = Σ (b·h³/12 + A·dy²) = ${inertiaFmt(ixx)} mm⁴ about the horizontal axis through the centroid.`,
    `Iyy = Σ (h·b³/12 + A·dx²) = ${inertiaFmt(iyy)} mm⁴ about the vertical axis through the centroid.`,
    `Ixy = Σ A·dx·dy = ${inertiaFmt(ixy)} mm⁴${ixy === 0 ? ' (zero: x and y are already principal axes)' : ''}.`,
    `Radii of gyration: kx = √(Ixx/A) = ${sig(kx)} mm, ky = √(Iyy/A) = ${sig(ky)} mm.`,
    `Section modulus: top fibre ${sig(yTop)} mm away, Z = Ixx/y = ${inertiaFmt(zTop)} mm³; bottom fibre ${sig(yBottom)} mm away, Z = ${inertiaFmt(zBottom)} mm³.`,
    theta === null
      ? `Principal moments: I1 = I2 = ${inertiaFmt(i1)} mm⁴; every axis through the centroid is principal.`
      : `Principal moments: I1 = ${inertiaFmt(i1)} mm⁴ at ${sig(theta)}° from the x axis, I2 = ${inertiaFmt(i2)} mm⁴ at right angles to it.`,
  ];
  const answer = `Centroid at (${sig(xBar)}, ${sig(yBar)}) mm; Ixx = ${inertiaFmt(ixx)} mm⁴ and Iyy = ${inertiaFmt(iyy)} mm⁴ about it.`;
  return { input, rows, area, xBar, yBar, ixx, iyy, ixy, kx, ky, yTop, yBottom, zTop, zBottom, i1, i2, theta, lines, answer };
}
