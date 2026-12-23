import { describe, expect, it } from 'vitest';
import { AMPCLASS_KINDS, ampClassShow, parseAmpClass, solveAmpClass, type AmpClassKind } from '../src/ampclass';

const run = (...a: Parameters<typeof parseAmpClass>) => {
  const p = parseAmpClass(...a);
  if (!p.values) throw new Error(p.error);
  return solveAmpClass(p.values);
};

/** Average the instantaneous powers over one cycle, without the closed-form formulas. */
function brute(kind: AmpClassKind, vcc: number, rl: number, vp: number) {
  const n = 20000;
  let supply = 0;
  let load = 0;
  let device = 0;
  for (let i = 0; i < n; i++) {
    const v = vp * Math.sin((2 * Math.PI * (i + 0.5)) / n);
    if (kind === 'pushpull') {
      const ic = Math.abs(v) / rl;
      supply += vcc * ic;
      load += (v * v) / rl;
      device += (vcc - Math.abs(v)) * ic;
    } else {
      const vq = kind === 'series' ? vcc / 2 : vcc;
      const icq = vq / rl;
      const ic = icq + v / rl;
      supply += vcc * ic;
      load += (v * v) / rl;
      device += (vq - v) * ic;
    }
  }
  return { pdc: supply / n, pout: load / n, pd: device / n };
}

describe('Class A and B power amplifiers', () => {
  it('class B push-pull at full swing reaches π/4', () => {
    const r = run('pushpull', '12', '8', '12');
    expect(r.pout).toBeCloseTo(9, 10);
    expect(r.pdc).toBeCloseTo(288 / (8 * Math.PI), 10);
    expect(r.eff).toBeCloseTo(Math.PI / 4, 10);
    expect(r.vpWorst).toBeCloseTo(24 / Math.PI, 10);
    expect(r.pdWorst).toBeCloseTo((2 * 144) / (Math.PI * Math.PI * 8), 10);
    expect(r.answer).toBe('Class B push-pull: Pout = 9 W from Pdc = 11.46 W, so η = 78.54% (at most 78.54% at full swing). Now the two transistors dissipate 2.459 W; most, 3.648 W, at Vp = 2Vcc/π = 7.639 V.');
  });

  it('class B at half swing has half the efficiency', () => {
    const r = run('pushpull', '12', '8', '6');
    expect(r.eff).toBeCloseTo(Math.PI / 8, 10);
    expect(r.pout).toBeCloseTo(2.25, 10);
  });

  it('series-fed class A: 25% at most, transistor hottest with no signal', () => {
    const r = run('series', '20', '20', '10');
    expect(r.icq).toBeCloseTo(0.5, 10);
    expect(r.pdc).toBeCloseTo(10, 10);
    expect(r.pout).toBeCloseTo(2.5, 10);
    expect(r.eff).toBeCloseTo(0.25, 10);
    expect(r.pd).toBeCloseTo(2.5, 10);
    expect(r.pdWorst).toBeCloseTo(5, 10);
    expect(r.answer).toBe('Class A, series-fed: Pout = 2.5 W from Pdc = 10 W, so η = 25% (at most 25% at full swing). Now the transistor dissipates 2.5 W; most, 5 W, with no signal.');
  });

  it('transformer-coupled class A: 50% at most', () => {
    const r = run('transformer', '10', '8', '10');
    expect(r.pdc).toBeCloseTo(12.5, 10);
    expect(r.pout).toBeCloseTo(6.25, 10);
    expect(r.eff).toBeCloseTo(0.5, 10);
    expect(r.icq).toBeCloseTo(1.25, 10);
    expect(r.ip).toBeCloseTo(1.25, 10);
  });

  it('agrees with averaging the instantaneous powers over a cycle', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const kind = AMPCLASS_KINDS[t % 3]!.id;
      const vcc = 5 + Math.round(rnd() * 40);
      const rl = 2 + Math.round(rnd() * 30);
      const top = kind === 'series' ? vcc / 2 : vcc;
      const vp = Math.round(rnd() * top * 100) / 100;
      const r = solveAmpClass({ kind, vcc, rl, vp });
      const b = brute(kind, vcc, rl, vp);
      expect(r.pdc).toBeCloseTo(b.pdc, 4);
      expect(r.pout).toBeCloseTo(b.pout, 4);
      // Series-fed: part of Pdc heats the load resistor as DC, so the transistor gets less than Pdc − Pout.
      expect(r.pd).toBeCloseTo(b.pd, 4);
      expect(r.eff).toBeLessThanOrEqual(AMPCLASS_KINDS.find((k) => k.id === kind)!.max + 1e-12);
      // The worst dissipation really is the largest over the swing.
      expect(Math.max(...r.curve.map((c) => c.pd))).toBeLessThanOrEqual(r.pdWorst + 1e-9);
    }
  });

  it('no signal: no output and no class B supply power', () => {
    const r = run('pushpull', '15', '4', '0');
    expect(r.pout).toBe(0);
    expect(r.pdc).toBe(0);
    expect(r.eff).toBe(0);
    expect(ampClassShow(-0.5)).toBe('−0.5');
  });

  it('gives a friendly message for each mistake', () => {
    expect(parseAmpClass('c', '12', '8', '1').error).toBe('Choose class A series-fed, class A transformer-coupled or class B push-pull.');
    expect(parseAmpClass('series', '', '8', '1').error).toBe('The supply Vcc is from 1 to 1000 V.');
    expect(parseAmpClass('series', '0.5', '8', '1').error).toBe('The supply Vcc is from 1 to 1000 V.');
    expect(parseAmpClass('series', '12', 'x', '1').error).toBe('The load RL is from 0.1 to 100000 Ω.');
    expect(parseAmpClass('series', '12', '8', '-1').error).toBe('The peak output voltage Vp must be a number, 0 or more.');
    expect(parseAmpClass('series', '12', '8', '7').error).toBe('The peak output can be at most 6 V here (Vcc/2); more would clip.');
    expect(parseAmpClass('pushpull', '12', '8', '13').error).toBe('The peak output can be at most 12 V here (Vcc); more would clip.');
  });
});
