/**
 * IPv4 fragmentation: a datagram crossing links with smaller MTUs is cut into fragments.
 * Every fragment's data size, total length, offset (in 8-byte units) and more-fragments flag,
 * hop by hop, with the header overhead. Deterministic, no AI.
 */

export const FRAG_LIMITS = { minMtu: 68, maxLength: 65535, maxHops: 3, maxFragments: 64 } as const;

export interface IpFragment {
  /** 1-based position after this hop. */
  index: number;
  /** First data byte carried, counted from the start of the original data. */
  firstByte: number;
  dataBytes: number;
  totalLength: number;
  /** firstByte / 8: the value in the fragment offset field. */
  offset: number;
  moreFragments: boolean;
  /** Which fragment of the previous hop this piece came from (1-based); 0 at the first hop. */
  parent: number;
}
export interface FragHop {
  mtu: number;
  /** Largest data a fragment can carry on this link: a multiple of 8. */
  maxData: number;
  maxDataLine: string;
  fragments: IpFragment[];
  /** True when nothing needed cutting on this link. */
  unchanged: boolean;
}
export interface FragResult {
  totalLength: number;
  header: number;
  dataBytes: number;
  hops: FragHop[];
  /** Fragments that reach the destination. */
  final: IpFragment[];
  bytesSent: number;
  overheadLine: string;
  checkLine: string;
}

export function parseFragInput(lengthText: string, headerText: string, mtuText: string): { totalLength?: number; header?: number; mtus?: number[]; error?: string } {
  const whole = (t: string) => (/^\d{1,6}$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const header = headerText.trim() === '' ? 20 : whole(headerText);
  if (Number.isNaN(header) || header < 20 || header > 60 || header % 4 !== 0) return { error: 'The header length must be 20 to 60 bytes and a multiple of 4.' };
  const totalLength = whole(lengthText);
  if (Number.isNaN(totalLength)) return { error: 'Type the total length of the datagram in bytes, like 4000.' };
  if (totalLength <= header) return { error: `The total length must be more than the ${header}-byte header, so that there is data to send.` };
  if (totalLength > FRAG_LIMITS.maxLength) return { error: 'An IPv4 datagram is at most 65,535 bytes long.' };
  const parts = mtuText.split(/[\s,;>]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the MTU of the link in bytes, like 1500.' };
  if (parts.length > FRAG_LIMITS.maxHops) return { error: `Use at most ${FRAG_LIMITS.maxHops} links.` };
  const mtus = parts.map(whole);
  if (mtus.some((m) => Number.isNaN(m))) return { error: 'Each MTU must be a whole number of bytes, like 1500.' };
  if (mtus.some((m) => m < FRAG_LIMITS.minMtu || m > FRAG_LIMITS.maxLength)) return { error: 'Each MTU must be between 68 and 65,535 bytes (68 is the smallest IPv4 allows).' };
  return { totalLength, header, mtus };
}

export function fragmentDatagram(totalLength: number, header: number, mtus: number[], dontFragment = false): { result?: FragResult; error?: string } {
  const dataBytes = totalLength - header;
  let current: IpFragment[] = [{ index: 1, firstByte: 0, dataBytes, totalLength, offset: 0, moreFragments: false, parent: 0 }];
  const hops: FragHop[] = [];
  for (const mtu of mtus) {
    const maxData = Math.floor((mtu - header) / 8) * 8;
    const next: IpFragment[] = [];
    let cut = false;
    for (const f of current) {
      if (f.totalLength <= mtu) {
        next.push({ ...f, index: next.length + 1, parent: f.index });
        continue;
      }
      if (dontFragment) return { error: `The datagram is ${f.totalLength} bytes but the MTU is ${mtu} and the don't-fragment flag is set. The router drops it and sends back an ICMP "fragmentation needed" message.` };
      cut = true;
      for (let done = 0; done < f.dataBytes; done += maxData) {
        const size = Math.min(maxData, f.dataBytes - done);
        const last = done + size >= f.dataBytes;
        next.push({
          index: next.length + 1,
          firstByte: f.firstByte + done,
          dataBytes: size,
          totalLength: size + header,
          offset: (f.firstByte + done) / 8,
          // The last piece keeps the flag of the fragment it was cut from.
          moreFragments: last ? f.moreFragments : true,
          parent: f.index,
        });
        if (next.length > FRAG_LIMITS.maxFragments) return { error: `This gives more than ${FRAG_LIMITS.maxFragments} fragments. Use a larger MTU or a shorter datagram.` };
      }
    }
    hops.push({
      mtu,
      maxData,
      maxDataLine: `MTU ${mtu} − header ${header} = ${mtu - header} bytes; the largest multiple of 8 is ${maxData}, so each fragment carries at most ${maxData} data bytes (offset steps of ${maxData / 8}).`,
      fragments: next,
      unchanged: !cut,
    });
    current = next;
  }
  const bytesSent = current.reduce((acc, f) => acc + f.totalLength, 0);
  return {
    result: {
      totalLength,
      header,
      dataBytes,
      hops,
      final: current,
      bytesSent,
      overheadLine:
        current.length === 1
          ? `No fragmentation: one datagram of ${totalLength} bytes arrives.`
          : `${current.length} fragments arrive: ${current.length} × ${header} = ${current.length * header} header bytes in place of ${header}, so ${bytesSent} bytes are sent for ${dataBytes} bytes of data (${bytesSent - totalLength} extra).`,
      checkLine: `Check: ${current.map((f) => f.dataBytes).join(' + ')} = ${current.reduce((acc, f) => acc + f.dataBytes, 0)} data bytes.`,
    },
  };
}
