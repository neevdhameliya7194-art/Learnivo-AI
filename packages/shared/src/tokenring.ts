/**
 * Token ring: only the station holding the token may send, so frames never collide.
 * One round of the token is followed station by station under three rules for letting it go:
 *   early:   as soon as the last bit has been sent           each turn takes Tt
 *   header:  when the front of the frame is back (802.5)     each turn takes max(Tt, Tp)
 *   delayed: when the last bit of the frame is back          each turn takes Tt + Tp
 * Tp is the ring latency (cable plus the bits each station holds). Deterministic, no AI.
 */

export const TOKEN_RULES = ['early', 'header', 'delayed'] as const;
export type TokenRule = (typeof TOKEN_RULES)[number];

export interface TokenRingInput {
  stations: number;
  /** Stations with a frame waiting, 1-based, in ring order. */
  busy: number[];
  /** Cable all the way round, in km. */
  km: number;
  /** Mbps, which is also bits per microsecond. */
  rate: number;
  frame: number;
  /** Bits each station holds before passing them on. */
  hold: number;
}

export interface TokenTurn {
  station: number;
  /** All times in µs from the moment station 1 gets the free token. */
  gets: number;
  sent: number;
  frees: number;
}

export interface TokenRound {
  rule: TokenRule;
  turns: TokenTurn[];
  cycle: number;
  /** Share of the round spent sending frames. */
  efficiency: number;
  throughput: number;
}

export interface TokenRingResult {
  input: TokenRingInput;
  cable: number;
  stationDelay: number;
  /** Ring latency Tp in µs, and the bits that fit on the ring. */
  latency: number;
  ringBits: number;
  /** Time to send one frame, Tt in µs. */
  send: number;
  a: number;
  rounds: Record<TokenRule, TokenRound>;
  answer: string;
}

export interface TokenRingFields {
  stations: string;
  busy: string;
  km: string;
  rate: string;
  frame: string;
  hold: string;
}

export const TOKENRING_EXAMPLES: { label: string; fields: TokenRingFields }[] = [
  { label: 'Office ring', fields: { stations: '8', busy: '1 3 4 7', km: '2', rate: '4', frame: '1000', hold: '1' } },
  { label: 'Everyone sends', fields: { stations: '10', busy: 'all', km: '1', rate: '16', frame: '4000', hold: '1' } },
  { label: 'Long, fast ring', fields: { stations: '6', busy: 'all', km: '100', rate: '100', frame: '10000', hold: '10' } },
  { label: 'One sender', fields: { stations: '6', busy: '4', km: '10', rate: '16', frame: '2000', hold: '1' } },
];

/** Signal speed in the cable: 200 metres in a microsecond, so 5 µs for each km. */
export const TOKEN_US_PER_KM = 5;

/** Four significant figures. */
export function fmtTokenRing(v: number): string {
  if (v === 0) return '0';
  return String(Number(v.toPrecision(4)));
}

export function parseTokenRing(f: TokenRingFields): { values?: TokenRingInput; error?: string } {
  const read = (s: string) => (s.trim() === '' ? NaN : Number(s.trim()));
  const stations = read(f.stations);
  if (!Number.isInteger(stations) || stations < 2 || stations > 12) return { error: 'The ring has 2 to 12 stations (a whole number).' };
  let busy: number[];
  if (f.busy.trim().toLowerCase() === 'all') busy = Array.from({ length: stations }, (_, i) => i + 1);
  else {
    const words = f.busy.split(/[\s,]+/).filter(Boolean);
    if (!words.length) return { error: 'Type the stations with a frame to send, such as 1 3 4, or the word all.' };
    for (const w of words) {
      const v = Number(w);
      if (!Number.isInteger(v) || v < 1 || v > stations) return { error: `"${w}" is not a station. They are numbered 1 to ${stations}.` };
    }
    busy = [...new Set(words.map(Number))].sort((x, y) => x - y);
  }
  const km = read(f.km);
  if (!(km >= 0 && km <= 1000)) return { error: 'The cable is 0 to 1000 km long.' };
  const rate = read(f.rate);
  if (!(rate >= 0.1 && rate <= 10000)) return { error: 'The bit rate is 0.1 to 10000 Mbps.' };
  const frame = read(f.frame);
  if (!Number.isInteger(frame) || frame < 1 || frame > 1e6) return { error: 'A frame has 1 to 1000000 bits (a whole number).' };
  const hold = read(f.hold);
  if (!Number.isInteger(hold) || hold < 0 || hold > 1000) return { error: 'Each station holds 0 to 1000 bits (a whole number).' };
  if (km === 0 && hold === 0) return { error: 'With no cable and no station delay the ring has no length. Raise one of them.' };
  return { values: { stations, busy, km, rate, frame, hold } };
}

function follow(input: TokenRingInput, rule: TokenRule, latency: number, send: number): TokenRound {
  const hop = latency / input.stations;
  const turns: TokenTurn[] = [];
  let now = 0;
  for (let station = 1; station <= input.stations; station++) {
    if (input.busy.includes(station)) {
      const turn = rule === 'early' ? send : rule === 'header' ? Math.max(send, latency) : send + latency;
      turns.push({ station, gets: now, sent: now + send, frees: now + turn });
      now += turn;
    }
    now += hop;
  }
  const efficiency = (input.busy.length * send) / now;
  return { rule, turns, cycle: now, efficiency, throughput: efficiency * input.rate };
}

export function solveTokenRing(input: TokenRingInput): TokenRingResult {
  const cable = input.km * TOKEN_US_PER_KM;
  const stationDelay = (input.stations * input.hold) / input.rate;
  const latency = cable + stationDelay;
  const send = input.frame / input.rate;
  const rounds = {
    early: follow(input, 'early', latency, send),
    header: follow(input, 'header', latency, send),
    delayed: follow(input, 'delayed', latency, send),
  };
  const p = (r: TokenRound) => `${fmtTokenRing(r.efficiency * 100)}%`;
  return {
    input,
    cable,
    stationDelay,
    latency,
    ringBits: latency * input.rate,
    send,
    a: latency / send,
    rounds,
    answer: `Letting the token go early keeps the ring busy with frames ${p(rounds.early)} of the time. Waiting for the whole frame to come back gives ${p(rounds.delayed)}.`,
  };
}
