import { describe, expect, it } from 'vitest';
import { parseMac, solveMac, type MacEvent, type MacHost } from '../src/macswitch';

const base = { hosts: 'A1 B2 C3 D3', age: '300', events: 'A>B B>A A>B C>D D>C A>*' };
const run = (o: Partial<typeof base> = {}) => {
  const p = parseMac({ ...base, ...o });
  if (!p.values) throw new Error(p.error);
  return solveMac(p.values);
};

describe('learning switch', () => {
  it('a run worked by hand', () => {
    const r = run();
    expect(r.steps.map((s) => `${s.action} ${s.outPorts.join(',')}`.trim())).toEqual(['flood 2,3', 'forward 1', 'forward 2', 'flood 1,2', 'filter', 'flood 2,3']);
    expect(r.steps[0]!.note).toBe('A sends to B. It learns: A is on port 1. B is not in the table, so the frame goes to every other port in use (2 and 3).');
    expect(r.steps[4]!.note).toBe('D sends to C. It learns: D is on port 3. C is on the same port, so the switch drops the frame: C has already heard it on the hub.');
    expect(r.steps.at(-1)!.table.map((t) => `${t.host}${t.port}`)).toEqual(['A1', 'B2', 'C3', 'D3']);
    expect(r.answer).toBe('6 frames: 3 flooded, 2 forwarded to one port, 1 dropped as local.');
    expect([r.copies, r.hubCopies]).toEqual([8, 12]);
  });

  it('ageing: exactly the ageing time is still kept, one second more is not', () => {
    expect(run({ events: 'B>A t300 A>B' }).steps[2]!.action).toBe('forward');
    const r = run({ events: 'B>A t301 A>B' });
    expect(r.steps[1]!.note).toBe('301 seconds pass. Not heard for more than 300 s, so forgotten: B.');
    expect(r.steps[2]!.action).toBe('flood');
    // A frame refreshes the entry.
    expect(run({ events: 'B>A t200 B>A t200 A>B' }).steps[4]!.action).toBe('forward');
  });

  it('a host that moves is lost until it speaks', () => {
    const r = run({ events: 'B>A mB4 A>B B>A A>B' });
    expect(r.steps[1]!.note).toBe('B is plugged into port 4. The switch does not notice: its table still says port 2.');
    expect(r.steps[2]).toMatchObject({ action: 'forward', outPorts: [2], delivered: false });
    expect(r.steps[2]!.note).toContain('But B has moved to port 4, so the frame is lost.');
    expect(r.steps[3]!.note).toContain('It corrects its table: B is now on port 4, not 2.');
    expect(r.steps[4]).toMatchObject({ outPorts: [4], delivered: true });
    expect(r.answer).toContain('1 was lost.');
    expect(r.ports).toEqual([1, 2, 3, 4]);
  });

  it('against a plain record of who was heard where (random)', () => {
    let seed = 13;
    const int = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
    for (let t = 0; t < 300; t++) {
      const hosts: MacHost[] = Array.from({ length: 2 + int(6) }, (_, i) => ({ name: 'ABCDEFGH'[i]!, port: 1 + int(5) }));
      const events: MacEvent[] = Array.from({ length: 20 }, () => {
        const a = int(hosts.length);
        const k = int(10);
        if (k === 0) return { kind: 'wait', seconds: 1 + int(80) };
        if (k === 1) return { kind: 'move', host: hosts[a]!.name, port: 1 + int(5) };
        const b = (a + 1 + int(hosts.length - 1)) % hosts.length;
        return { kind: 'send', from: hosts[a]!.name, to: int(8) === 0 ? '*' : hosts[b]!.name };
      });
      const r = solveMac({ hosts, age: 100, events });
      const place = new Map(hosts.map((h) => [h.name, h.port]));
      const heard: { host: string; port: number; time: number }[] = [];
      let time = 0;
      let moved = false;
      events.forEach((e, i) => {
        const s = r.steps[i]!;
        if (e.kind === 'wait') time += e.seconds;
        else if (e.kind === 'move') {
          place.set(e.host, e.port);
          moved = true;
        } else {
          heard.push({ host: e.from, port: place.get(e.from)!, time });
          const last = heard.filter((h) => h.host === e.to).at(-1);
          const used = [...new Set(place.values())].filter((p) => p !== place.get(e.from));
          const fresh = last && time - last.time <= 100 ? last.port : null;
          const want = fresh === null ? used : fresh === place.get(e.from) ? [] : [fresh];
          expect([...s.outPorts].sort()).toEqual(want.sort());
          // Without moves nothing is ever lost, and a frame never returns to its own port.
          if (!moved) expect(s.delivered).toBe(true);
          expect(s.outPorts).not.toContain(s.inPort);
        }
      });
      expect(r.copies).toBeLessThanOrEqual(r.hubCopies + events.length);
    }
  });

  it('mistakes', () => {
    const e = (o: Partial<typeof base>) => parseMac({ ...base, ...o }).error;
    expect(e({ hosts: 'A1' })).toBe('Type at least two hosts with their ports, such as A1 B2 C3.');
    expect(e({ hosts: 'A1 B1 C1 D1 E1 F1 G1 H1 I1 J1 K1' })).toBe('Use at most 10 hosts.');
    expect(e({ hosts: 'A1 B9' })).toBe('“B9” is not a host. Use one letter and a port from 1 to 8, such as A1.');
    expect(e({ hosts: 'A1 A2' })).toBe('Host A is there twice.');
    expect(e({ age: '0' })).toBe('The ageing time must be 1 to 10000 seconds.');
    expect(e({ events: '' })).toBe('Type what happens, such as A>B B>A.');
    expect(e({ events: 'A>B '.repeat(25) })).toBe('Use at most 24 events.');
    expect(e({ events: 'A>Z' })).toBe('There is no host Z.');
    expect(e({ events: 'mX2' })).toBe('There is no host X.');
    expect(e({ events: 'A>A' })).toBe('A cannot send to itself.');
    expect(e({ events: 'AB' })).toBe('“AB” is not an event. Use A>B (frame), A>* (broadcast), t60 (wait 60 s) or mB4 (plug B into port 4).');
  });
});
