/**
 * TCP sequence and acknowledgement numbers over one connection: the three-way handshake, a run of
 * data segments from the client (one of which may be lost once), cumulative ACKs with duplicate
 * ACKs and the retransmission, and the four-segment close. A sequence number counts bytes (SYN
 * and FIN each use one); an ACK names the next byte the receiver expects. All arithmetic is
 * modulo 2^32. Deterministic, no AI.
 */

export const TCPSEQ_LIMITS = { maxSegments: 6, maxSize: 1460, space: 4294967296 } as const;

export interface TcpSeqInput {
  clientIsn: number;
  serverIsn: number;
  /** Bytes in each data segment the client sends, in order. */
  sizes: number[];
  /** 1-based number of the data segment lost on its first trip; 0 for none. */
  lost: number;
}

export type TcpSeqPhase = 'open' | 'data' | 'close';

export interface TcpSeqEvent {
  phase: TcpSeqPhase;
  from: 'client' | 'server';
  /** SYN, SYN+ACK, ACK, DATA, FIN. */
  flags: string;
  seq: number;
  /** Acknowledgement number, when the ACK flag is set. */
  ack?: number;
  /** Bytes of data carried. */
  len: number;
  /** Data segment number (1-based) for DATA events and the ACKs that answer them. */
  segment?: number;
  lost: boolean;
  duplicate: boolean;
  retransmit: boolean;
  /** Short label for the diagram, such as "seq=1001 len=200". */
  label: string;
  note: string;
}

export interface TcpSeqResult {
  input: TcpSeqInput;
  events: TcpSeqEvent[];
  totalBytes: number;
  /** Sequence number of the first and last data byte. */
  firstByte: number;
  lastByte: number;
  /** ACK number once all data has arrived. */
  finalAck: number;
  finSeq: number;
  duplicateAcks: number;
  /** How the lost segment was recovered. */
  recovery: 'none' | 'fast' | 'timeout';
  steps: string[];
  answer: string;
}

const M = TCPSEQ_LIMITS.space;
const wrap = (v: number) => ((v % M) + M) % M;
/** "a + b = c", saying so when the sum wrapped past the top of the 32-bit range. */
const plus = (a: number, b: number) => `${a} + ${b} = ${wrap(a + b)}${a + b >= M ? ' (wrapping past 4294967295 to 0)' : ''}`;

function isn(text: string, who: string): { v?: number; error?: string } {
  const t = text.trim();
  if (!/^\d+$/.test(t) || Number(t) >= M) return { error: `${who} first sequence number must be a whole number from 0 to ${M - 1}.` };
  return { v: Number(t) };
}

export function parseTcpSeq(clientText: string, serverText: string, sizesText: string, lostText: string): { values?: TcpSeqInput; error?: string } {
  const a = isn(clientText, 'The client’s');
  if (a.error) return { error: a.error };
  const b = isn(serverText, 'The server’s');
  if (b.error) return { error: b.error };
  const parts = sizesText.split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type 1 to 6 segment sizes in bytes, such as 100 200 300.' };
  if (parts.length > TCPSEQ_LIMITS.maxSegments) return { error: `Use at most ${TCPSEQ_LIMITS.maxSegments} segments.` };
  const sizes: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p) || Number(p) < 1 || Number(p) > TCPSEQ_LIMITS.maxSize) return { error: `"${p}" is not a segment size. Use whole numbers from 1 to ${TCPSEQ_LIMITS.maxSize} bytes.` };
    sizes.push(Number(p));
  }
  const l = lostText.trim() || '0';
  if (!/^\d+$/.test(l) || Number(l) > sizes.length) return { error: `Lost segment must be 0 (none) or a segment number from 1 to ${sizes.length}.` };
  return { values: { clientIsn: a.v!, serverIsn: b.v!, sizes, lost: Number(l) } };
}

export function solveTcpSeq(input: TcpSeqInput): TcpSeqResult {
  const { clientIsn: x, serverIsn: y, sizes, lost } = input;
  const events: TcpSeqEvent[] = [];
  const ev = (e: Omit<TcpSeqEvent, 'lost' | 'duplicate' | 'retransmit'> & Partial<Pick<TcpSeqEvent, 'lost' | 'duplicate' | 'retransmit'>>) => events.push({ lost: false, duplicate: false, retransmit: false, ...e });
  const cSeq = wrap(x + 1);
  const sSeq = wrap(y + 1);

  ev({ phase: 'open', from: 'client', flags: 'SYN', seq: x, len: 0, label: `seq=${x}`, note: `The client picks ${x} as its first sequence number and sends SYN. A SYN carries no data but uses up one sequence number.` });
  ev({ phase: 'open', from: 'server', flags: 'SYN+ACK', seq: y, ack: cSeq, len: 0, label: `seq=${y} ack=${cSeq}`, note: `The server picks ${y} and acknowledges the SYN: ack = ${plus(x, 1)}, the next byte it expects.` });
  ev({ phase: 'open', from: 'client', flags: 'ACK', seq: cSeq, ack: sSeq, len: 0, label: `seq=${cSeq} ack=${sSeq}`, note: `The client acknowledges the server’s SYN: ack = ${plus(y, 1)}. The connection is open, and the first data byte will be number ${cSeq}.` });

  // Sequence number of the first byte of every segment.
  const starts: number[] = [];
  let off = 0;
  for (const s of sizes) {
    starts.push(wrap(cSeq + off));
    off += s;
  }
  const totalBytes = off;
  const end = (k: number) => wrap(starts[k]! + sizes[k]!);
  const arrived = sizes.map(() => false);
  let expected = 0; // index of the first segment not yet received in order
  let duplicateAcks = 0;
  let recovery: TcpSeqResult['recovery'] = 'none';
  let pending = lost > 0;
  const ackNow = () => (expected < sizes.length ? starts[expected]! : wrap(cSeq + totalBytes));

  const deliver = (k: number, retransmit: boolean) => {
    const seq = starts[k]!;
    const last = wrap(seq + sizes[k]! - 1);
    ev({
      phase: 'data',
      from: 'client',
      flags: 'DATA',
      seq,
      ack: sSeq,
      len: sizes[k]!,
      segment: k + 1,
      retransmit,
      label: `seq=${seq} len=${sizes[k]}`,
      note: retransmit
        ? `The client sends segment ${k + 1} again${recovery === 'fast' ? ' at once (fast retransmit: three duplicate ACKs)' : ' when its retransmission timer runs out'}: seq = ${seq}, ${sizes[k]} bytes.`
        : `Segment ${k + 1} carries bytes ${seq} to ${last} (${sizes[k]} bytes${last < seq ? ', wrapping past 4294967295 to 0' : ''}), so its seq is ${seq}.`,
    });
    arrived[k] = true;
    const before = expected;
    while (expected < sizes.length && arrived[expected]) expected++;
    const ack = ackNow();
    if (expected === before) {
      duplicateAcks++;
      ev({ phase: 'data', from: 'server', flags: 'ACK', seq: sSeq, ack, len: 0, segment: k + 1, duplicate: true, label: `ack=${ack} (duplicate)`, note: `Segment ${k + 1} arrives out of order and is kept, but byte ${ack} is still missing, so the server repeats ack = ${ack}. Duplicate ACK number ${duplicateAcks}.` });
    } else {
      const filled = expected - before;
      ev({
        phase: 'data',
        from: 'server',
        flags: 'ACK',
        seq: sSeq,
        ack,
        len: 0,
        segment: k + 1,
        label: `ack=${ack}`,
        note: filled > 1 ? `The gap is filled. One cumulative ACK covers segments ${before + 1} to ${expected}: ack = ${ack}, the next byte expected.` : `The server has every byte up to ${wrap(ack - 1)}: ack = ${plus(seq, sizes[k]!)}.`,
      });
    }
  };

  for (let k = 0; k < sizes.length; k++) {
    if (pending && k === lost - 1) {
      const seq = starts[k]!;
      ev({ phase: 'data', from: 'client', flags: 'DATA', seq, ack: sSeq, len: sizes[k]!, segment: k + 1, lost: true, label: `seq=${seq} len=${sizes[k]} (lost)`, note: `Segment ${k + 1} (seq = ${seq}, ${sizes[k]} bytes) is lost on the way. The server sees nothing, so it sends no ACK.` });
      continue;
    }
    deliver(k, false);
    if (pending && duplicateAcks === 3) {
      recovery = 'fast';
      pending = false;
      deliver(lost - 1, true);
    }
  }
  if (pending) {
    recovery = 'timeout';
    deliver(lost - 1, true);
  }

  const finalAck = wrap(cSeq + totalBytes);
  const finSeq = finalAck;
  ev({ phase: 'close', from: 'client', flags: 'FIN', seq: finSeq, ack: sSeq, len: 0, label: `seq=${finSeq}`, note: `The client has no more data and sends FIN with seq = ${plus(cSeq, totalBytes)}. A FIN also uses up one sequence number.` });
  ev({ phase: 'close', from: 'server', flags: 'ACK', seq: sSeq, ack: wrap(finSeq + 1), len: 0, label: `ack=${wrap(finSeq + 1)}`, note: `The server acknowledges the FIN: ack = ${plus(finSeq, 1)}.` });
  ev({ phase: 'close', from: 'server', flags: 'FIN', seq: sSeq, ack: wrap(finSeq + 1), len: 0, label: `seq=${sSeq}`, note: `The server sent no data, so its own FIN still has seq = ${sSeq}.` });
  ev({ phase: 'close', from: 'client', flags: 'ACK', seq: wrap(finSeq + 1), ack: wrap(sSeq + 1), len: 0, label: `ack=${wrap(sSeq + 1)}`, note: `The client acknowledges it: ack = ${plus(sSeq, 1)}. Both directions are closed.` });

  const firstByte = cSeq;
  const lastByte = wrap(cSeq + totalBytes - 1);
  const n = sizes.length;
  const steps = [
    `Handshake: SYN seq = ${x}; SYN+ACK seq = ${y}, ack = ${plus(x, 1)}; ACK seq = ${cSeq}, ack = ${plus(y, 1)}.`,
    `Segment seq numbers: ${starts.map((s, k) => `segment ${k + 1} = ${s}`).join(', ')}. Each is the previous seq plus the previous length${starts.some((v, k) => k > 0 && v < starts[k - 1]!) ? `, wrapping past ${M - 1} back to 0` : ''}.`,
    `${lost ? 'Without the loss the ACKs would be' : 'ACKs'}: ${sizes.map((_, k) => `after segment ${k + 1}, ack = ${end(k)}`).join('; ')}.`,
    ...(lost
      ? [
          `Segment ${lost} is lost. Each later segment that arrives makes the server repeat ack = ${starts[lost - 1]}: ${duplicateAcks} duplicate ACK${duplicateAcks === 1 ? '' : 's'}.`,
          recovery === 'fast' ? `Three duplicate ACKs trigger a fast retransmit of segment ${lost} without waiting for the timer.` : `Fewer than three duplicate ACKs arrive, so the client resends segment ${lost} only when its timer runs out.`,
        ]
      : []),
    `All ${totalBytes} bytes (${firstByte} to ${lastByte}) are acknowledged by ack = ${finalAck}.`,
    `Close: FIN seq = ${finSeq}, ACK ack = ${wrap(finSeq + 1)}; FIN seq = ${sSeq}, ACK ack = ${wrap(sSeq + 1)}.`,
  ];
  const lossText = lost === 0 ? 'No segment is lost.' : duplicateAcks === 0 ? `Segment ${lost} is lost once: nothing arrives after it, so there is no duplicate ACK and the client resends it after a timeout.` : `Segment ${lost} is lost once: the server repeats ack = ${starts[lost - 1]} ${duplicateAcks} time${duplicateAcks === 1 ? '' : 's'} and the client resends it ${recovery === 'fast' ? 'by fast retransmit' : 'after a timeout'}.`;
  const answer = `${n} segment${n === 1 ? ' carries' : 's carry'} ${totalBytes} byte${totalBytes === 1 ? '' : 's'} numbered ${firstByte} to ${lastByte}; the last data ACK is ${finalAck} and the client’s FIN has seq = ${finSeq}. ${lossText}`;
  return { input, events, totalBytes, firstByte, lastByte, finalAck, finSeq, duplicateAcks, recovery, steps, answer };
}
