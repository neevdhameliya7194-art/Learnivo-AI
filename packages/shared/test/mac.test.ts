import { describe, expect, it } from 'vitest';
import { parseAloha, parseCsma, showMacTime, solveAloha, solveCsma } from '../src/mac';

describe('ALOHA', () => {
  it('the textbook channel: 200-bit frames at 200 kbps', () => {
    const at = (fps: number, kind: 'pure' | 'slotted') => solveAloha({ kind, framesPerSecond: fps, frameBits: 200, kbps: 200 });
    expect(at(1000, 'pure').g).toBeCloseTo(1, 12);
    expect(at(1000, 'pure').s).toBeCloseTo(0.1353, 4);
    expect(Math.round(at(1000, 'pure').delivered)).toBe(135);
    // S is successes per frame time, so per second it is S/Tfr = 0.184/1 ms = 184.
    expect(Math.round(at(500, 'pure').delivered)).toBe(184);
    expect(Math.round(at(250, 'pure').delivered)).toBe(152);
    expect(Math.round(at(1000, 'slotted').delivered)).toBe(368);
    expect(Math.round(at(500, 'slotted').delivered)).toBe(303);
    expect(Math.round(at(250, 'slotted').delivered)).toBe(195);
    expect(at(1000, 'pure').lines.map((l) => l.text)).toEqual([
      'Frame time: Tfr = frame size/bit rate = 200 bits/200 kbps = 1 ms',
      'Offered load: G = frames per second × Tfr = 1000 × 1 ms = 1 frame per frame time',
      'Vulnerable time = 2 × Tfr = 2 ms: a frame is lost if any other starts within one frame time before or after it.',
      'Throughput: S = G × e^(−2G) = 1 × e^(−2) = 0.13534 (13.534%)',
      'Successful frames per second = S/Tfr = 0.13534/1 ms = about 135, which is 13.534% of the 1000 sent.',
      'The most pure ALOHA can carry is S = 1/(2e) = 0.184 (18.4%), at G = 0.5.',
    ]);
    expect(at(1000, 'pure').otherLine).toBe('Slotted ALOHA at the same load would give S = 0.36788 (36.788%).');
    expect(at(500, 'slotted').lines[3]!.text).toBe('Throughput: S = G × e^(−G) = 0.5 × e^(−0.5) = 0.30327 (30.327%)');
  });

  it('the maximum is at G = 0.5 for pure and G = 1 for slotted', () => {
    const s = (kind: 'pure' | 'slotted', g: number) => solveAloha({ kind, framesPerSecond: g * 1000, frameBits: 200, kbps: 200 }).s;
    expect(s('pure', 0.5)).toBeCloseTo(1 / (2 * Math.E), 12);
    expect(s('slotted', 1)).toBeCloseTo(1 / Math.E, 12);
    for (let g = 0.05; g < 4; g += 0.05) {
      expect(s('pure', g)).toBeLessThanOrEqual(1 / (2 * Math.E) + 1e-12);
      expect(s('slotted', g)).toBeLessThanOrEqual(1 / Math.E + 1e-12);
      expect(s('slotted', g)).toBeGreaterThan(s('pure', g));
    }
  });

  it('reading mistakes', () => {
    expect(parseAloha('1000', '200', '200').values).toEqual({ framesPerSecond: 1000, frameBits: 200, kbps: 200 });
    expect(parseAloha('0', '200', '200').error).toBe('Type the number of frames per second as a positive number, like 1000.');
    expect(parseAloha('1000', 'x', '200').error).toContain('frame size in bits');
    expect(parseAloha('1000', '200', '').error).toContain('bit rate in kbps');
    expect(parseAloha('1000000', '200', '200').error).toContain('more than 50 frames per frame time');
  });
});

describe('CSMA/CD', () => {
  it('classic Ethernet: 10 Mbps with a 25.6 µs propagation time', () => {
    const r = solveCsma({ mbps: 10, metres: 5120, speed: 2e8, frameBits: 512 });
    expect(r.tp).toBeCloseTo(25.6e-6, 12);
    expect(r.minBits).toBe(512);
    expect(r.a).toBeCloseTo(0.5, 12);
    expect(r.efficiency).toBeCloseTo(1 / 4.22, 10);
    expect(r.detects).toBe(true);
    expect(r.lines.map((l) => l.text)).toEqual([
      'Propagation time: Tp = distance/speed = 5120 m/(200000000 m/s) = 25.6 µs',
      'Worst case: a collision at the far end takes 2 × Tp = 51.2 µs to come back, so a station must still be sending then.',
      'Minimum frame size = 2 × Tp × bit rate = 51.2 µs × 10 Mbps = 512 bits (64 bytes)',
      'Frame time for 512 bits: Tfr = 512/10 Mbps = 51.2 µs',
      'a = Tp/Tfr = 25.6 µs/51.2 µs = 0.5',
      'Efficiency ≈ 1/(1 + 6.44a) = 1/(1 + 6.44 × 0.5) = 0.23697 (23.697%)',
      'A 512-bit frame is at least the minimum, so every collision is detected while the frame is still being sent.',
    ]);
  });

  it('longer frames are more efficient; short frames miss collisions', () => {
    const long = solveCsma({ mbps: 10, metres: 2500, speed: 2e8, frameBits: 12000 });
    expect(long.minBits).toBe(250);
    expect(long.lines[2]!.text).toBe('Minimum frame size = 2 × Tp × bit rate = 25 µs × 10 Mbps = 250 bits');
    expect(long.a).toBeCloseTo(0.0104167, 6);
    expect(long.efficiency).toBeCloseTo(0.93713, 4);
    const short = solveCsma({ mbps: 100, metres: 2500, speed: 2e8, frameBits: 512 });
    expect(short.minBits).toBe(2500);
    expect(short.detects).toBe(false);
    expect(short.lines[6]!.text).toBe('A 512-bit frame is shorter than the minimum of 2500 bits: it can finish before a collision is heard, so it must be padded.');
  });

  it('times and reading mistakes', () => {
    expect(showMacTime(0.0000256)).toBe('25.6 µs');
    expect(showMacTime(2)).toBe('2 s');
    expect(showMacTime(5e-9)).toBe('5 ns');
    expect(parseCsma('10', '2500', '200000000', '512').values).toEqual({ mbps: 10, metres: 2500, speed: 2e8, frameBits: 512 });
    expect(parseCsma('0', '2500', '200000000', '512').error).toContain('bit rate in Mbps');
    expect(parseCsma('10', '-5', '200000000', '512').error).toContain('cable length in metres');
    expect(parseCsma('10', '2500', '400000000', '512').error).toBe('Use a propagation speed in m/s of at most 300,000,000 (the speed of light).');
    expect(parseCsma('10', '2500', '200000000', '').error).toContain('frame size in bits');
  });

  it('random networks: the minimum frame lasts exactly the round trip, and efficiency falls as a grows', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const input = { mbps: 1 + Math.floor(rnd() * 1000), metres: 10 + Math.floor(rnd() * 10000), speed: 1e8 + rnd() * 2e8, frameBits: 64 + Math.floor(rnd() * 12000) };
      const r = solveCsma(input);
      expect(r.minBits / (input.mbps * 1e6)).toBeCloseTo(2 * r.tp, 12);
      expect(r.efficiency).toBeGreaterThan(0);
      expect(r.efficiency).toBeLessThan(1);
      expect(r.detects).toBe(r.frameTime >= 2 * r.tp - 1e-15);
      const longer = solveCsma({ ...input, metres: input.metres * 2 });
      expect(longer.efficiency).toBeLessThan(r.efficiency);
      expect(longer.minBits / (2 * r.minBits)).toBeCloseTo(1, 9);
    }
  });
});
