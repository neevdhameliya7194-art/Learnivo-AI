import { describe, expect, it } from 'vitest';
import { parsePeerDist, peerTime, solvePeerDist } from '../src/peerdist';

const base = { file: '1', server: '100', peers: '100', down: '50', up: '10', share: '100' };
const run = (f: Partial<typeof base>) => {
  const p = parsePeerDist({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solvePeerDist(p.values);
};
const error = (f: Partial<typeof base>) => parsePeerDist({ ...base, ...f }).error;

describe('Peer-to-peer file distribution', () => {
  it('by hand: 8000 Mbit to 100 computers', () => {
    const r = run({});
    expect(r.clientServer).toBeCloseTo(8000, 9); // 800000 / 100
    expect(r.p2p).toBeCloseTo(800000 / 1100, 9);
    expect(r.speedup).toBeCloseTo(11, 9);
    expect(r.answer).toBe('The server alone needs 2.222 h. With sharing it takes 12.12 min, 11 times faster.');
  });

  it('the textbook problem: 15 Gbit, server 30 Mbit/s, d = 2 Mbit/s', () => {
    // Kurose and Ross: N = 10, 100, 1000 and u = 300 kbit/s, 700 kbit/s, 2 Mbit/s.
    const t = (peers: string, up: string) => run({ file: String(15 / 8), server: '30', down: '2', peers, up });
    expect(t('10', '0.3').clientServer).toBeCloseTo(7500, 6);
    expect(t('100', '0.3').clientServer).toBeCloseTo(50000, 6);
    expect(t('1000', '0.3').clientServer).toBeCloseTo(500000, 6);
    expect(t('10', '0.3').p2p).toBeCloseTo(7500, 6);
    expect(t('100', '0.3').p2p).toBeCloseTo(25000, 6);
    expect(t('1000', '0.3').p2p).toBeCloseTo(1.5e7 / 330, 6);
    expect(t('100', '0.7').p2p).toBeCloseTo(15000, 6);
    expect(t('1000', '2').p2p).toBeCloseTo(7500, 6);
  });

  it('a steady flow of bits reaches the bound without breaking any rate, for random networks', () => {
    let seed = 5;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    const seen = { server: 0, download: 0, swarm: 0 };
    for (let k = 0; k < 500; k++) {
      const peers = 2 + Math.floor(rnd(0, 40));
      const input = { file: rnd(10, 1000), server: rnd(1, 100), peers, down: rnd(1, 60), up: rnd(0, 20), sharers: Math.floor(rnd(0, peers + 1)) };
      const r = solvePeerDist(input);
      seen[r.p2pLimit]++;
      const rate = input.file / r.p2p;
      // Each sharing computer gets its own stream at rate s and repeats it to the others; the server sends the rest to everyone.
      const s = Math.min(input.sharers ? input.up / (peers - 1) : 0, input.sharers ? rate / input.sharers : 0);
      const direct = rate - s * input.sharers;
      expect(direct).toBeGreaterThan(-1e-9);
      expect(s * input.sharers + direct * peers).toBeLessThanOrEqual(input.server * (1 + 1e-9));
      expect(s * (peers - 1)).toBeLessThanOrEqual(input.up + 1e-9);
      expect(rate).toBeLessThanOrEqual(input.down * (1 + 1e-9));
      expect(r.p2p).toBeLessThanOrEqual(r.clientServer * (1 + 1e-12));
    }
    expect(Math.min(...Object.values(seen))).toBeGreaterThan(20);
  });

  it('nobody shares, one computer, and the limit for a crowd', () => {
    expect(run({ share: '0' }).answer).toBe('Both ways need 2.222 h. Sharing does not help here.');
    expect(run({ up: '0' }).speedup).toBe(1);
    expect(run({ peers: '1' }).speedup).toBe(1);
    expect(run({ share: '25' }).input.sharers).toBe(25);
    // With many sharing computers the time approaches F / u.
    expect(run({ peers: '100000' }).p2p).toBeCloseTo(800, 0);
    expect(run({ peers: '100000' }).p2p).toBeLessThan(800);
    expect(run({ server: '5' }).p2pLimit).toBe('server');
    expect(run({ down: '5' }).lines[5]).toContain('the slowest computer cannot take the file in any faster');
    expect(run({}).lines[5]).toContain('all the upload rates together');
  });

  it('time units', () => {
    expect([peerTime(5), peerTime(120), peerTime(7200), peerTime(172800)]).toEqual(['5 s', '2 min', '2 h', '2 days']);
  });

  it('mistakes', () => {
    expect(error({ file: '0' })).toBe('The file must be 0.001 to 10000 GB.');
    expect(error({ server: '' })).toBe('The server upload must be 0.1 to 1000000 Mbit/s.');
    expect(error({ peers: '2.5' })).toBe('The number of computers must be a whole number from 1 to 100000.');
    expect(error({ down: '0' })).toBe('The download rate must be 0.1 to 1000000 Mbit/s.');
    expect(error({ up: '-1' })).toBe('The upload rate of a computer must be 0 to 1000000 Mbit/s.');
    expect(error({ share: '101' })).toBe('The share that uploads must be 0 to 100%.');
  });
});
