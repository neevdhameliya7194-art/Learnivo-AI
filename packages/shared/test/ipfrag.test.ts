import { describe, expect, it } from 'vitest';
import { fragmentDatagram, parseFragInput } from '../src/ipfrag';

const brief = (fs: { dataBytes: number; totalLength: number; offset: number; moreFragments: boolean }[]) => fs.map((f) => [f.dataBytes, f.totalLength, f.offset, f.moreFragments ? 1 : 0]);

describe('IPv4 fragmentation', () => {
  it('the textbook case: 4000 bytes over an MTU of 1500', () => {
    const r = fragmentDatagram(4000, 20, [1500]).result!;
    expect(r.dataBytes).toBe(3980);
    expect(r.hops[0]!.maxData).toBe(1480);
    expect(r.hops[0]!.maxDataLine).toBe('MTU 1500 − header 20 = 1480 bytes; the largest multiple of 8 is 1480, so each fragment carries at most 1480 data bytes (offset steps of 185).');
    expect(brief(r.final)).toEqual([[1480, 1500, 0, 1], [1480, 1500, 185, 1], [1020, 1040, 370, 0]]);
    expect(r.bytesSent).toBe(4040);
    expect(r.overheadLine).toBe('3 fragments arrive: 3 × 20 = 60 header bytes in place of 20, so 4040 bytes are sent for 3980 bytes of data (40 extra).');
    expect(r.checkLine).toBe('Check: 1480 + 1480 + 1020 = 3980 data bytes.');
  });
  it('an MTU whose payload is not a multiple of 8 is rounded down', () => {
    const r = fragmentDatagram(1400, 20, [620]).result!;
    expect(r.hops[0]!.maxData).toBe(600);
    expect(brief(r.final)).toEqual([[600, 620, 0, 1], [600, 620, 75, 1], [180, 200, 150, 0]]);
    const odd = fragmentDatagram(1000, 20, [525]).result!;
    expect(odd.hops[0]!.maxData).toBe(504);
    expect(brief(odd.final)).toEqual([[504, 524, 0, 1], [476, 496, 63, 0]]);
  });
  it('a second, smaller link cuts the fragments again and keeps offsets from the original', () => {
    const r = fragmentDatagram(4000, 20, [1500, 620]).result!;
    expect(r.hops).toHaveLength(2);
    expect(brief(r.final)).toEqual([
      [600, 620, 0, 1], [600, 620, 75, 1], [280, 300, 150, 1],
      [600, 620, 185, 1], [600, 620, 260, 1], [280, 300, 335, 1],
      [600, 620, 370, 1], [420, 440, 445, 0],
    ]);
    expect(r.final.map((f) => f.parent)).toEqual([1, 1, 1, 2, 2, 2, 3, 3]);
    // A larger link afterwards changes nothing: routers do not put fragments back together.
    const back = fragmentDatagram(4000, 20, [620, 1500]).result!;
    expect(back.hops[1]!.unchanged).toBe(true);
    expect(back.final).toHaveLength(7);
  });
  it('no fragmentation needed, a longer header, and the do-not-fragment flag', () => {
    const fits = fragmentDatagram(1500, 20, [1500]).result!;
    expect(fits.final).toHaveLength(1);
    expect(fits.hops[0]!.unchanged).toBe(true);
    expect(fits.overheadLine).toBe('No fragmentation: one datagram of 1500 bytes arrives.');
    const opts = fragmentDatagram(3000, 24, [1500]).result!;
    expect(opts.hops[0]!.maxData).toBe(1472);
    expect(brief(opts.final)).toEqual([[1472, 1496, 0, 1], [1472, 1496, 184, 1], [32, 56, 368, 0]]);
    expect(fragmentDatagram(4000, 20, [1500], true).error).toBe('The datagram is 4000 bytes but the MTU is 1500 and the don\'t-fragment flag is set. The router drops it and sends back an ICMP "fragmentation needed" message.');
    expect(fragmentDatagram(1500, 20, [1500], true).result!.final).toHaveLength(1);
    expect(fragmentDatagram(65535, 20, [68]).error).toBe('This gives more than 64 fragments. Use a larger MTU or a shorter datagram.');
  });
  it('explains mistakes', () => {
    expect(parseFragInput('4000', '', '1500')).toEqual({ totalLength: 4000, header: 20, mtus: [1500] });
    expect(parseFragInput('4000', '20', '1500, 620')).toEqual({ totalLength: 4000, header: 20, mtus: [1500, 620] });
    expect(parseFragInput('', '20', '1500').error).toBe('Type the total length of the datagram in bytes, like 4000.');
    expect(parseFragInput('20', '20', '1500').error).toBe('The total length must be more than the 20-byte header, so that there is data to send.');
    expect(parseFragInput('70000', '20', '1500').error).toBe('An IPv4 datagram is at most 65,535 bytes long.');
    expect(parseFragInput('4000', '22', '1500').error).toBe('The header length must be 20 to 60 bytes and a multiple of 4.');
    expect(parseFragInput('4000', '64', '1500').error).toBe('The header length must be 20 to 60 bytes and a multiple of 4.');
    expect(parseFragInput('4000', '20', '').error).toBe('Type the MTU of the link in bytes, like 1500.');
    expect(parseFragInput('4000', '20', '1500 x').error).toBe('Each MTU must be a whole number of bytes, like 1500.');
    expect(parseFragInput('4000', '20', '40').error).toBe('Each MTU must be between 68 and 65,535 bytes (68 is the smallest IPv4 allows).');
    expect(parseFragInput('4000', '20', '1500 1400 1300 1200').error).toBe('Use at most 3 links.');
  });
  it('random datagrams: fragments fit the MTU, cover the data exactly once and only the last has MF = 0', () => {
    let seed = 3;
    const rnd = (lo: number, hi: number) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return lo + (seed % (hi - lo + 1));
    };
    for (let t = 0; t < 400; t++) {
      const header = 20 + 4 * rnd(0, 3);
      const total = rnd(header + 1, 9000);
      const mtus = Array.from({ length: rnd(1, 3) }, () => rnd(200, 2000));
      const r = fragmentDatagram(total, header, mtus).result!;
      const smallest = Math.min(...mtus);
      let next = 0;
      r.final.forEach((f, i) => {
        expect(f.totalLength).toBeLessThanOrEqual(Math.max(smallest, total <= smallest ? total : 0));
        expect(f.totalLength).toBe(f.dataBytes + header);
        expect(f.firstByte).toBe(next);
        expect(f.offset * 8).toBe(f.firstByte);
        expect(f.moreFragments).toBe(i < r.final.length - 1);
        if (i < r.final.length - 1) expect(f.dataBytes % 8).toBe(0);
        expect(f.index).toBe(i + 1);
        next += f.dataBytes;
      });
      expect(next).toBe(total - header);
      expect(r.bytesSent).toBe(total - header + r.final.length * header);
    }
  });
});
