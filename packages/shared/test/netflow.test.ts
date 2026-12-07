import { describe, expect, it } from 'vitest';
import { analyseArq, analyseLink, checkWindow, fmtRate, fmtTime, parseQuantity } from '../src/netflow';

describe('link delays', () => {
  it('1000-bit frames at 1 Mbps over 2000 km at 2×10⁸ m/s', () => {
    const r = analyseLink({ bits: 1000, rate: 1e6, distance: 2e6, speed: 2e8 });
    expect(r.tt).toBeCloseTo(1e-3, 12);
    expect(r.tp).toBeCloseTo(10e-3, 12);
    expect(r.a).toBeCloseTo(10, 9);
    expect(r.cycle).toBeCloseTo(21e-3, 12);
    expect(r.fullWindow).toBe(21);
    expect(r.steps[0]).toBe('Transmission time Tt = frame size ÷ bit rate = 1000 bits ÷ 1 Mbps = 1 ms.');
    expect(r.steps[1]).toBe('Propagation time Tp = distance ÷ speed = 2000000 m ÷ 200000000 m/s = 10 ms.');
  });
  it('CSMA/CD minimum frame: 10 Mbps, 2.5 km, 2×10⁸ m/s gives 250 bits', () => {
    expect(analyseLink({ bits: 512, rate: 10e6, distance: 2500, speed: 2e8 }).minFrameBits).toBeCloseTo(250, 9);
    // Classic Ethernet: 51.2 µs round trip at 10 Mbps is 512 bits.
    expect(analyseLink({ bits: 512, rate: 10e6, distance: 5120, speed: 2e8 }).minFrameBits).toBeCloseTo(512, 9);
  });
});

describe('ARQ efficiency', () => {
  const link = analyseLink({ bits: 1000, rate: 1e6, distance: 2e6, speed: 2e8 });
  it('stop-and-wait: 1/(1 + 2a)', () => {
    const r = analyseArq(link, 1e6, 'saw', 99);
    expect(r.efficiency).toBeCloseTo(1 / 21, 12);
    expect(r.throughput).toBeCloseTo(1e6 / 21, 6);
    expect(r).toMatchObject({ window: 1, sequenceNumbers: 2, sequenceBits: 1 });
    expect(r.steps[0]).toBe('Efficiency = Tt ÷ (Tt + 2·Tp) = 1 ÷ (1 + 2a) = 1 ÷ 21 = 4.762%.');
    expect(r.steps[1]).toBe('Throughput = efficiency × bit rate = 4.762% × 1 Mbps = 47.62 kbps.');
  });
  it('Go-Back-N and Selective Repeat: N/(1 + 2a), capped at 1', () => {
    const g = analyseArq(link, 1e6, 'gbn', 7);
    expect(g.efficiency).toBeCloseTo(7 / 21, 12);
    expect(g).toMatchObject({ sequenceNumbers: 8, sequenceBits: 3 });
    const s = analyseArq(link, 1e6, 'sr', 7);
    expect(s).toMatchObject({ sequenceNumbers: 14, sequenceBits: 4 });
    expect(analyseArq(link, 1e6, 'gbn', 21).efficiency).toBe(1);
    const over = analyseArq(link, 1e6, 'sr', 64);
    expect(over.efficiency).toBe(1);
    expect(over.sequenceBits).toBe(7);
    expect(over.steps[0]).toMatch(/capped at 100%/);
    expect(analyseArq(link, 1e6, 'gbn', 1)).toMatchObject({ sequenceNumbers: 2, sequenceBits: 1 });
  });
  it('a short link: 50% at a = 0.5', () => {
    const l = analyseLink({ bits: 1000, rate: 1e3, distance: 1e8, speed: 2e8 });
    expect(l.a).toBeCloseTo(0.5, 12);
    expect(analyseArq(l, 1e3, 'saw', 1).efficiency).toBeCloseTo(0.5, 12);
    expect(l.fullWindow).toBe(2);
  });
  it('window check', () => {
    expect(checkWindow(7)).toBeNull();
    expect(checkWindow(0)).toMatch(/from 1 to 1024/);
    expect(checkWindow(2.5)).toMatch(/whole number/);
  });
});

describe('quantities', () => {
  it('reads units and powers of ten', () => {
    expect(parseQuantity('1000', 'size').value).toBe(1000);
    expect(parseQuantity('125 bytes', 'size').value).toBe(1000);
    expect(parseQuantity('10 Mbps', 'rate').value).toBe(1e7);
    expect(parseQuantity('56kbps', 'rate').value).toBe(56000);
    expect(parseQuantity('2000 km', 'distance').value).toBe(2e6);
    expect(parseQuantity('2e8', 'speed').value).toBe(2e8);
    expect(parseQuantity('2×10^8 m/s', 'speed').value).toBe(2e8);
    expect(parseQuantity('3 x 10^5 km/s', 'speed').value).toBe(3e8);
  });
  it('explains mistakes', () => {
    expect(parseQuantity('', 'rate').error).toBe('Type a value such as 1 Mbps or 56 kbps.');
    expect(parseQuantity('10 furlongs', 'distance').error).toBe('"furlongs" is not a unit this field knows. Type a value such as 2000 km or 500 m.');
    expect(parseQuantity('0', 'size').error).toBe('The value must be more than 0.');
    expect(parseQuantity('abc', 'size').error).toMatch(/^Type a value/);
  });
  it('formats times and rates', () => {
    expect([fmtTime(2.5), fmtTime(0.0105), fmtTime(51.2e-6), fmtTime(5e-9)]).toEqual(['2.5 s', '10.5 ms', '51.2 µs', '5 ns']);
    expect([fmtRate(500), fmtRate(47619.05), fmtRate(1e7), fmtRate(2.5e9)]).toEqual(['500 bps', '47.62 kbps', '10 Mbps', '2.5 Gbps']);
  });
});
