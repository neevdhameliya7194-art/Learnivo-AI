/**
 * Centrifugal pump: the outlet velocity triangle of an impeller with radial entry, Euler's head
 * Vw2·u2/g, manometric and overall efficiency, power, the least speed at which the pump starts to
 * deliver against its manometric head, and the specific speed. Water (ρ = 1000 kg/m³, g = 9.81 m/s²),
 * vane thickness and slip neglected. Deterministic, no AI.
 */

export interface CpumpInput {
  /** Speed, rpm. */
  rpm: number;
  /** Impeller outer and inner diameters, mm. */
  d2: number;
  d1: number;
  /** Impeller width at the outlet, mm. */
  b2: number;
  /** Vane angle at the outlet, degrees, measured from the tangent (backward vanes < 90°, radial = 90°). */
  phi: number;
  /** Discharge, litres per second. */
  q: number;
  /** Manometric head, m. */
  hm: number;
  /** Overall efficiency, %. */
  eta0: number;
}

export interface CpumpResult {
  input: CpumpInput;
  /** Blade speed at the outlet and inlet, m/s. */
  u2: number;
  u1: number;
  /** Flow velocity, whirl velocity, absolute and relative velocity at the outlet, m/s. */
  vf2: number;
  vw2: number;
  v2: number;
  vr2: number;
  /** Angle of the absolute velocity at the outlet to the tangent, degrees. */
  alpha2: number;
  /** Euler head Vw2·u2/g, m. */
  euler: number;
  /** Manometric efficiency, %. */
  etaMano: number;
  /** Power given to the water by the impeller, water power ρgQHm and shaft power, kW. */
  impellerPower: number;
  waterPower: number;
  shaftPower: number;
  /** Centrifugal head (u2² − u1²)/2g at the running speed, m, and the least starting speed, rpm. */
  centrifugalHead: number;
  nMin: number;
  /** Specific speed N√Q/Hm^(3/4) with Q in m³/s. */
  ns: number;
  lines: string[];
  answer: string;
}

const G = 9.81;
const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showCpump = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseCpump(rpm: string, d2: string, d1: string, b2: string, phi: string, q: string, hm: string, eta0: string): { values?: CpumpInput; error?: string } {
  const fields: [string, string, number, number][] = [
    [rpm, 'the speed (rpm)', 50, 20000],
    [d2, 'the outer diameter (mm)', 20, 5000],
    [d1, 'the inner diameter (mm)', 5, 5000],
    [b2, 'the outlet width (mm)', 1, 1000],
    [phi, 'the outlet vane angle (degrees)', 5, 175],
    [q, 'the discharge (L/s)', 0.01, 100000],
    [hm, 'the manometric head (m)', 0.1, 2000],
    [eta0, 'the overall efficiency (%)', 1, 100],
  ];
  const vals: number[] = [];
  for (const [text, what, lo, hi] of fields) {
    const r = num(text, what, lo, hi);
    if (r.error) return { error: r.error };
    vals.push(r.value!);
  }
  const [n, a, b, w, f, qq, h, e] = vals as [number, number, number, number, number, number, number, number];
  if (b >= a) return { error: 'The inner diameter must be smaller than the outer diameter.' };
  const values = { rpm: n, d2: a, d1: b, b2: w, phi: f, q: qq, hm: h, eta0: e };
  const r = solveCpump(values);
  if (r.vw2 <= 0) return { error: `With this flow the vane angle is too flat: Vw2 = u2 − Vf2/tan φ = ${s4(r.vw2)} m/s is not positive. Raise the angle, the width or the speed.` };
  if (r.etaMano > 100 + 1e-9) return { error: `The manometric head is more than Euler's head Vw2·u2/g = ${s4(r.euler)} m, which no pump can give. Lower the head or raise the speed.` };
  if (e > r.etaMano + 1e-9) return { error: `The overall efficiency cannot be more than the manometric efficiency (${s4(r.etaMano)}%).` };
  return { values };
}

export function solveCpump(input: CpumpInput): CpumpResult {
  const { rpm, d2, d1, b2, phi, q, hm, eta0 } = input;
  const D2 = d2 / 1000;
  const D1 = d1 / 1000;
  const Q = q / 1000;
  const u2 = (Math.PI * D2 * rpm) / 60;
  const u1 = (Math.PI * D1 * rpm) / 60;
  const vf2 = Q / (Math.PI * D2 * (b2 / 1000));
  const tanPhi = Math.tan((phi * Math.PI) / 180);
  const vw2 = Math.abs(phi - 90) < 1e-12 ? u2 : u2 - vf2 / tanPhi;
  const v2 = Math.hypot(vw2, vf2);
  const vr2 = Math.hypot(u2 - vw2, vf2);
  const alpha2 = (Math.atan2(vf2, vw2) * 180) / Math.PI;
  const euler = (vw2 * u2) / G;
  const etaMano = (100 * hm) / euler;
  const impellerPower = (1000 * G * Q * euler) / 1000;
  const waterPower = (1000 * G * Q * hm) / 1000;
  const shaftPower = waterPower / (eta0 / 100);
  const centrifugalHead = (u2 * u2 - u1 * u1) / (2 * G);
  const nMin = (60 / Math.PI) * Math.sqrt((2 * G * hm) / (D2 * D2 - D1 * D1));
  const ns = (rpm * Math.sqrt(Q)) / hm ** 0.75;
  const kind = phi < 90 ? 'backward-curved' : phi > 90 ? 'forward-curved' : 'radial';
  const lines = [
    `Blade speed at the outlet u2 = πD2N/60 = π × ${s4(D2)} × ${s4(rpm)}/60 = ${s4(u2)} m/s (at the inlet u1 = ${s4(u1)} m/s)`,
    `Flow velocity at the outlet Vf2 = Q/(πD2·b2) = ${s4(Q)}/(π × ${s4(D2)} × ${s4(b2 / 1000)}) = ${s4(vf2)} m/s`,
    phi === 90
      ? `Radial vanes (φ = 90°): the whirl velocity Vw2 = u2 = ${s4(vw2)} m/s`
      : `${kind[0]!.toUpperCase()}${kind.slice(1)} vanes at φ = ${s4(phi)}°: whirl velocity Vw2 = u2 − Vf2/tan φ = ${s4(u2)} − ${s4(vf2)}/${s4(tanPhi)} = ${s4(vw2)} m/s`,
    `Outlet triangle: absolute velocity V2 = ${s4(v2)} m/s at ${s4(alpha2)}° to the tangent, relative velocity Vr2 = ${s4(vr2)} m/s`,
    `Radial entry (Vw1 = 0), so Euler's head = Vw2·u2/g = ${s4(vw2)} × ${s4(u2)}/9.81 = ${s4(euler)} m`,
    `Manometric efficiency = g·Hm/(Vw2·u2) = ${s4(hm)}/${s4(euler)} = ${s4(etaMano)}%`,
    `Power given to the water by the impeller ρgQ·Vw2u2/g = ${s4(impellerPower)} kW; water power ρgQHm = ${s4(waterPower)} kW; shaft power at η₀ = ${s4(eta0)}%: ${s4(shaftPower)} kW`,
    nMin <= rpm
      ? `Least starting speed: (u2² − u1²)/2g = Hm gives N = (60/π)√(2gHm/(D2² − D1²)) = ${s4(nMin)} rpm, below the running speed: at ${s4(rpm)} rpm the centrifugal head ${s4(centrifugalHead)} m can lift the water at start`
      : `Least starting speed: (u2² − u1²)/2g = Hm gives N = (60/π)√(2gHm/(D2² − D1²)) = ${s4(nMin)} rpm, above the running speed: at ${s4(rpm)} rpm the centrifugal head is only ${s4(centrifugalHead)} m, so the pump will not start delivering against ${s4(hm)} m`,
    `Specific speed Ns = N√Q/Hm^(3/4) = ${s4(rpm)} × √${s4(Q)}/${s4(hm)}^0.75 = ${s4(ns)} (${ns < 30 ? 'slow, radial-flow impeller' : ns < 80 ? 'medium-speed radial-flow impeller' : ns < 160 ? 'fast, mixed-flow impeller' : 'axial-flow range'})`,
  ];
  const answer = `Vw2 = ${s4(vw2)} m/s, Euler head ${s4(euler)} m, manometric efficiency ${s4(etaMano)}%, shaft power ${s4(shaftPower)} kW.`;
  return { input, u2, u1, vf2, vw2, v2, vr2, alpha2, euler, etaMano, impellerPower, waterPower, shaftPower, centrifugalHead, nMin, ns, lines, answer };
}
