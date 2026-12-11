import { describe, expect, it } from 'vitest';
import { parseAddrMode, solveAddrMode, type AddrModeId } from '../src/addrmode';

const MEM = '399: 450, 400: 700, 500: 800, 600: 900, 702: 325, 800: 300';
const run = (mode: string, a = '500', pc = '202', r1 = '400', xr = '100', mem = MEM) => {
  const p = parseAddrMode(a, pc, r1, xr, mem, mode);
  if (!p.values) throw new Error(p.error);
  return solveAddrMode(p.values);
};

describe('Addressing modes', () => {
  it('textbook table: two-word LOAD with A = 500, PC = 202, R1 = 400, XR = 100', () => {
    const r = run('direct');
    const table = Object.fromEntries(r.rows.map((x) => [x.id, [x.ea, x.operand, x.r1After]]));
    expect(table).toEqual({
      immediate: [null, 500, 400],
      direct: [500, 800, 400],
      indirect: [800, 300, 400],
      register: [null, 400, 400],
      regindirect: [400, 700, 400],
      autoinc: [400, 700, 401],
      autodec: [399, 450, 399],
      relative: [702, 325, 400],
      indexed: [600, 900, 400],
    });
    expect(r.answer).toBe('Direct: effective address 500, operand 800.');
    expect(run('autodec').answer).toBe('Autodecrement: effective address 399, operand 450, and R1 becomes 399.');
    expect(run('immediate').answer).toBe('Immediate: no memory access, operand 500.');
    expect(run('indirect').chosen.working).toBe('EA = M[500] = 800; operand = M[800] = 300');
    expect(run('indirect').chosen.reads).toEqual([500, 800]);
  });

  it('the modes agree with each other on random machines', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = (n: number) => Math.floor(rnd() * n);
    for (let t = 0; t < 300; t++) {
      const mem = Array.from({ length: 8 }, (_, i) => `${i * 3 + pick(3) + 10 * i}: ${pick(60)}`);
      const uniq = [...new Map(mem.map((m) => [m.split(':')[0], m])).values()].join(', ');
      const a = pick(60);
      const pc = pick(30);
      const r1 = 1 + pick(60);
      const xr = pick(30);
      const res = (mode: AddrModeId, args: [number, number, number, number] = [a, pc, r1, xr]) => run(mode, ...(args.map(String) as [string, string, string, string]), uniq).chosen;
      expect(res('indirect').ea).toBe(res('direct').operand);
      expect(res('autoinc').operand).toBe(res('regindirect').operand);
      expect(res('autodec').operand).toBe(res('regindirect', [a, pc, r1 - 1, xr]).operand);
      expect(res('relative').operand).toBe(res('indexed', [a, pc, r1, pc]).operand);
      expect(res('indexed', [a, pc, r1, 0]).operand).toBe(res('direct').operand);
    }
  });

  it('unlisted memory holds 0 and negative fields work for relative addressing', () => {
    const r = run('relative', '−2', '50', '400', '100', '48: 7');
    expect(r.chosen.ea).toBe(48);
    expect(r.chosen.operand).toBe(7);
    expect(run('direct', '1234').chosen.operand).toBe(0);
    expect(run('relative', '−2', '50', '400', '100', '48: 7').chosen.working).toBe('EA = PC + A = 50 + −2 = 48; operand = M[48] = 7');
  });

  it('an effective address below 0 is refused in words', () => {
    const r = run('direct', '−6', '60', '0', '0', '54: 77');
    expect(r.chosen.invalid).toBe(true);
    expect(r.answer).toBe('Direct: the effective address would be −6, which is not a memory address.');
    expect(r.rows.find((x) => x.id === 'autodec')!.working).toBe('EA = −1 is below 0, which is not a memory address, so this mode cannot be used with these values');
    expect(r.rows.find((x) => x.id === 'relative')!.invalid).toBe(false);
  });

  it('clear mistakes', () => {
    expect(parseAddrMode('1', '1', '1', '1', '', 'stack').error).toBe('Choose an addressing mode.');
    expect(parseAddrMode('x', '1', '1', '1', '', 'direct').error).toBe('Enter the address field A as a whole number.');
    expect(parseAddrMode('1', '-1', '1', '1', '', 'direct').error).toBe('Keep the PC between 0 and 65535.');
    expect(parseAddrMode('1', '1', '1.5', '1', '', 'direct').error).toBe('Enter R1 as a whole number.');
    expect(parseAddrMode('1', '1', '1', '70000', '', 'direct').error).toBe('Keep XR between 0 and 65535.');
    expect(parseAddrMode('1', '1', '1', '1', '5 6', 'direct').error).toBe('"5 6" should be an address, a colon and a value, such as 500: 800.');
    expect(parseAddrMode('1', '1', '1', '1', '5: 70000', 'direct').error).toBe('Keep addresses up to 65535 and values between −32768 and 65535 ("5: 70000").');
    expect(parseAddrMode('1', '1', '1', '1', '5: 1, 5: 2', 'direct').error).toBe('Address 5 is listed twice.');
    expect(parseAddrMode('1', '1', '1', '1', Array.from({ length: 13 }, (_, i) => `${i}: 1`).join(', '), 'direct').error).toBe('List at most 12 memory words.');
    expect(parseAddrMode('1', '1', '1', '1', '5 = −3', 'direct').values?.memory).toEqual([{ addr: 5, value: -3 }]);
  });
});
