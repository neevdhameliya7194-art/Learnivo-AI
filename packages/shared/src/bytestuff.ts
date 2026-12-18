/**
 * Byte stuffing (character stuffing) for byte-oriented framing, as in PPP (RFC 1662):
 *   frame = FLAG 7E, stuffed data, FLAG 7E
 *   PPP:       a 7E or 7D in the data is sent as 7D followed by the byte XOR 20 (7E → 7D 5E, 7D → 7D 5D)
 *   Textbook:  an ESC byte (7D) is put in front of a FLAG or ESC byte, which is then sent unchanged
 * The receiver walks the bytes between the flags and undoes the escapes. Deterministic, no AI.
 */

export const BYTESTUFF_LIMITS = { maxBytes: 24 } as const;
export const BYTE_FLAG = 0x7e;
export const BYTE_ESC = 0x7d;

export type ByteStuffMode = 'ppp' | 'textbook';

export interface ByteStuffInput {
  bytes: number[];
  mode: ByteStuffMode;
}

export interface ByteStuffRow {
  /** 1-based position in the data. */
  index: number;
  byte: string;
  kind: 'flag' | 'esc' | 'data';
  /** Bytes sent for this data byte. */
  sent: string[];
  note: string;
}

export interface ByteStuffResult {
  input: ByteStuffInput;
  rows: ByteStuffRow[];
  /** Stuffed data, without the flags. */
  body: string[];
  /** The whole frame, with a flag at each end. */
  frame: string[];
  /** Index in body of every escape byte that was added. */
  added: number[];
  /** Escape bytes added. */
  inserted: number;
  /** Extra bytes added by stuffing, as a percentage of the data. */
  overhead: number;
  /** Frame length if every data byte had to be escaped. */
  worstFrame: number;
  /** What the receiver gets back after undoing the escapes. */
  recovered: string[];
  answer: string;
}

export const hexByte = (b: number) => b.toString(16).toUpperCase().padStart(2, '0');

const sig4 = (x: number) => {
  if (x === 0) return '0';
  const s = Number(x.toPrecision(4)).toString();
  return s.replace('-', '−');
};

export function parseByteStuff(dataText: string, mode: string): { values?: ByteStuffInput; error?: string } {
  if (mode !== 'ppp' && mode !== 'textbook') return { error: 'Choose PPP or textbook byte stuffing.' };
  const tokens = dataText
    .replace(/0x/gi, '')
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the data bytes in hex, such as 41 7E 42.' };
  if (tokens.length > BYTESTUFF_LIMITS.maxBytes) return { error: `Use at most ${BYTESTUFF_LIMITS.maxBytes} bytes.` };
  const bytes: number[] = [];
  for (const t of tokens) {
    if (!/^[0-9a-fA-F]{1,2}$/.test(t)) return { error: `"${t}" is not a byte. Write each byte as two hex digits, 00 to FF.` };
    bytes.push(parseInt(t, 16));
  }
  return { values: { bytes, mode } };
}

/** The receiver: undo the escapes in the bytes between two flags. */
export function destuffBytes(body: readonly number[], mode: ByteStuffMode): { bytes?: number[]; error?: string } {
  const out: number[] = [];
  for (let i = 0; i < body.length; i++) {
    const b = body[i]!;
    if (b === BYTE_FLAG) return { error: `A flag byte 7E at position ${i + 1} would end the frame early.` };
    if (b !== BYTE_ESC) {
      out.push(b);
      continue;
    }
    const next = body[i + 1];
    if (next === undefined) return { error: 'The frame ends straight after an escape byte 7D.' };
    if (mode === 'ppp') out.push(next ^ 0x20);
    else {
      if (next !== BYTE_FLAG && next !== BYTE_ESC) return { error: `Escape byte 7D at position ${i + 1} is followed by ${hexByte(next)}, not 7E or 7D.` };
      out.push(next);
    }
    i++;
  }
  return { bytes: out };
}

export function solveByteStuff(input: ByteStuffInput): ByteStuffResult {
  const { bytes, mode } = input;
  const rows: ByteStuffRow[] = [];
  const body: string[] = [];
  const added: number[] = [];
  for (const [i, b] of bytes.entries()) {
    const h = hexByte(b);
    const special = b === BYTE_FLAG || b === BYTE_ESC;
    const kind = b === BYTE_FLAG ? 'flag' : b === BYTE_ESC ? 'esc' : 'data';
    let sent: string[];
    let note: string;
    if (!special) {
      sent = [h];
      note = `${h} is ordinary data, sent as it is.`;
    } else {
      const what = b === BYTE_FLAG ? 'the flag' : 'the escape byte';
      if (mode === 'ppp') {
        const x = hexByte(b ^ 0x20);
        sent = ['7D', x];
        note = `${h} looks like ${what}, so send 7D then ${h} XOR 20 = ${x}.`;
      } else {
        sent = ['7D', h];
        note = `${h} looks like ${what}, so put the escape byte 7D in front of it.`;
      }
      added.push(body.length);
    }
    body.push(...sent);
    rows.push({ index: i + 1, byte: h, kind, sent, note });
  }
  const inserted = added.length;
  const frame = ['7E', ...body, '7E'];
  const overhead = (inserted / bytes.length) * 100;
  const back = destuffBytes(
    body.map((h) => parseInt(h, 16)),
    mode,
  );
  const recovered = (back.bytes ?? []).map(hexByte);
  const n = bytes.length;
  const answer = `The frame is ${frame.join(' ')}: ${frame.length} bytes for ${n} data byte${n === 1 ? '' : 's'}, ${inserted} escape byte${inserted === 1 ? '' : 's'} added (${sig4(overhead)}% overhead).`;
  return { input, rows, body, frame, added, inserted, overhead, worstFrame: 2 * n + 2, recovered, answer };
}
