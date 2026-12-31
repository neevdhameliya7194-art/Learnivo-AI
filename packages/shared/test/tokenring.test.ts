import { describe, expect, it } from 'vitest';
import { TOKENRING_EXAMPLES, TOKEN_RULES, fmtTokenRing, parseTokenRing, solveTokenRing, type TokenRingFields, type TokenRingInput, type TokenRule } from '../src/tokenring';

const base = TOKENRING_EXAMPLES[0]!.fields;
const run = (f: Partial<TokenRingFields>) => {
  const p = parseTokenRing({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveTokenRing(p.values);
};

/** A second method: walk the token in small events, watching where the frame's first and last bits are. */
function walk(i: TokenRingInput, rule: TokenRule) {
  const tp = i.km * 5 + (i.stations * i.hold) / i.rate;
  let t = 0;
  let useful = 0;
  let at = 1;
  do {
    if (i.busy.includes(at)) {
      const first = t;
      const lastOut = first + i.frame / i.rate;
      useful += lastOut - first;
      const frontBack = first + tp;
      const lastBack = lastOut + tp;
      t = rule === 'early' ? lastOut : rule === 'header' ? (frontBack > lastOut ? frontBack : lastOut) : lastBack;
    }
    t += tp / i.stations;
    at = (at % i.stations) + 1;
  } while (at !== 1);
  return { cycle: t, efficiency: useful / t };
}

describe('Token ring', () => {
  it('ring latency in time and in bits', () => {
    // 2 km at 5 µs/km is 10 µs; 8 stations × 1 bit at 4 Mbps is 2 µs.
    const r = run({});
    expect([r.cable, r.stationDelay, r.latency, r.ringBits, r.send]).toEqual([10, 2, 12, 48, 250]);
    expect(r.a).toBeCloseTo(0.048, 12);
  });

  it('textbook formulas when every station sends', () => {
    for (const [n, km, rate, frame] of [[10, 1, 16, 4000], [5, 40, 10, 1000], [12, 100, 100, 2000]] as const) {
      const r = run({ stations: String(n), busy: 'all', km: String(km), rate: String(rate), frame: String(frame), hold: '0' });
      expect(r.rounds.early.efficiency).toBeCloseTo(1 / (1 + r.a / n), 10);
      expect(r.rounds.delayed.efficiency).toBeCloseTo(1 / (1 + ((n + 1) * r.a) / n), 10);
    }
  });

  it('agrees with a walk round the ring on random rings, and the rules keep their order', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 400; k++) {
      const stations = 2 + Math.floor(rnd() * 11);
      const busy = Array.from({ length: stations }, (_, i) => i + 1).filter(() => rnd() < 0.6);
      if (!busy.length) busy.push(1);
      const input = { stations, busy, km: rnd() * 200, rate: 1 + rnd() * 100, frame: 1 + Math.floor(rnd() * 20000), hold: Math.floor(rnd() * 20) };
      const r = solveTokenRing(input);
      for (const rule of TOKEN_RULES) {
        const w = walk(input, rule);
        expect(r.rounds[rule].cycle).toBeCloseTo(w.cycle, 6);
        expect(r.rounds[rule].efficiency).toBeCloseTo(w.efficiency, 9);
        // Turns never overlap, so frames cannot collide.
        r.rounds[rule].turns.forEach((t, i, all) => i && expect(t.gets).toBeGreaterThanOrEqual(all[i - 1]!.sent));
      }
      expect(r.rounds.early.efficiency).toBeGreaterThanOrEqual(r.rounds.header.efficiency);
      expect(r.rounds.header.efficiency).toBeGreaterThan(r.rounds.delayed.efficiency);
      if (r.latency <= r.send) expect(r.rounds.header.cycle).toBeCloseTo(r.rounds.early.cycle, 9);
    }
  });

  it('answer sentence and number format', () => {
    expect(run({}).answer).toBe('Letting the token go early keeps the ring busy with frames 98.81% of the time. Waiting for the whole frame to come back gives 94.34%.');
    expect([fmtTokenRing(0), fmtTokenRing(12.3456), fmtTokenRing(1000)]).toEqual(['0', '12.35', '1000']);
    expect(parseTokenRing({ ...base, busy: '7, 1 1 4' }).values!.busy).toEqual([1, 4, 7]);
    for (const e of TOKENRING_EXAMPLES) expect(parseTokenRing(e.fields).error).toBeUndefined();
  });

  it('clear mistakes', () => {
    const err = (f: Partial<TokenRingFields>) => parseTokenRing({ ...base, ...f }).error;
    expect(err({ stations: '1' })).toBe('The ring has 2 to 12 stations (a whole number).');
    expect(err({ busy: ' ' })).toBe('Type the stations with a frame to send, such as 1 3 4, or the word all.');
    expect(err({ busy: '1 9' })).toBe('"9" is not a station. They are numbered 1 to 8.');
    expect(err({ km: '' })).toBe('The cable is 0 to 1000 km long.');
    expect(err({ rate: '0' })).toBe('The bit rate is 0.1 to 10000 Mbps.');
    expect(err({ frame: '1.5' })).toBe('A frame has 1 to 1000000 bits (a whole number).');
    expect(err({ hold: '-1' })).toBe('Each station holds 0 to 1000 bits (a whole number).');
    expect(err({ km: '0', hold: '0' })).toBe('With no cable and no station delay the ring has no length. Raise one of them.');
  });
});
