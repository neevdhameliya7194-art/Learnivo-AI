import { describe, expect, it } from 'vitest';
import { parseSwitching, solveSwitching } from '../src/switching';

const run = (...a: Parameters<typeof parseSwitching>) => {
  const p = parseSwitching(...a);
  if (!p.values) throw new Error(p.error);
  return solveSwitching(p.values);
};

describe('Circuit, message and packet switching', () => {
  it('textbook case: 10 kB over 3 links at 1 Mbps', () => {
    const r = run('10', '1', '3', '1', '1000', '40', '50');
    expect(r.packets).toBe(10);
    expect(r.packetTx).toBeCloseTo(8.32, 12);
    expect(r.circuit).toBeCloseTo(133, 9);
    expect(r.message).toBeCloseTo(3 * 80.32 + 3, 9);
    expect(r.packet).toBeCloseTo(12 * 8.32 + 3, 9);
    expect(r.best).toBe('packet');
    expect(r.answer).toBe('Packet switching is fastest: 102.8 ms, against 133 ms for circuit switching and 244 ms for message switching.');
    expect(r.lines[4]).toBe('Packet: (k + n − 1)·tₚ + n·d = (10 + 3 − 1) × 8.32 + 3 × 1 = 102.8 ms.');
  });

  it('over one link, packet headers make packet switching slower than message switching', () => {
    const r = run('10', '1', '1', '1', '1000', '40', '50');
    expect(r.best).toBe('message');
    expect(r.packet).toBeGreaterThan(r.message);
  });

  it('a short last packet waits behind the one ahead: (k + n − 2)·tₚ + tₗ + n·d', () => {
    const r = run('2.5', '2', '4', '2', '1000', '20', '5');
    expect(r.packets).toBe(3);
    expect(r.lastPayload).toBe(500);
    expect(r.packet).toBeCloseTo(5 * 4.08 + 2.08 + 8, 9);
    expect(r.best).toBe('circuit');
    expect(r.lines[3]).toBe('Packets: ⌈2500/1000⌉ = 3, the last carrying 500 bytes; one full packet of 1020 bytes takes tₚ = 4.08 ms.');
  });

  it('one packet is just store and forward', () => {
    const r = run('0.5', '1', '3', '1', '1000', '40', '0');
    expect(r.packets).toBe(1);
    expect(r.packet).toBeCloseTo(3 * 540 * 0.008 + 3, 9);
    expect(r.packet).toBeCloseTo(r.message, 9);
    expect(r.lines[4]).toBe('Packet: one packet, so n·t + n·d = 3 × 4.32 + 3 × 1 = 15.96 ms.');
  });

  it('the simulation matches the closed formulas on random inputs', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const links = 1 + Math.floor(rnd() * 8);
      const payload = 100 + Math.floor(rnd() * 1400);
      const bytes = 1 + Math.floor(rnd() * payload * 60);
      const r = solveSwitching({ messageKB: bytes / 1000, rateMbps: 0.5 + rnd() * 20, links, propMs: rnd() * 5, payload, header: Math.floor(rnd() * 60), setupMs: rnd() * 50 });
      const k = Math.ceil(bytes / payload);
      const tp = r.packetTx;
      const tl = ((bytes - (k - 1) * payload + r.input.header) * 8) / (r.input.rateMbps * 1000);
      const formula = k === 1 ? links * tl + links * r.input.propMs : (k + links - 2) * tp + tl + links * r.input.propMs;
      expect(r.packet).toBeCloseTo(formula, 6);
      expect(r.slots).toHaveLength(k * links);
      // A link never sends two packets at once, and packets leave each link in order.
      for (let j = 1; j <= links; j++) {
        const onLink = r.slots.filter((s) => s.link === j);
        for (let i = 1; i < onLink.length; i++) expect(onLink[i]!.start).toBeGreaterThanOrEqual(onLink[i - 1]!.end - 1e-9);
      }
      expect(r.packetBytes).toBe(bytes + k * r.input.header);
    }
  });

  it('rejects mistakes with friendly messages', () => {
    const ok = ['10', '1', '3', '1', '1000', '40', '50'] as const;
    const bad = (i: number, v: string) => {
      const a = [...ok] as string[];
      a[i] = v;
      return parseSwitching(...(a as unknown as Parameters<typeof parseSwitching>)).error;
    };
    expect(bad(0, '0')).toBe('The message size is more than 0 and at most 10000 kB.');
    expect(bad(1, '')).toBe('The link rate is more than 0 and at most 100000 Mbps.');
    expect(bad(2, '2.5')).toBe('The number of links is a whole number from 1 to 8.');
    expect(bad(3, '−1')).toBe('The propagation delay per link is 0 to 1000 ms.');
    expect(bad(4, '0')).toBe('The payload per packet is a whole number of bytes from 1 to 65535.');
    expect(bad(5, 'x')).toBe('The header is a whole number of bytes from 0 to 1000.');
    expect(bad(6, '20000')).toBe('The circuit setup time is 0 to 10000 ms.');
    expect(bad(0, '0.0001')).toBe('The message must be at least 1 byte.');
    expect(bad(4, '10')).toBe('That makes 1000 packets; use at most 100 (bigger packets or a smaller message).');
    expect(parseSwitching(...ok).values).toEqual({ messageKB: 10, rateMbps: 1, links: 3, propMs: 1, payload: 1000, header: 40, setupMs: 50 });
  });
});
