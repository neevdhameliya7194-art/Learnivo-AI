import { describe, expect, it } from 'vitest';
import { parseTcpSeq, solveTcpSeq } from '../src/tcpseq';

const run = (...a: Parameters<typeof parseTcpSeq>) => {
  const p = parseTcpSeq(...a);
  if (!p.values) throw new Error(p.error);
  return solveTcpSeq(p.values);
};

describe('TCP sequence and acknowledgement numbers', () => {
  it('textbook: seq 92 with 8 bytes is acknowledged by 100, then seq 100 with 20 bytes by 120', () => {
    const r = run('91', '299', '8 20', '0');
    expect(r.events.map((e) => e.flags)).toEqual(['SYN', 'SYN+ACK', 'ACK', 'DATA', 'ACK', 'DATA', 'ACK', 'FIN', 'ACK', 'FIN', 'ACK']);
    expect(r.events.slice(0, 3).map((e) => [e.seq, e.ack])).toEqual([
      [91, undefined],
      [299, 92],
      [92, 300],
    ]);
    const data = r.events.filter((e) => e.phase === 'data');
    expect(data.map((e) => (e.flags === 'DATA' ? e.seq : e.ack))).toEqual([92, 100, 100, 120]);
    expect(r.events.slice(-4).map((e) => [e.flags, e.seq, e.ack])).toEqual([
      ['FIN', 120, 300],
      ['ACK', 300, 121],
      ['FIN', 300, 121],
      ['ACK', 121, 301],
    ]);
    expect([r.totalBytes, r.firstByte, r.lastByte, r.finalAck, r.finSeq, r.duplicateAcks, r.recovery]).toEqual([28, 92, 119, 120, 120, 0, 'none']);
    expect(r.answer).toBe('2 segments carry 28 bytes numbered 92 to 119; the last data ACK is 120 and the client’s FIN has seq = 120. No segment is lost.');
    expect(r.events[4]!.note).toBe('The server has every byte up to 99: ack = 92 + 8 = 100.');
  });

  it('a lost segment with fewer than three duplicate ACKs waits for the timer', () => {
    const r = run('1000', '5000', '100 200 300', '2');
    const data = r.events.filter((e) => e.phase === 'data');
    expect(data.map((e) => `${e.flags} ${e.flags === 'DATA' ? e.seq : e.ack}${e.lost ? ' lost' : ''}${e.duplicate ? ' dup' : ''}${e.retransmit ? ' again' : ''}`)).toEqual(['DATA 1001', 'ACK 1101', 'DATA 1101 lost', 'DATA 1301', 'ACK 1101 dup', 'DATA 1101 again', 'ACK 1601']);
    expect(r.recovery).toBe('timeout');
    expect(r.duplicateAcks).toBe(1);
    expect(data.at(-1)!.note).toBe('The gap is filled. One cumulative ACK covers segments 2 to 3: ack = 1601, the next byte expected.');
    expect(r.answer).toBe('3 segments carry 600 bytes numbered 1001 to 1600; the last data ACK is 1601 and the client’s FIN has seq = 1601. Segment 2 is lost once: the server repeats ack = 1101 1 time and the client resends it after a timeout.');
  });

  it('three duplicate ACKs trigger a fast retransmit before the remaining segments', () => {
    const r = run('0', '0', '100 100 100 100 100 100', '1');
    const data = r.events.filter((e) => e.phase === 'data');
    expect(data.map((e) => `${e.flags === 'DATA' ? `D${e.segment}` : `A${e.ack}`}${e.lost ? 'x' : ''}${e.duplicate ? 'd' : ''}${e.retransmit ? 'r' : ''}`)).toEqual(['D1x', 'D2', 'A1d', 'D3', 'A1d', 'D4', 'A1d', 'D1r', 'A401', 'D5', 'A501', 'D6', 'A601']);
    expect(r.recovery).toBe('fast');
    expect(r.duplicateAcks).toBe(3);
    expect(r.steps).toContain('Three duplicate ACKs trigger a fast retransmit of segment 1 without waiting for the timer.');
  });

  it('losing the last segment gives no duplicate ACKs at all', () => {
    const r = run('10', '20', '5 5', '2');
    expect(r.duplicateAcks).toBe(0);
    expect(r.recovery).toBe('timeout');
    expect(r.finalAck).toBe(21);
    expect(r.answer).toContain('Segment 2 is lost once: nothing arrives after it, so there is no duplicate ACK and the client resends it after a timeout.');
  });

  it('sequence numbers wrap past 4294967295 back to 0', () => {
    const r = run('4294967295', '4294967294', '10 10', '0');
    expect(r.events[1]!.ack).toBe(0);
    expect(r.events[2]!.ack).toBe(4294967295);
    expect([r.firstByte, r.lastByte, r.finalAck]).toEqual([0, 19, 20]);
    expect(r.events.at(-1)!.ack).toBe(0);
    const w = run('4294967290', '7', '10 10', '0');
    expect(w.events.filter((e) => e.flags === 'DATA').map((e) => e.seq)).toEqual([4294967291, 5]);
    expect(w.steps[1]).toContain('wrapping past 4294967295 back to 0');
    expect(w.events[3]!.note).toBe('Segment 1 carries bytes 4294967291 to 4 (10 bytes, wrapping past 4294967295 to 0), so its seq is 4294967291.');
    expect(w.events[4]!.note).toBe('The server has every byte up to 4: ack = 4294967291 + 10 = 5 (wrapping past 4294967295 to 0).');
    expect(run('5', '5', '100', '0').answer).toBe('1 segment carries 100 bytes numbered 6 to 105; the last data ACK is 106 and the client’s FIN has seq = 106. No segment is lost.');
  });

  it('agrees with a byte-by-byte receiver on random connections', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const x = Math.floor(rnd() * 100000);
      const y = Math.floor(rnd() * 100000);
      const sizes = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => 1 + Math.floor(rnd() * 1460));
      const lost = Math.floor(rnd() * (sizes.length + 1));
      const r = solveTcpSeq({ clientIsn: x, serverIsn: y, sizes, lost });
      // The simple receiver: remember every byte number seen, acknowledge the lowest one missing.
      const got = new Set<number>();
      const total = sizes.reduce((a, b) => a + b, 0);
      let dups = 0;
      let prev = x + 1; // the handshake already acknowledged up to here
      const data = r.events.filter((e) => e.phase === 'data');
      for (let i = 0; i < data.length; i++) {
        const e = data[i]!;
        if (e.flags !== 'DATA') continue;
        if (e.lost) {
          expect(data[i + 1]?.flags).not.toBe('ACK');
          continue;
        }
        for (let b = 0; b < e.len; b++) got.add(e.seq + b);
        let next = x + 1;
        while (got.has(next)) next++;
        const ack = data[i + 1]!;
        expect(ack.flags).toBe('ACK');
        expect(ack.ack).toBe(next);
        expect(ack.duplicate).toBe(next === prev);
        if (next === prev) dups++;
        prev = next;
      }
      expect(got.size).toBe(total);
      expect(r.duplicateAcks).toBe(dups);
      expect(r.finalAck).toBe(x + 1 + total);
      expect(data.filter((e) => e.lost).length).toBe(lost ? 1 : 0);
      expect(data.filter((e) => e.retransmit).length).toBe(lost ? 1 : 0);
      expect(r.recovery).toBe(!lost ? 'none' : sizes.length - lost >= 3 ? 'fast' : 'timeout');
      expect(r.duplicateAcks).toBe(lost ? Math.min(3, sizes.length - lost) : 0);
      expect(r.events.at(-1)!.ack).toBe(y + 2);
    }
  });

  it('clear mistakes', () => {
    expect(parseTcpSeq('abc', '1', '10', '0').error).toBe('The client’s first sequence number must be a whole number from 0 to 4294967295.');
    expect(parseTcpSeq('1', '4294967296', '10', '0').error).toBe('The server’s first sequence number must be a whole number from 0 to 4294967295.');
    expect(parseTcpSeq('1', '1', '  ', '0').error).toBe('Type 1 to 6 segment sizes in bytes, such as 100 200 300.');
    expect(parseTcpSeq('1', '1', '1 2 3 4 5 6 7', '0').error).toBe('Use at most 6 segments.');
    expect(parseTcpSeq('1', '1', '100 0', '0').error).toBe('"0" is not a segment size. Use whole numbers from 1 to 1460 bytes.');
    expect(parseTcpSeq('1', '1', '100 1461', '0').error).toBe('"1461" is not a segment size. Use whole numbers from 1 to 1460 bytes.');
    expect(parseTcpSeq('1', '1', '100 2.5', '0').error).toBe('"2.5" is not a segment size. Use whole numbers from 1 to 1460 bytes.');
    expect(parseTcpSeq('1', '1', '100 200', '3').error).toBe('Lost segment must be 0 (none) or a segment number from 1 to 2.');
    expect(parseTcpSeq('1', '1', '100 200', 'x').error).toBe('Lost segment must be 0 (none) or a segment number from 1 to 2.');
    expect(parseTcpSeq('1', '1', '100, 200', '').values).toEqual({ clientIsn: 1, serverIsn: 1, sizes: [100, 200], lost: 0 });
  });
});
