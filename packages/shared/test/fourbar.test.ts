import { describe, expect, it } from 'vitest';
import { fourbarPose, parseFourbar, solveFourbar, type FourbarCircuit } from '../src/fourbar';

const run = (a: string, b: string, c: string, d: string, t: string, w: string, circuit: FourbarCircuit = 'open') => {
  const p = parseFourbar(a, b, c, d, t, w, circuit);
  if (!p.values) throw new Error(p.error);
  return solveFourbar(p.values);
};

let seed = 97;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;

describe('Four-bar linkage', () => {
  it('textbook crank-rocker 40, 120, 80, 100 at θ2 = 60°', () => {
    const r = run('40', '120', '80', '100', '60', '10');
    expect(r.kind).toBe('crank-rocker');
    expect(r.grashof).toBe(true);
    expect([r.sl, r.pq]).toEqual([160, 180]);
    expect(r.answer).toBe('Crank-rocker; at θ2 = 60°: θ3 = 18.38°, θ4 = 64.94°, μ = 46.57°.');
    expect(r.lines[2]).toBe('At θ2 = 60°: A = (20, 34.64), B = (133.9, 72.47) on the open circuit, so θ3 = 18.38° and θ4 = 64.94°');
    expect(r.lines[4]).toBe('With ω2 = 10 rad/s: ω3 = aω2 sin(θ4 − θ2) ÷ (b sin(θ3 − θ4)) = −0.3956 rad/s, ω4 = aω2 sin(θ2 − θ3) ÷ (c sin(θ4 − θ3)) = 4.573 rad/s');
    // Toggle positions worked by hand: O2B = 160 gives B = (146, 65.45), O2B = 80 gives B = (50, 62.45).
    expect(r.rocker!.theta4Min).toBeCloseTo((Math.atan2(Math.sqrt(160 ** 2 - 146 ** 2), 46) * 180) / Math.PI, 9);
    expect(r.rocker!.theta4Max).toBeCloseTo((Math.atan2(Math.sqrt(80 ** 2 - 50 ** 2), -50) * 180) / Math.PI, 9);
    expect(r.lines.at(-1)).toBe('The rocker swings from θ4 = 54.9° to 128.7° (73.78°), at crank angles 24.15° and −128.7°; time ratio = 1.356');
    // Transmission angle extremes at θ2 = 0 and 180: AO4 = 60 and 140.
    expect(r.muRange[0]).toBeCloseTo((Math.acos((120 ** 2 + 80 ** 2 - 60 ** 2) / (2 * 120 * 80)) * 180) / Math.PI, 9);
  });

  it('the crossed circuit mirrors the open one', () => {
    const o = run('40', '120', '80', '100', '60', '10');
    const x = run('40', '120', '80', '100', '−60', '10', 'crossed');
    expect(x.pose!.theta4).toBeCloseTo(-o.pose!.theta4, 9);
    expect(x.pose!.mu).toBeCloseTo(o.pose!.mu, 9);
    expect(x.rocker!.swing).toBeCloseTo(o.rocker!.swing, 9);
  });

  it('classifies every Grashof and non-Grashof case', () => {
    expect(run('100', '60', '90', '30', '45', '5').kind).toBe('double-crank');
    expect(run('60', '20', '80', '70', '80', '2').kind).toBe('double-rocker');
    expect(run('80', '120', '40', '100', '80', '2').kind).toBe('rocker-crank');
    const t = run('60', '90', '70', '120', '90', '2');
    expect(t.kind).toBe('triple-rocker');
    expect(t.grashof).toBe(false);
    const cp = run('100', '120', '90', '70', '30', '2');
    expect(cp.changePoint).toBe(true);
    expect(cp.lines[0]).toContain('change-point');
    const dr = run('60', '20', '80', '70', '30', '2');
    expect(dr.pose).toBeNull();
    expect(dr.answer).toBe('Grashof double-rocker; the links cannot be joined at θ2 = 30°.');
    expect(dr.lines[2]).toBe('The crank can only reach 54.31° ≤ |θ2| ≤ 100.3°, where the coupler and output can still meet');
  });

  it('random linkages: loop closure, velocities by finite differences, full-turn checks by sweeping', () => {
    for (let k = 0; k < 300; k++) {
      const [a, b, c, d] = [0, 0, 0, 0].map(() => 10 + Math.round(rnd() * 190)) as [number, number, number, number];
      const longest = Math.max(a, b, c, d);
      if (longest >= a + b + c + d - longest) continue;
      const circuit: FourbarCircuit = rnd() < 0.5 ? 'open' : 'crossed';
      const t2 = Math.round(rnd() * 360 - 180);
      const r = solveFourbar({ a, b, c, d, theta2: t2, omega2: 3, circuit });
      // Brute force: can the crank reach every angle?
      let all = true;
      let margin = Infinity;
      for (let t = 0; t < 360; t += 0.5) {
        const e = Math.hypot(d - a * Math.cos((t * Math.PI) / 180), a * Math.sin((t * Math.PI) / 180));
        margin = Math.min(margin, Math.abs(e - (b + c)), Math.abs(e - Math.abs(b - c)));
        if (!fourbarPose(a, b, c, d, t, circuit)) all = false;
      }
      if (margin > 0.5) expect(r.inputTurnsFully).toBe(all);
      expect(r.outputTurnsFully).toBe(solveFourbar({ a: c, b, c: a, d, theta2: 0, omega2: 1, circuit }).inputTurnsFully);
      if (!r.pose) continue;
      const { A, B } = r.pose;
      expect(Math.hypot(B[0] - A[0], B[1] - A[1])).toBeCloseTo(b, 6);
      expect(Math.hypot(B[0] - d, B[1])).toBeCloseTo(c, 6);
      const h = 1e-5;
      const p1 = fourbarPose(a, b, c, d, t2 + h, circuit);
      const p0 = fourbarPose(a, b, c, d, t2 - h, circuit);
      if (p1 && p0 && r.omega4 !== null && Math.abs(Math.sin(((r.pose.mu) * Math.PI) / 180)) > 0.05) {
        const dt = (2 * h * Math.PI) / 180 / 3; // seconds for the crank to turn 2h degrees at 3 rad/s
        expect(r.omega4).toBeCloseTo(((wrap(p1.theta4 - p0.theta4) * Math.PI) / 180) / dt, 3);
        expect(r.omega3!).toBeCloseTo(((wrap(p1.theta3 - p0.theta3) * Math.PI) / 180) / dt, 3);
      }
    }
  });

  it('crank-rocker swing and time ratio match a sweep of the crank', () => {
    let checked = 0;
    for (let k = 0; k < 400 && checked < 60; k++) {
      const [a, b, c, d] = [0, 0, 0, 0].map(() => 10 + Math.round(rnd() * 190)) as [number, number, number, number];
      const circuit: FourbarCircuit = rnd() < 0.5 ? 'open' : 'crossed';
      const r = solveFourbar({ a, b, c, d, theta2: 0, omega2: 1, circuit });
      if (r.kind !== 'crank-rocker' || r.muRange[0] < 3) continue;
      checked++;
      const ref = r.rocker!.theta4Min;
      let lo = Infinity;
      let hi = -Infinity;
      let tLo = 0;
      let tHi = 0;
      for (let t = 0; t < 360; t += 0.01) {
        const rel = wrap(fourbarPose(a, b, c, d, t, circuit)!.theta4 - ref);
        if (rel < lo) [lo, tLo] = [rel, t];
        if (rel > hi) [hi, tHi] = [rel, t];
      }
      expect(hi - lo).toBeCloseTo(r.rocker!.swing, 2);
      const fwd = (((tHi - tLo) % 360) + 360) % 360;
      expect(Math.max(fwd, 360 - fwd) / Math.min(fwd, 360 - fwd)).toBeCloseTo(r.rocker!.timeRatio, 2);
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('a toggle position leaves the velocities undefined', () => {
    // a = 40, d = 100: at θ2 = 180° AO4 = 140 = b + c, so the coupler and output line up.
    const r = run('40', '60', '80', '100', '180', '1');
    expect(r.pose!.mu).toBeCloseTo(180, 6);
    expect(r.omega4).toBeNull();
    expect(r.lines).toContain('The coupler and output are in line (a toggle position): the output momentarily cannot be driven, so ω3 and ω4 are undefined here');
  });

  it('clear mistakes', () => {
    expect(parseFourbar('', '1', '1', '1', '0', '1', 'open').error).toBe('Enter the crank a (mm) as a number.');
    expect(parseFourbar('10', '0', '1', '1', '0', '1', 'open').error).toBe('Keep the coupler b (mm) between 1 and 10000.');
    expect(parseFourbar('10', '10', 'x', '1', '0', '1', 'open').error).toBe('Enter the output link c (mm) as a number.');
    expect(parseFourbar('10', '10', '10', '20000', '0', '1', 'open').error).toBe('Keep the frame d (mm) between 1 and 10000.');
    expect(parseFourbar('10', '10', '10', '40', '0', '1', 'open').error).toBe('The longest link must be shorter than the other three together, or the linkage cannot close.');
    expect(parseFourbar('10', '10', '10', '10', '400', '1', 'open').error).toBe('Keep the crank angle θ2 (degrees) between −360 and 360.');
    expect(parseFourbar('10', '10', '10', '10', '0', 'fast', 'open').error).toBe('Enter the crank speed ω2 (rad/s) as a number.');
  });
});
