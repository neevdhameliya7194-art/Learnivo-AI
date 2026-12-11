import { describe, expect, it } from 'vitest';
import { parseGears, solveGears } from '../src/gears';

const run = (...a: Parameters<typeof parseGears>) => {
  const p = parseGears(...a);
  if (!p.values) throw new Error(p.error);
  return solveGears(p.values);
};

describe('Gear trains', () => {
  it('textbook compound train: 20-60 then 15-45 at 1500 rpm', () => {
    const r = run('20-60, 15-45', '1500', '10', '100');
    expect(r.trainValue).toBeCloseTo(1 / 9, 12);
    expect(r.shafts.map((x) => [x.speed, x.dir])).toEqual([
      [1500, 1],
      [500, -1],
      [1500 / 9, 1],
    ]);
    expect(r.shafts[2]!.torque).toBeCloseTo(90, 10);
    expect(r.answer).toBe('Output 166.7 rpm clockwise, 90 N·m; speed ratio 9 : 1.');
    expect(r.lines[0]).toBe('Train value = product of (driver ÷ driven) = 20/60 × 15/45 = 0.1111, so the speed ratio is 9 : 1 (a reduction)');
  });

  it('an idler changes direction but not the ratio', () => {
    const r = run('20-40, 40-60', '900', '5', '100');
    expect(r.idlers).toEqual([2]);
    expect(r.shafts.at(-1)!.speed).toBeCloseTo(300, 10);
    expect(r.trainValue).toBeCloseTo(20 / 60, 12);
    expect(r.shafts.at(-1)!.dir).toBe(1);
    expect(run('20-60', '900', '5', '100').shafts.at(-1)!.dir).toBe(-1);
    expect(r.lines[3]).toBe('Shaft 2 carries an idler: it changes the direction but not the train value');
  });

  it('power is conserved at 100% and falls by η per mesh, on random trains', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const k = 1 + Math.floor(rnd() * 5);
      const pairs = Array.from({ length: k }, () => `${8 + Math.floor(rnd() * 100)}-${8 + Math.floor(rnd() * 100)}`).join(', ');
      const eta = 50 + Math.floor(rnd() * 51);
      const r = run(pairs, String(100 + Math.floor(rnd() * 3000)), String(1 + Math.floor(rnd() * 200)), String(eta));
      expect(r.powerOut / r.powerIn).toBeCloseTo((eta / 100) ** k, 9);
      // Speed of each shaft against teeth: N_in × T_driver = N_out × T_driven for every mesh.
      r.input.pairs.forEach(([a, b], i) => expect(r.shafts[i]!.speed * a).toBeCloseTo(r.shafts[i + 1]!.speed * b, 6));
      expect(r.shafts.at(-1)!.dir).toBe(k % 2 === 0 ? 1 : -1);
      expect(r.ratio * r.trainValue).toBeCloseTo(1, 12);
    }
  });

  it('a step-up train and lossy meshes', () => {
    const r = run('60-20', '100', '30', '95');
    expect(r.lines[0]).toContain('(a step-up)');
    expect(r.shafts[1]!.torque).toBeCloseTo(9.5, 10);
    expect(r.lines[5]).toBe('Power in = 2πNT ÷ 60 = 0.3142 kW; power out = 0.2985 kW (95% overall)');
  });

  it('clear mistakes', () => {
    expect(parseGears('', '1', '1', '100').error).toBe('Type each meshing pair as driver-driven teeth, such as 20-40, 15-45.');
    expect(parseGears('20-40,20-40,20-40,20-40,20-40,20-40', '1', '1', '100').error).toBe('Use 1 to 5 meshing pairs.');
    expect(parseGears('20 40', '1', '1', '100').error).toBe('"20 40" should be two tooth counts joined by a dash, such as 20-40.');
    expect(parseGears('5-40', '1', '1', '100').error).toBe('Use 8 to 400 teeth per gear ("5-40").');
    expect(parseGears('20-40', '0', '1', '100').error).toBe('Keep the input speed (rpm) between 1 and 100000.');
    expect(parseGears('20-40', '10', 'x', '100').error).toBe('Enter the input torque (N·m) as a number.');
    expect(parseGears('20-40', '10', '1', '40').error).toBe('Keep the efficiency of each mesh (%) between 50 and 100.');
  });
});
