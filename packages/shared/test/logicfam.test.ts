import { describe, expect, it } from 'vitest';
import { LOGIC_FAMILIES, logicFamFields, parseLogicFam, solveLogicFam, type LogicFamFields } from '../src/logicfam';

const fam = (id: string) => LOGIC_FAMILIES.find((f) => f.id === id)!;
const run = (f: LogicFamFields) => {
  const p = parseLogicFam(f);
  if (!p.values) throw new Error(p.error);
  return solveLogicFam(p.values);
};
const pair = (a: string, b: string) => run(logicFamFields(fam(a), fam(b)));

describe('TTL and CMOS logic families', () => {
  it('74LS driving 74LS: the textbook 0.3 V margin, fan-out 20, 2 mW and 19 pJ', () => {
    const r = pair('74LS', '74LS');
    expect(r).toMatchObject({ nmh: 0.7, nml: 0.3, nm: 0.3, compatible: true, fanHigh: 20, fanLow: 20, fanOut: 20, power: 2, tpd: 9.5, pdp: 19 });
    expect(r.answer).toBe('Noise margins: high 2.7 − 2 = 0.7 V, low 0.8 − 0.5 = 0.3 V, so up to 0.3 V of noise is tolerated. Fan-out: high 0.4 / 0.02 = 20, low 8 / 0.4 = 20, so one output drives 20 inputs. Each gate takes 2 mW on average with a 9.5 ns delay, a power-delay product of 19 pJ.');
  });

  it('standard TTL: 0.4 V margins, fan-out 10, 10 mW and 90 pJ', () => {
    expect(pair('74', '74')).toMatchObject({ nmh: 0.4, nml: 0.4, fanOut: 10, power: 10, tpd: 9, pdp: 90 });
  });

  it('74LS cannot drive 74HC (high margin negative) but can drive 74HCT', () => {
    const bad = pair('74LS', '74HC');
    expect(bad.compatible).toBe(false);
    expect(bad.nmh).toBe(-0.8);
    expect(bad.answer).toContain('Not compatible: the high margin 2.7 − 3.5 = −0.8 V is negative, so the input may misread the output; an interface such as a pull-up resistor or level shifter is needed.');
    expect(bad.fanOut).toBe(400);
    const good = pair('74LS', '74HCT');
    expect(good).toMatchObject({ compatible: true, nmh: 0.7, nml: 0.3 });
  });

  it('74HC driving 74LS: the low side limits the fan-out to 10', () => {
    expect(pair('74HC', '74LS')).toMatchObject({ nmh: 1.84, nml: 0.47, fanHigh: 200, fanLow: 10, fanOut: 10, compatible: true });
  });

  it('both margins negative, a fan-out that is not a whole number, and a fan-out of 0', () => {
    const base = logicFamFields(fam('74LS'), fam('74LS'));
    const both = run({ ...base, voh: '1.8', vol: '1' });
    expect(both.answer).toContain('Not compatible: the high margin 1.8 − 2 = −0.2 V and the low margin 0.8 − 1 = −0.2 V are negative');
    const floor = run({ ...base, ioh: '0.4', iih: '0.03' });
    expect(floor.fanHigh).toBe(13);
    expect(floor.answer).toContain('high ⌊0.4 / 0.03⌋ = 13, low 8 / 0.4 = 20, so one output drives 13 inputs.');
    const none = run({ ...base, iol: '0.3' });
    expect(none.fanOut).toBe(0);
    expect(none.answer).toContain('so the output cannot drive even one input.');
    const one = run({ ...base, iol: '0.5' });
    expect(one.answer).toContain('so one output drives 1 input.');
    expect(run({ ...base, voh: '2', vil: '0.5' }).answer).toContain('so up to 0 V of noise is tolerated.');
  });

  it('agrees with a direct check on random families', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const d = (lo: number, hi: number, step: number) => Math.round((lo + rnd() * (hi - lo)) / step) * step;
    for (let t = 0; t < 200; t++) {
      const vcc = d(3, 5, 0.1);
      const vol = d(0, 1, 0.01);
      const voh = Math.round((vol + 0.5 + rnd() * (vcc - vol - 0.5)) * 100) / 100;
      const vil = d(0.2, 1.5, 0.01);
      const vih = Math.min(vcc, Math.round((vil + 0.2 + rnd() * 2) * 100) / 100);
      const iih = d(0.001, 0.1, 0.001) || 0.001;
      const iil = d(0.01, 2, 0.01) || 0.01;
      const ioh = d(0.1, 10, 0.1) || 0.1;
      const iol = d(0.1, 20, 0.1) || 0.1;
      const f: LogicFamFields = { voh: String(voh), vol: String(vol), ioh: String(ioh), iol: String(iol), vih: String(vih), vil: String(vil), iih: String(iih), iil: String(iil), vcc: String(vcc), icch: '1', iccl: '2', tplh: '4', tphl: '6' };
      const r = run(f);
      // Fan-out by counting how many inputs fit within the output current.
      let n = 0;
      while ((n + 1) * iih <= ioh + 1e-9 && (n + 1) * iil <= iol + 1e-9) n++;
      expect(r.fanOut).toBe(n);
      expect(r.compatible).toBe(voh >= vih - 1e-9 && vol <= vil + 1e-9);
      expect(r.nm).toBeCloseTo(Math.min(voh - vih, vil - vol), 9);
      expect(r.power).toBeCloseTo(vcc * 1.5, 9);
      expect(r.pdp).toBeCloseTo(vcc * 1.5 * 5, 9);
    }
  });

  it('clear mistakes', () => {
    const base = logicFamFields(fam('74LS'), fam('74LS'));
    expect(parseLogicFam({ ...base, vcc: '0.5' }).error).toBe('The supply voltage VCC is a number from 1 to 20 V.');
    expect(parseLogicFam({ ...base, voh: '6' }).error).toBe('VOH (high output) is a number of volts from 0 to the supply, 5 V.');
    expect(parseLogicFam({ ...base, vol: 'x' }).error).toBe('VOL (low output) is a number of volts from 0 to the supply, 5 V.');
    expect(parseLogicFam({ ...base, vih: '-1' }).error).toBe('VIH (high input) is a number of volts from 0 to the supply, 5 V.');
    expect(parseLogicFam({ ...base, vil: '' }).error).toBe('VIL (low input) is a number of volts from 0 to the supply, 5 V.');
    expect(parseLogicFam({ ...base, ioh: '0' }).error).toBe('IOH (current a high output can source) is a current in mA, more than 0 and at most 100.');
    expect(parseLogicFam({ ...base, iol: '200' }).error).toBe('IOL (current a low output can sink) is a current in mA, more than 0 and at most 100.');
    expect(parseLogicFam({ ...base, iih: '0' }).error).toBe('IIH (current into a high input) is a current in mA, more than 0 and at most 100.');
    expect(parseLogicFam({ ...base, iil: 'a' }).error).toBe('IIL (current out of a low input) is a current in mA, more than 0 and at most 100.');
    expect(parseLogicFam({ ...base, icch: '101' }).error).toBe('ICCH (supply current with the output high) is a current in mA from 0 to 100.');
    expect(parseLogicFam({ ...base, iccl: '-2' }).error).toBe('ICCL (supply current with the output low) is a current in mA from 0 to 100.');
    expect(parseLogicFam({ ...base, tplh: '2000' }).error).toBe('tPLH (low-to-high delay) is a time in ns from 0 to 1000.');
    expect(parseLogicFam({ ...base, tphl: '' }).error).toBe('tPHL (high-to-low delay) is a time in ns from 0 to 1000.');
    expect(parseLogicFam({ ...base, vol: '2.7' }).error).toBe('VOL must be lower than VOH: a low output sits below a high one.');
    expect(parseLogicFam({ ...base, vil: '2' }).error).toBe('VIL must be lower than VIH: between them is the input region that is neither low nor high.');
    expect(parseLogicFam({ ...base, vol: '.5', iih: '0.020' }).values).toBeTruthy();
  });
});
