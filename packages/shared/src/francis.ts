/**
 * Francis turbine (inward-flow reaction turbine): velocity triangles of the runner.
 *   u₁ = πD₁N/60, u₂ = πD₂N/60          rim speeds at inlet (outer) and outlet (inner)
 *   Vf₁ = Q/(πD₁B₁)                     velocity of flow, kept constant through the runner
 *   Vw₁ = Vf₁/tan α,  V₁ = Vf₁/sin α    α = guide vane angle
 *   tan θ = Vf₁/(Vw₁ − u₁)              runner blade angle at inlet
 *   tan φ = Vf₂/u₂                      blade angle at outlet for radial discharge (Vw₂ = 0)
 *   head taken by the runner = Vw₁u₁/g,  hydraulic efficiency = Vw₁u₁/(gH)
 *   runner power = ρQ·Vw₁u₁,  specific speed Ns = N√P/H^(5/4) with P in kW
 * Deterministic, no AI.
 */

export const FRANCIS_G = 9.81;

export const FRANCIS_LIMITS = { minHead: 1, maxHead: 1000, minRpm: 10, maxRpm: 3000, minDia: 0.1, maxDia: 10, minWidth: 0.01, maxWidth: 5, minFlow: 0.001, maxFlow: 1000, minAngle: 5, maxAngle: 80 } as const;

export interface FrancisInput {
  /** Net head, m. */
  head: number;
  rpm: number;
  /** Outer (inlet) diameter of the runner, m. */
  outer: number;
  /** Inner (outlet) diameter of the runner, m. */
  inner: number;
  /** Width of the runner at inlet, m. */
  width: number;
  /** Flow, m³/s. */
  flow: number;
  /** Guide vane angle α, degrees from the tangent. */
  guide: number;
}

export interface FrancisResult {
  input: FrancisInput;
  u1: number;
  u2: number;
  /** Velocity of flow (radial), the same at inlet and outlet. */
  vf: number;
  /** Whirl velocity at inlet. */
  vw1: number;
  /** Absolute velocity at inlet. */
  v1: number;
  /** Relative velocity at inlet and outlet. */
  vr1: number;
  vr2: number;
  /** Runner blade angle at inlet, degrees; above 90 when the rim outruns the whirl. */
  theta: number;
  /** Runner blade angle at outlet, degrees. */
  phi: number;
  /** Width at outlet that keeps the velocity of flow constant, m. */
  outletWidth: number;
  /** Head taken by the runner, m. */
  eulerHead: number;
  /** Velocity head thrown away at the outlet, m. */
  exitHead: number;
  /** Head lost in friction and shock, m. */
  lostHead: number;
  /** Hydraulic efficiency, 0 to 1. */
  hydraulic: number;
  /** Runner power, kW. */
  power: number;
  /** Specific speed N√P/H^(5/4), P in kW. */
  specific: number;
  /** u₁/√(2gH) and Vf/√(2gH). */
  speedRatio: number;
  flowRatio: number;
  steps: string[];
  answer: string;
}

/** Rounding noise removed. */
function tidy(v: number): number {
  const r = Number(v.toFixed(9));
  return r === 0 ? 0 : r;
}

/** 4 significant figures with a proper minus sign. */
export function francisShow(v: number): string {
  const t = tidy(v);
  const n = Number.isInteger(t) ? t : Number(t.toPrecision(4));
  return String(n).replace('-', '−');
}

const NUMBER = /^(\d+\.?\d*|\.\d+)$/;

function read(text: string, lo: number, hi: number): number | undefined {
  const t = text.trim();
  if (!NUMBER.test(t)) return undefined;
  const v = Number(t);
  return v >= lo && v <= hi ? v : undefined;
}

/** The three heads that must fit inside the net head: runner, exit velocity, and what is left for losses. */
function heads(i: FrancisInput): { euler: number; exit: number } {
  const u1 = (Math.PI * i.outer * i.rpm) / 60;
  const vf = i.flow / (Math.PI * i.outer * i.width);
  const vw1 = vf / Math.tan((i.guide * Math.PI) / 180);
  return { euler: (vw1 * u1) / FRANCIS_G, exit: (vf * vf) / (2 * FRANCIS_G) };
}

export function parseFrancis(t: Record<keyof FrancisInput, string>): { values?: FrancisInput; error?: string } {
  const L = FRANCIS_LIMITS;
  const head = read(t.head, L.minHead, L.maxHead);
  if (head === undefined) return { error: `Type a net head from ${L.minHead} to ${L.maxHead} m.` };
  const rpm = read(t.rpm, L.minRpm, L.maxRpm);
  if (rpm === undefined) return { error: `Type a speed from ${L.minRpm} to ${L.maxRpm} rpm.` };
  const outer = read(t.outer, L.minDia, L.maxDia);
  if (outer === undefined) return { error: `Type an outer (inlet) diameter from ${L.minDia} to ${L.maxDia} m.` };
  const inner = read(t.inner, 0, L.maxDia);
  if (inner === undefined || !(inner > 0) || !(inner < outer)) return { error: `Type an inner (outlet) diameter above 0 and smaller than the outer diameter of ${francisShow(outer)} m: the water flows inward.` };
  const width = read(t.width, L.minWidth, L.maxWidth);
  if (width === undefined) return { error: `Type a runner width at inlet from ${L.minWidth} to ${L.maxWidth} m.` };
  const flow = read(t.flow, L.minFlow, L.maxFlow);
  if (flow === undefined) return { error: `Type a flow from ${L.minFlow} to ${L.maxFlow} m³/s.` };
  const guide = read(t.guide, L.minAngle, L.maxAngle);
  if (guide === undefined) return { error: `Type a guide vane angle from ${L.minAngle}° to ${L.maxAngle}°.` };
  const values: FrancisInput = { head, rpm, outer, inner, width, flow, guide };
  const h = heads(values);
  if (h.euler + h.exit > head + 1e-9) return { error: `With these values the runner would take ${francisShow(h.euler)} m and the water would leave with ${francisShow(h.exit)} m of velocity head: more than the ${francisShow(head)} m available. Lower the speed or the flow, or open the guide vanes (a larger angle).` };
  return { values };
}

/** Where the specific speed puts the machine. */
export function francisClass(ns: number): string {
  if (ns < 60) return 'below the usual Francis range of 60 to 300, where a Pelton wheel suits better';
  if (ns <= 300) return 'inside the usual Francis range of 60 to 300';
  return 'above the usual Francis range of 60 to 300, where a Kaplan or propeller turbine suits better';
}

export function solveFrancis(input: FrancisInput): FrancisResult {
  const { head, rpm, outer, inner, width, flow, guide } = input;
  const show = francisShow;
  const rad = (guide * Math.PI) / 180;
  const u1 = (Math.PI * outer * rpm) / 60;
  const u2 = (Math.PI * inner * rpm) / 60;
  const vf = flow / (Math.PI * outer * width);
  const vw1 = vf / Math.tan(rad);
  const v1 = vf / Math.sin(rad);
  const gap = tidy(vw1 - u1);
  const vr1 = Math.hypot(vf, gap);
  const theta = gap > 0 ? (Math.atan(vf / gap) * 180) / Math.PI : gap < 0 ? 180 - (Math.atan(vf / -gap) * 180) / Math.PI : 90;
  const phi = (Math.atan(vf / u2) * 180) / Math.PI;
  const vr2 = Math.hypot(vf, u2);
  const outletWidth = (width * outer) / inner;
  const eulerHead = (vw1 * u1) / FRANCIS_G;
  const exitHead = (vf * vf) / (2 * FRANCIS_G);
  const lostHead = tidy(head - eulerHead - exitHead);
  const hydraulic = eulerHead / head;
  const power = flow * vw1 * u1; // ρ = 1000 kg/m³, so ρQ·Vw₁u₁ in W equals this in kW
  const specific = (rpm * Math.sqrt(power)) / Math.pow(head, 1.25);
  const spout = Math.sqrt(2 * FRANCIS_G * head);
  const lean =
    gap > 0
      ? `The whirl is faster than the rim, so tan θ = Vf₁/(Vw₁ − u₁) = ${show(vf)}/${show(gap)} and θ = ${show(theta)}°.`
      : gap < 0
        ? `The rim is faster than the whirl, so the blade leans forward: θ = 180° − tan⁻¹(Vf₁/(u₁ − Vw₁)) = 180° − tan⁻¹(${show(vf)}/${show(-gap)}) = ${show(theta)}°.`
        : 'The whirl equals the rim speed, so the water meets the blade radially: θ = 90°.';
  const steps = [
    `Rim speeds: u₁ = πD₁N/60 = π × ${show(outer)} × ${show(rpm)}/60 = ${show(u1)} m/s at inlet and u₂ = πD₂N/60 = ${show(u2)} m/s at outlet.`,
    `Velocity of flow: Vf₁ = Q/(πD₁B₁) = ${show(flow)}/(π × ${show(outer)} × ${show(width)}) = ${show(vf)} m/s, kept the same at outlet.`,
    `Guide vanes at α = ${show(guide)}°: whirl Vw₁ = Vf₁/tan α = ${show(vw1)} m/s and absolute velocity V₁ = Vf₁/sin α = ${show(v1)} m/s.`,
    `Blade angle at inlet. ${lean} Relative velocity Vr₁ = ${show(vr1)} m/s.`,
    `Outlet with radial discharge (Vw₂ = 0): tan φ = Vf₂/u₂ = ${show(vf)}/${show(u2)}, φ = ${show(phi)}°, Vr₂ = ${show(vr2)} m/s. Outlet width for the same Vf: B₂ = B₁D₁/D₂ = ${show(outletWidth)} m.`,
    `Head taken by the runner = Vw₁u₁/g = ${show(vw1)} × ${show(u1)}/9.81 = ${show(eulerHead)} m; hydraulic efficiency = ${show(eulerHead)}/${show(head)} = ${show(hydraulic * 100)}%.`,
    `Runner power = ρQ·Vw₁u₁ = ${show(power)} kW; specific speed Ns = N√P/H^(5/4) = ${show(specific)}.`,
    `Where the rest of the head goes: ${show(exitHead)} m leaves as velocity head V₂²/2g and ${show(lostHead)} m is lost in friction and shock.`,
  ];
  const answer = `The rim runs at u₁ = ${show(u1)} m/s and the water enters at V₁ = ${show(v1)} m/s, with a whirl of ${show(vw1)} m/s and a velocity of flow of ${show(vf)} m/s. The runner blades need θ = ${show(theta)}° at inlet and φ = ${show(phi)}° at outlet. The runner takes ${show(eulerHead)} m of the ${show(head)} m head: hydraulic efficiency ${show(hydraulic * 100)}%, runner power ${show(power)} kW. The specific speed is ${show(specific)}, ${francisClass(specific)}.`;
  return { input, u1, u2, vf, vw1, v1, vr1, vr2, theta, phi, outletWidth, eulerHead, exitHead, lostHead, hydraulic, power, specific, speedRatio: u1 / spout, flowRatio: vf / spout, steps, answer };
}
