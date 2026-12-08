/**
 * Line coding (NRZ-L, NRZ-I, Manchester, differential Manchester and AMI) and HDLC bit stuffing.
 * Every bit is drawn as two half-bit levels so that all five schemes share one table.
 * Deterministic, no AI.
 */

export type LineScheme = 'nrzl' | 'nrzi' | 'manchester' | 'diffman' | 'ami';
/** High, low or zero volts. */
export type LineLevel = 'H' | 'L' | '0';

export const LINE_SCHEMES: { id: LineScheme; name: string; rule: string; start: string }[] = [
  { id: 'nrzl', name: 'NRZ-L', rule: 'The level itself is the bit: 1 is high and 0 is low for the whole bit time.', start: '' },
  { id: 'nrzi', name: 'NRZ-I', rule: 'A 1 changes the level at the start of the bit; a 0 leaves it as it was.', start: 'The line is taken to be low before the first bit.' },
  { id: 'manchester', name: 'Manchester', rule: 'Every bit changes level in the middle: 0 goes high to low and 1 goes low to high (IEEE 802.3).', start: '' },
  {
    id: 'diffman',
    name: 'Differential Manchester',
    rule: 'Every bit changes level in the middle. A 0 also changes at the start of the bit; a 1 does not.',
    start: 'The line is taken to be low before the first bit.',
  },
  { id: 'ami', name: 'AMI', rule: 'A 0 is zero volts. Each 1 is a pulse of the opposite sign to the last 1.', start: 'The first 1 is taken to be positive.' },
];

export interface LineCell {
  bit: '0' | '1';
  first: LineLevel;
  second: LineLevel;
  why: string;
}

export interface LineResult {
  scheme: LineScheme;
  name: string;
  bits: string;
  cells: LineCell[];
  /** Two letters per bit, bits separated by spaces, e.g. "HL LH LH". */
  signal: string;
  /** Level changes anywhere in the signal, not counting the edge before the first bit. */
  transitions: number;
  /** Longest stretch with no change of level, in bit times. */
  longestFlat: number;
  high: number;
  low: number;
  lines: { id: 'changes' | 'flat' | 'clock' | 'rate' | 'dc'; text: string }[];
}

export const MAX_LINE_BITS = 24;

/** A string of 0s and 1s; spaces are allowed. */
export function parseLineBits(text: string, max: number = MAX_LINE_BITS): { bits?: string; error?: string } {
  const t = text.replace(/\s+/g, '');
  if (t === '') return { error: 'Type the data as 0s and 1s, such as 10110010.' };
  const bad = /[^01]/.exec(t);
  if (bad) return { error: `"${bad[0]}" is not a bit. Use only 0 and 1.` };
  if (t.length > max) return { error: `That is ${t.length} bits; use ${max} or fewer.` };
  return { bits: t };
}

const flip = (l: LineLevel): LineLevel => (l === 'H' ? 'L' : 'H');
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const half = (n: number) => String(n / 2);

export function encodeLine(scheme: LineScheme, bits: string): LineResult {
  const info = LINE_SCHEMES.find((s) => s.id === scheme)!;
  const cells: LineCell[] = [];
  let prev: LineLevel = 'L';
  let lastPulse: LineLevel = 'L';
  for (const ch of bits) {
    const bit = ch as '0' | '1';
    let first: LineLevel;
    let second: LineLevel;
    let why: string;
    if (scheme === 'nrzl') {
      first = second = bit === '1' ? 'H' : 'L';
      why = bit === '1' ? 'high' : 'low';
    } else if (scheme === 'nrzi') {
      first = second = bit === '1' ? flip(prev) : prev;
      why = bit === '1' ? 'changes' : 'stays';
    } else if (scheme === 'manchester') {
      first = bit === '1' ? 'L' : 'H';
      second = flip(first);
      why = bit === '1' ? 'low to high' : 'high to low';
    } else if (scheme === 'diffman') {
      first = bit === '0' ? flip(prev) : prev;
      second = flip(first);
      why = bit === '0' ? 'changes at the start' : 'no change at the start';
    } else if (bit === '1') {
      first = second = lastPulse = flip(lastPulse);
      why = first === 'H' ? 'positive pulse' : 'negative pulse';
    } else {
      first = second = '0';
      why = 'zero';
    }
    prev = second;
    cells.push({ bit, first, second, why });
  }
  const halves = cells.flatMap((c) => [c.first, c.second]);
  let transitions = 0;
  let run = 1;
  let longest = halves.length ? 1 : 0;
  for (let i = 1; i < halves.length; i++) {
    if (halves[i] !== halves[i - 1]) {
      transitions++;
      run = 1;
    } else {
      run++;
      if (run > longest) longest = run;
    }
  }
  const high = halves.filter((h) => h === 'H').length;
  const low = halves.filter((h) => h === 'L').length;
  const selfClocking = scheme === 'manchester' || scheme === 'diffman';
  const flat = `${half(longest)} bit time${longest === 2 ? '' : 's'}`;
  const lines: LineResult['lines'] = [
    { id: 'changes', text: `The signal changes level ${plural(transitions, 'time')} in ${plural(bits.length, 'bit')}.` },
    { id: 'flat', text: `Longest stretch with no change: ${flat}.` },
    {
      id: 'clock',
      text: selfClocking
        ? 'Self-clocking: there is a change in the middle of every bit, so the receiver can recover the clock from the signal however long the data is.'
        : scheme === 'nrzl'
          ? 'Not self-clocking: a long run of equal bits gives no change at all, so the receiver’s clock can drift.'
          : scheme === 'nrzi'
            ? 'Not self-clocking: a long run of 0s gives no change at all, so the receiver’s clock can drift. A run of 1s is fine.'
            : 'Not self-clocking: a long run of 0s stays at zero volts, so the receiver’s clock can drift. A run of 1s is fine.',
    },
    {
      id: 'rate',
      text: selfClocking
        ? 'Up to two signal changes per bit, so the signal rate (baud) can be twice the bit rate and the bandwidth needed is about double that of NRZ.'
        : 'At most one signal change per bit, so the signal rate (baud) is never more than the bit rate.',
    },
    {
      id: 'dc',
      text:
        high === low
          ? `Time high and time low are equal (${half(high)} bit times each), so this signal has no DC component.`
          : `The signal is high for ${half(high)} bit times and low for ${half(low)}, so this signal has a DC component.`,
    },
  ];
  return {
    scheme,
    name: info.name,
    bits,
    cells,
    signal: cells.map((c) => c.first + c.second).join(' '),
    transitions,
    longestFlat: longest / 2,
    high,
    low,
    lines,
  };
}

export const showLevel = (l: LineLevel) => (l === 'H' ? '+V' : l === 'L' ? '−V' : '0');

export const HDLC_FLAG = '01111110';

export interface StuffResult {
  data: string;
  stuffed: string;
  /** Positions (1-based, in the stuffed stream) of the inserted 0s. */
  positions: number[];
  /** The stuffed stream with each inserted 0 in square brackets. */
  marked: string;
  frame: string;
  lines: string[];
}

/** HDLC bit stuffing: a 0 is inserted after every five 1s in a row. */
export function stuffBits(data: string): StuffResult {
  let stuffed = '';
  let marked = '';
  let ones = 0;
  const positions: number[] = [];
  for (const b of data) {
    stuffed += b;
    marked += b;
    ones = b === '1' ? ones + 1 : 0;
    if (ones === 5) {
      stuffed += '0';
      marked += '[0]';
      positions.push(stuffed.length);
      ones = 0;
    }
  }
  const k = positions.length;
  const lines = [
    k === 0
      ? 'The data never has five 1s in a row, so nothing is inserted.'
      : `A 0 is inserted after each run of five 1s: ${plural(k, 'bit')} added, at position${k === 1 ? '' : 's'} ${positions.join(', ')} of the stuffed stream.`,
    `Length: ${plural(data.length, 'data bit')} + ${k} stuffed = ${plural(stuffed.length, 'bit')}.`,
    `With the flag ${HDLC_FLAG} at each end the frame is ${stuffed.length + 16} bits long.`,
    'Six 1s in a row can now appear only inside a flag, so the receiver can always find where a frame starts and ends.',
  ];
  return { data, stuffed, positions, marked, frame: `${HDLC_FLAG} ${stuffed} ${HDLC_FLAG}`, lines };
}

export interface UnstuffResult {
  stuffed: string;
  data?: string;
  /** Positions (1-based, in the received stream) of the removed 0s. */
  positions: number[];
  /** The received stream with each removed 0 in square brackets. */
  marked: string;
  lines: string[];
  error?: string;
}

/** The receiver's side: the 0 after five 1s in a row is removed; six 1s in a row cannot be data. */
export function unstuffBits(stuffed: string): UnstuffResult {
  let data = '';
  let marked = '';
  let ones = 0;
  const positions: number[] = [];
  for (let i = 0; i < stuffed.length; i++) {
    const b = stuffed[i]!;
    if (ones === 5) {
      if (b === '1') {
        return {
          stuffed,
          positions,
          marked,
          lines: [],
          error: `Bits ${i - 4} to ${i + 1} are six 1s in a row. Stuffed data never has that: it is a flag or an error, so type only the bits between the flags.`,
        };
      }
      positions.push(i + 1);
      marked += '[0]';
      ones = 0;
      continue;
    }
    data += b;
    marked += b;
    ones = b === '1' ? ones + 1 : 0;
  }
  const k = positions.length;
  const lines = [
    k === 0
      ? 'The stream never has five 1s in a row, so nothing was stuffed and nothing is removed.'
      : `The 0 after each run of five 1s was stuffed by the sender and is removed: ${plural(k, 'bit')}, at position${k === 1 ? '' : 's'} ${positions.join(', ')}.`,
    `Length: ${plural(stuffed.length, 'received bit')} − ${k} = ${plural(data.length, 'data bit')}.`,
  ];
  if (ones === 5) lines.push('The stream ends with five 1s. The sender would have stuffed a 0 after them, so the last bit seems to be missing.');
  return { stuffed, data, positions, marked, lines };
}
