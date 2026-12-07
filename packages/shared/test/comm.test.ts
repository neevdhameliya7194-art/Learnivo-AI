import { describe, expect, it } from 'vitest';
import { fmtHz, nyquist, parseHz, pcm, shannon } from '../src/comm';

const ok = <T extends object>(r: T | { error: string }): T => {
  if ('error' in r) throw new Error(r.error);
  return r;
};

describe('channel capacity', () => {
  it('Shannon: a 3000 Hz telephone line with S/N = 3162 (35 dB) carries about 34.9 kbps (Forouzan)', () => {
    const r = ok(shannon(3000, 3162, false));
    expect(r.rate).toBeCloseTo(34881, -1);
    expect(r.steps[0]).toBe('C = B × log₂(1 + S/N) = 3 kHz × log₂(3163) = 3 kHz × 11.63 = 34.88 kbps.');
    expect(ok(shannon(3000, 35, true)).rate).toBeCloseTo(34881, -2);
  });
  it('Shannon: 1 MHz at 63 gives 6 Mbps; 30 dB is a ratio of 1000', () => {
    expect(ok(shannon(1e6, 63, false)).rate).toBeCloseTo(6e6, 3);
    const r = ok(shannon(4000, 30, true));
    expect(r.rate).toBeCloseTo(4000 * Math.log2(1001), 6);
    expect(r.steps[0]).toBe('S/N as a ratio = 10^(dB ÷ 10) = 10^(30 ÷ 10) = 1000.');
    expect(ok(shannon(4000, 0, false)).rate).toBe(0);
    expect(shannon(4000, -1, false)).toHaveProperty('error');
  });
  it('Nyquist: 3000 Hz with 2 levels is 6000 bps, with 4 levels 12 000 bps (Forouzan)', () => {
    expect(ok(nyquist(3000, 2)).rate).toBe(6000);
    expect(ok(nyquist(3000, 4)).rate).toBe(12000);
    expect(ok(nyquist(20000, 128)).rate).toBeCloseTo(280000, 6);
    expect(ok(nyquist(3000, 3)).notes[0]).toMatch(/not a power of 2/);
    expect(nyquist(3000, 1)).toEqual({ error: 'The number of signal levels must be a whole number from 2 to 65536.' });
  });
  it('PCM: voice at 4 kHz with 256 levels is 64 kbps', () => {
    const r = ok(pcm(4000, 256));
    expect(r).toMatchObject({ sampleRate: 8000, bits: 8, rate: 64000 });
    expect(r.sqnr).toBeCloseTo(49.92, 2);
    expect(ok(pcm(20000, 65536)).rate).toBe(640000);
    expect(ok(pcm(4000, 100)).bits).toBe(7);
  });
  it('frequencies', () => {
    expect(parseHz('3 kHz').value).toBe(3000);
    expect(parseHz('4MHz').value).toBe(4e6);
    expect(parseHz('3000').value).toBe(3000);
    expect(parseHz('3 kbps').error).toMatch(/"kbps" is not a frequency unit/);
    expect(parseHz('').error).toBe('Type a frequency such as 3000 Hz, 4 kHz or 1 MHz.');
    expect([fmtHz(500), fmtHz(8000), fmtHz(2.5e6), fmtHz(1e9)]).toEqual(['500 Hz', '8 kHz', '2.5 MHz', '1 GHz']);
  });
});
