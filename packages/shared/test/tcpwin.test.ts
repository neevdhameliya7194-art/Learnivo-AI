import { describe, expect, it } from 'vitest';
import { parseTcpWin, showTcpBytes, showTcpTime, solveTcpWin } from '../src/tcpwin';

const run = (...a: Parameters<typeof parseTcpWin>) => {
  const p = parseTcpWin(...a);
  if (!p.values) throw new Error(p.error);
  return solveTcpWin(p.values);
};

describe('TCP window scaling and sequence wrap-around', () => {
  it('1 Gbps with a 100 ms RTT: textbook numbers', () => {
    const r = run('1000', '100', '120');
    expect(r.bdp).toBe(12.5e6);
    expect(r.wrapS).toBeCloseTo(34.36, 2);
    expect(r.wrapBeforeMsl).toBe(true);
    expect(r.shift).toBe(8);
    expect(r.plainMbps).toBeCloseTo(5.24, 2);
    expect(r.bitsNeeded).toBe(34);
    expect(r.answer).toBe('The pipe holds 12.5 MB; the plain 64 KB window gives 5.243 Mbps and a window scale shift of 8 fills the link. Sequence numbers wrap in 34.36 s, within one MSL, so TCP needs timestamps (PAWS) to tell old segments from new.');
    expect(r.lines[2]).toBe('Window scale shift S = ⌈log₂(1.25×10^7 ÷ 65,535)⌉ = 8: window 65,535 × 2^8 = 16.78 MB ≥ the pipe.');
  });

  it('a slow link needs no scaling and wraps safely; a huge pipe cannot be filled', () => {
    const r = run('10', '20', '120');
    expect(r.shift).toBe(0);
    expect(r.plainMbps).toBe(10);
    expect(showTcpTime(r.wrapS)).toBe('57.27 min');
    expect(r.answer).toBe('The pipe holds 25 kB; the plain 64 KB window gives 10 Mbps and no window scaling is needed. Sequence numbers wrap in 57.27 min, longer than one MSL, so wrap-around is safe.');
    const big = run('1000000', '10000', '120');
    expect(big.shift).toBeNull();
    expect(big.answer).toContain('even the largest window scale (14) cannot fill the link');
  });

  it('formats bytes and times', () => {
    expect(showTcpBytes(65535)).toBe('65.53 kB');
    expect(showTcpBytes(512)).toBe('512 bytes');
    expect(showTcpBytes(2.5e10)).toBe('25 GB');
    expect(showTcpTime(0.5)).toBe('500 ms');
    expect(showTcpTime(10800)).toBe('3 h');
  });

  it('shift and bit counts are the smallest that work (random links)', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 300; t++) {
      const mbps = Number((10 ** (rnd() * 6 - 1)).toPrecision(3));
      const rtt = Number((10 ** (rnd() * 3 - 0.5)).toPrecision(3));
      const msl = 30 + Math.floor(rnd() * 200);
      const r = run(String(mbps), String(rtt), String(msl));
      const bdp = (mbps * 1e6 / 8) * (rtt / 1000);
      expect(r.bdp).toBeCloseTo(bdp, 6);
      if (r.shift !== null) {
        expect(65535 * 2 ** r.shift).toBeGreaterThanOrEqual(bdp);
        if (r.shift > 0) expect(65535 * 2 ** (r.shift - 1)).toBeLessThan(bdp);
        expect(r.scaledMbps).toBeCloseTo(mbps, 9);
      } else expect(65535 * 2 ** 14).toBeLessThan(bdp);
      const per = r.bytesPerSec * msl;
      expect(2 ** r.bitsNeeded).toBeGreaterThanOrEqual(per);
      expect(2 ** (r.bitsNeeded - 1)).toBeLessThan(per);
      expect(r.wrapBeforeMsl).toBe(r.bitsNeeded > 32);
      expect(r.plainMbps).toBeLessThanOrEqual(mbps);
    }
  });

  it('clear mistakes', () => {
    expect(parseTcpWin('0', '10', '120').error).toBe('The link rate must be a number from 0.001 to 1,000,000 Mbps.');
    expect(parseTcpWin('fast', '10', '120').error).toBe('The link rate must be a number from 0.001 to 1,000,000 Mbps.');
    expect(parseTcpWin('100', '0', '120').error).toBe('The round-trip time must be a number from 0.01 to 10,000 ms.');
    expect(parseTcpWin('100', '10', '601').error).toBe('The MSL must be a number from 1 to 600 s.');
  });
});
