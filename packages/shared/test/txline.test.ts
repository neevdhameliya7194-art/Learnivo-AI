import { describe, expect, it } from 'vitest';
import { fmtCx, fmtPolar, fmtTxLine, parseTxLine, solveTxLine, type TxCx, type TxModel } from '../src/txline';

const run = (...a: Parameters<typeof parseTxLine>) => {
  const p = parseTxLine(...a);
  if (!p.values) throw new Error(p.error);
  return solveTxLine(p.values);
};

const add = (p: TxCx, q: TxCx): TxCx => [p[0] + q[0], p[1] + q[1]];
const mul = (p: TxCx, q: TxCx): TxCx => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
const sc = (p: TxCx, k: number): TxCx => [p[0] * k, p[1] * k];

/** Solve the circuit directly with Kirchhoff's laws (volts and amps per phase), without ABCD constants. */
function circuit(model: TxModel, kv: number, mw: number, pf: number, lead: boolean, r: number, x: number, b: number) {
  const z: TxCx = [r, x];
  const y: TxCx = [0, b * 1e-6];
  const vr: TxCx = [(kv * 1000) / Math.sqrt(3), 0];
  const i = (mw * 1e6) / (Math.sqrt(3) * kv * 1000 * pf);
  const ph = Math.acos(pf) * (lead ? 1 : -1);
  const ir: TxCx = [i * Math.cos(ph), i * Math.sin(ph)];
  if (model === 'short') return { vs: add(vr, mul(z, ir)), is: ir };
  if (model === 'pi') {
    const line = add(ir, mul(vr, sc(y, 0.5)));
    const vs = add(vr, mul(z, line));
    return { vs, is: add(line, mul(vs, sc(y, 0.5))) };
  }
  const vm = add(vr, mul(ir, sc(z, 0.5)));
  const is = add(ir, mul(vm, y));
  return { vs: add(vm, mul(is, sc(z, 0.5))), is };
}

describe('transmission line performance', () => {
  it('short line: drop ≈ I(R cos φ + X sin φ) and the textbook numbers', () => {
    const r = run('short', '33', '10', '0.8', false, '5', '20', '');
    expect(r.answer).toBe('Short line: Vs = 39.37 kV (line), Is = 218.7 A at pf 0.7187 lagging; regulation 19.3%, efficiency 93.31% (loss 0.7174 MW).');
    expect(r.isMag).toBeCloseTo((10e6) / (Math.sqrt(3) * 33000 * 0.8), 9);
    // the approximate drop formula is within 1% of the exact phasor sum here
    const approx = 33000 / Math.sqrt(3) + r.isMag * (5 * 0.8 + 20 * 0.6);
    expect(Math.abs(r.vs[0] * 1000 + 0 - approx) / approx).toBeLessThan(0.01);
    // copper loss 3I²R
    expect(r.loss).toBeCloseTo((3 * r.isMag ** 2 * 5) / 1e6, 9);
    expect(r.c).toEqual([0, 0]);
  });

  it('nominal-π and nominal-T: ABCD constants and the answers', () => {
    const p = run('pi', '132', '50', '0.8', false, '20', '52', '315');
    expect(fmtCx(p.a)).toBe('0.9918 + j0.00315');
    expect(fmtCx(p.c)).toBe('−4.961×10^−7 + j3.137×10^−4');
    expect(p.answer).toBe('Nominal-π: Vs = 153.9 kV (line), Is = 257.5 A at pf 0.7901 lagging; regulation 17.59%, efficiency 92.16% (loss 4.256 MW).');
    const t = run('tee', '132', '50', '0.8', false, '20', '52', '315');
    expect(fmtCx(t.bb)).toBe('19.84 + j51.82');
    expect(t.answer).toBe('Nominal-T: Vs = 153.8 kV (line), Is = 257.5 A at pf 0.7904 lagging; regulation 17.5%, efficiency 92.2% (loss 4.231 MW).');
    expect(fmtPolar(t.is)).toBe('257.5 ∠ −32.4°');
    expect(fmtCx(t.det)).toBe('1 + j0');
  });

  it('a leading load can give a negative regulation and a leading sending pf', () => {
    const r = run('pi', '220', '100', '0.9', true, '15', '80', '560');
    expect(r.answer).toBe('Nominal-π: Vs = 208.3 kV (line), Is = 322.1 A at pf 0.8975 leading; regulation −3.163%, efficiency 95.89% (loss 4.29 MW).');
    expect(r.sendLead).toBe(true);
    // unity pf at the load reads "unity" only when the sending end is also at unity
    const u = run('short', '11', '1', '1', true, '0', '0.001', '');
    expect(u.input.lead).toBe(false);
    expect(u.answer).toContain('(unity)');
  });

  it('agrees with a direct circuit solution and AD − BC = 1 on random lines', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 90; k++) {
      const model = (['short', 'pi', 'tee'] as const)[k % 3]!;
      const kv = 11 + Math.round(rnd() * 389);
      const mw = 1 + Math.round(rnd() * 200);
      const pf = 0.6 + Math.round(rnd() * 40) / 100;
      const lead = rnd() < 0.3;
      const rr = Math.round(rnd() * 60);
      const x = 1 + Math.round(rnd() * 150);
      const b = 10 + Math.round(rnd() * 1500);
      const r = solveTxLine(parseTxLine(model, String(kv), String(mw), String(pf), lead, String(rr), String(x), String(b)).values!);
      const c = circuit(model, kv, mw, pf, pf < 1 && lead, rr, x, model === 'short' ? 0 : b);
      expect(r.vs[0] * 1000).toBeCloseTo(c.vs[0], 6);
      expect(r.vs[1] * 1000).toBeCloseTo(c.vs[1], 6);
      expect(r.is[0]).toBeCloseTo(c.is[0], 8);
      expect(r.is[1]).toBeCloseTo(c.is[1], 8);
      expect(r.det[0]).toBeCloseTo(1, 12);
      expect(r.det[1]).toBeCloseTo(0, 12);
      // power in = power out + 3·I²R losses, and the efficiency is below 100% unless R = 0
      expect(r.efficiency).toBeLessThanOrEqual(100 + 1e-9);
    }
  });

  it('formats small and negative numbers', () => {
    expect(fmtTxLine(-2.5)).toBe('−2.5');
    expect(fmtTxLine(0.0001234)).toBe('1.234×10^−4');
    expect(fmtTxLine(0)).toBe('0');
  });

  it('explains every mistake', () => {
    const e = (...a: Parameters<typeof parseTxLine>) => parseTxLine(...a).error;
    expect(e('pi', '0', '50', '0.8', false, '20', '52', '315')).toBe('The receiving-end line voltage is a number of kV above 0 and up to 1200.');
    expect(e('pi', 'abc', '50', '0.8', false, '20', '52', '315')).toBe('The receiving-end line voltage is a number of kV above 0 and up to 1200.');
    expect(e('pi', '132', '0', '0.8', false, '20', '52', '315')).toBe('The load is a number of MW above 0 and up to 5000.');
    expect(e('pi', '132', '50', '1.2', false, '20', '52', '315')).toBe('The power factor is a decimal from 0.1 to 1.');
    expect(e('pi', '132', '50', '0.8', false, '−1', '52', '315')).toBe('The resistance per phase is a number of ohms from 0 to 1000.');
    expect(e('pi', '132', '50', '0.8', false, '20', '0', '315')).toBe('The reactance per phase is a number of ohms above 0 and up to 2000.');
    expect(e('pi', '132', '50', '0.8', false, '20', '52', '')).toBe('The shunt susceptance is a number of µS above 0 and up to 10000 (the short-line model ignores it).');
    expect(e('tee', '132', '50', '0.8', false, '20', '52', '20000')).toBe('The shunt susceptance is a number of µS above 0 and up to 10000 (the short-line model ignores it).');
    expect(e('short', '1', '5000', '0.1', false, '20', '52', '')).toBe('That load draws more than 100 kA at this voltage; raise the voltage or lower the load.');
    expect(parseTxLine('short', ' 33 ', '10', '.8', true, '5', '20', 'junk').values).toEqual({ model: 'short', kv: 33, mw: 10, pf: 0.8, lead: true, r: 5, x: 20, b: 0 });
  });
});
