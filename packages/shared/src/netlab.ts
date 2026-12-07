/**
 * Computer-networks lab: IPv4 subnetting (one network, equal split, VLSM), CRC by modulo-2 long
 * division and Hamming codes. Deterministic and offline; every answer comes with its working.
 */

// ---------- IPv4 ----------

export const toIp = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
export const maskOf = (prefix: number) => (prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0);
const bin8 = (n: number) => n.toString(2).padStart(8, '0');
export const toBinaryIp = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].map(bin8).join('.');

function parseIp(text: string): number | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text.trim());
  if (!m) return null;
  const o = m.slice(1).map(Number);
  if (o.some((x) => x > 255)) return null;
  return ((o[0]! << 24) | (o[1]! << 16) | (o[2]! << 8) | o[3]!) >>> 0;
}

export interface Cidr {
  ip: number;
  prefix: number;
  /** Set when no prefix was written and the old class default was used. */
  assumed?: string;
}

/** "192.168.10.70/26", "192.168.10.70 255.255.255.192", or a bare address (class default). */
export function parseCidr(text: string): { cidr?: Cidr; error?: string } {
  const t = text.trim();
  if (!t) return { error: 'Write an address such as 192.168.10.70/26.' };
  const [addr, rest] = t.split(/\s*\/\s*|\s+/, 2) as [string, string | undefined];
  const ip = parseIp(addr);
  if (ip === null) return { error: 'An IPv4 address is four numbers from 0 to 255 with dots, for example 192.168.10.70.' };
  if (rest === undefined || rest === '') {
    const first = ip >>> 24;
    if (first >= 224) return { error: 'Add a prefix such as /24 (this address is not in class A, B or C).' };
    const prefix = first < 128 ? 8 : first < 192 ? 16 : 24;
    return { cidr: { ip, prefix, assumed: `No prefix was written, so the class ${first < 128 ? 'A' : first < 192 ? 'B' : 'C'} default /${prefix} is used.` } };
  }
  if (/^\d{1,2}$/.test(rest)) {
    const prefix = Number(rest);
    if (prefix > 32) return { error: 'The prefix is a number from 0 to 32.' };
    return { cidr: { ip, prefix } };
  }
  const mask = parseIp(rest);
  if (mask === null) return { error: 'After the address write a prefix (/26) or a mask (255.255.255.192).' };
  const ones = mask.toString(2).padStart(32, '0');
  if (!/^1*0*$/.test(ones)) return { error: `${rest} is not a valid mask: its ones must all come before its zeros.` };
  return { cidr: { ip, prefix: ones.indexOf('0') === -1 ? 32 : ones.indexOf('0') } };
}

export interface SubnetInfo {
  address: string;
  prefix: number;
  mask: string;
  wildcard: string;
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  total: number;
  usable: number;
  ipClass: 'A' | 'B' | 'C' | 'D' | 'E';
  kind: string;
  /** What the typed address itself is inside its subnet. */
  role: 'network address' | 'broadcast address' | 'host address';
  binary: { address: string; mask: string; network: string };
  steps: string[];
}

function kindOf(ip: number): string {
  const a = ip >>> 24;
  const b = (ip >>> 16) & 255;
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'Private (RFC 1918): not routed on the internet';
  if (a === 127) return 'Loopback: this computer itself';
  if (a === 169 && b === 254) return 'Link-local: self-assigned when no DHCP server answers';
  if (a === 100 && b >= 64 && b <= 127) return 'Shared address space used by internet providers (carrier NAT)';
  if (a === 0) return 'Reserved ("this network")';
  if (a >= 224 && a <= 239) return 'Multicast (class D)';
  if (a >= 240) return 'Reserved (class E)';
  return 'Public';
}

export function subnetInfo({ ip, prefix, assumed }: Cidr): SubnetInfo {
  const mask = maskOf(prefix);
  const network = (ip & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const total = 2 ** (32 - prefix);
  const usable = prefix >= 31 ? total : total - 2;
  const firstHost = prefix >= 31 ? network : network + 1;
  const lastHost = prefix >= 31 ? broadcast : broadcast - 1;
  const a = ip >>> 24;
  const ipClass = a < 128 ? 'A' : a < 192 ? 'B' : a < 224 ? 'C' : a < 240 ? 'D' : 'E';
  const hostBits = 32 - prefix;
  const steps: string[] = [];
  if (assumed) steps.push(assumed);
  steps.push(`/${prefix} means the first ${prefix} bit${prefix === 1 ? ' is' : 's are'} the network part, so the mask is ${toIp(mask)}.`);
  if (prefix > 0 && prefix < 32) {
    const oct = Math.floor((prefix - 1) / 8); // the octet where the network part ends
    const shift = 24 - oct * 8;
    const ipO = (ip >>> shift) & 255;
    const mO = (mask >>> shift) & 255;
    const nO = (network >>> shift) & 255;
    steps.push(`Network = address AND mask. In octet ${oct + 1}: ${ipO} = ${bin8(ipO)}, mask ${mO} = ${bin8(mO)}, AND gives ${bin8(nO)} = ${nO}. Network: ${toIp(network)}.`);
    if (mO !== 255) steps.push(`Shortcut: block size = 256 − ${mO} = ${256 - mO}, so in octet ${oct + 1} subnets start at multiples of ${256 - mO}; ${ipO} falls in the block starting at ${nO}.`);
  } else steps.push(`Network = address AND mask = ${toIp(network)}.`);
  if (prefix >= 31) {
    steps.push(prefix === 32 ? 'A /32 is one single address (a host route).' : 'A /31 has 2 addresses and both are used, on point-to-point links (RFC 3021).');
  } else {
    steps.push(`Host bits = 32 − ${prefix} = ${hostBits}, so 2^${hostBits} = ${total.toLocaleString('en-US')} addresses; ${usable.toLocaleString('en-US')} usable (the network and broadcast addresses are not given to hosts).`);
    steps.push(`Broadcast = network with all ${hostBits} host bits set to 1: ${toIp(broadcast)}. Hosts run from ${toIp(firstHost)} to ${toIp(lastHost)}.`);
  }
  return {
    address: toIp(ip),
    prefix,
    mask: toIp(mask),
    wildcard: toIp(~mask >>> 0),
    network: toIp(network),
    broadcast: toIp(broadcast),
    firstHost: toIp(firstHost),
    lastHost: toIp(lastHost),
    total,
    usable,
    ipClass,
    kind: kindOf(ip),
    role: prefix >= 31 ? 'host address' : ip === network ? 'network address' : ip === broadcast ? 'broadcast address' : 'host address',
    binary: { address: toBinaryIp(ip), mask: toBinaryIp(mask), network: toBinaryIp(network) },
    steps,
  };
}

export interface SubnetRow {
  name: string;
  network: string;
  prefix: number;
  mask: string;
  firstHost: string;
  lastHost: string;
  broadcast: string;
  usable: number;
  /** VLSM only. */
  needed?: number;
}

function row(name: string, network: number, prefix: number, needed?: number): SubnetRow {
  const size = 2 ** (32 - prefix);
  const broadcast = network + size - 1;
  return { name, network: toIp(network), prefix, mask: toIp(maskOf(prefix)), firstHost: toIp(prefix >= 31 ? network : network + 1), lastHost: toIp(prefix >= 31 ? broadcast : broadcast - 1), broadcast: toIp(broadcast), usable: prefix >= 31 ? size : size - 2, ...(needed === undefined ? {} : { needed }) };
}

export const SPLIT_SHOWN = 64;

/** Splits a network into at least `count` equal subnets. Lists at most 64 of them. */
export function splitEqual(cidr: Cidr, count: number): { rows?: SubnetRow[]; made?: number; newPrefix?: number; steps?: string[]; error?: string } {
  if (!Number.isInteger(count) || count < 2 || count > 65536) return { error: 'Number of subnets must be a whole number from 2 to 65,536.' };
  const borrow = Math.ceil(Math.log2(count));
  const newPrefix = cidr.prefix + borrow;
  if (newPrefix > 30) return { error: `${count} subnets need ${borrow} more network bits, which gives /${newPrefix}. That leaves no usable hosts (the limit here is /30).` };
  const base = (cidr.ip & maskOf(cidr.prefix)) >>> 0;
  const size = 2 ** (32 - newPrefix);
  const made = 2 ** borrow;
  const rows = Array.from({ length: Math.min(made, SPLIT_SHOWN) }, (_, i) => row(`Subnet ${i + 1}`, base + i * size, newPrefix));
  const steps = [
    `${count} subnets need ${borrow} borrowed bit${borrow === 1 ? '' : 's'}, because 2^${borrow} = ${made} ≥ ${count}${made > count ? ` (2^${borrow - 1} = ${made / 2} is too few)` : ''}.`,
    `New prefix = /${cidr.prefix} + ${borrow} = /${newPrefix}, mask ${toIp(maskOf(newPrefix))}.`,
    `Each subnet has 2^${32 - newPrefix} = ${size} addresses, ${size - 2} usable. Subnets start every ${size} addresses from ${toIp(base)}.`,
  ];
  return { rows, made, newPrefix, steps };
}

export const VLSM_MAX = 16;

/** Variable-length subnetting: the largest need is placed first so every block lines up. */
export function vlsm(cidr: Cidr, needs: { name?: string; hosts: number }[]): { rows?: SubnetRow[]; steps?: string[]; free?: number; error?: string } {
  if (!needs.length) return { error: 'List how many hosts each subnet needs, for example 100, 50, 25, 10.' };
  if (needs.length > VLSM_MAX) return { error: `Use at most ${VLSM_MAX} subnets.` };
  if (needs.some((n) => !Number.isInteger(n.hosts) || n.hosts < 1)) return { error: 'Each subnet needs a whole number of hosts, 1 or more.' };
  const base = (cidr.ip & maskOf(cidr.prefix)) >>> 0;
  const space = 2 ** (32 - cidr.prefix);
  const order = needs.map((n, i) => ({ name: n.name?.trim() || `Subnet ${i + 1}`, hosts: n.hosts })).sort((a, b) => b.hosts - a.hosts);
  const steps = [`Sort by size, largest first: ${order.map((o) => o.hosts).join(', ')}. Placing big blocks first keeps every block on its own boundary.`];
  const rows: SubnetRow[] = [];
  let next = 0;
  for (const o of order) {
    const bits = Math.max(2, Math.ceil(Math.log2(o.hosts + 2)));
    const size = 2 ** bits;
    if (next + size > space) return { error: `${o.name} needs ${o.hosts} hosts (a block of ${size}), but only ${space - next} of the ${space.toLocaleString('en-US')} addresses in ${toIp(base)}/${cidr.prefix} are left.` };
    rows.push(row(o.name, base + next, 32 - bits, o.hosts));
    steps.push(`${o.name}: ${o.hosts} hosts + 2 = ${o.hosts + 2} → next power of two is ${size} = 2^${bits}, so /${32 - bits}. Starts at ${toIp(base + next)}.`);
    next += size;
  }
  const free = space - next;
  steps.push(free ? `${free.toLocaleString('en-US')} addresses are left over, starting at ${toIp(base + next)}.` : 'The whole network is used, with nothing left over.');
  return { rows, steps, free };
}

// ---------- CRC ----------

export const CRC_LIMITS = { maxData: 32, maxGen: 17 } as const;

/** Reads "1011" or a polynomial such as "x^3 + x + 1" into bits. */
export function parseGenerator(text: string): { bits?: string; error?: string } {
  const t = text.trim().toLowerCase().replace(/\s+/g, '');
  if (!t) return { error: 'Write the generator as bits (1011) or as a polynomial (x^3 + x + 1).' };
  let bits: string;
  if (/^[01]+$/.test(t)) bits = t.replace(/^0+/, '');
  else {
    const powers: number[] = [];
    for (const term of t.split('+')) {
      const m = /^(?:x(?:\^?(\d{1,2}))?|1)$/.exec(term);
      if (!m) return { error: `"${term}" is not a term like x^3, x or 1.` };
      powers.push(term === '1' ? 0 : m[1] === undefined ? 1 : Number(m[1]));
    }
    const top = Math.max(...powers);
    if (top > CRC_LIMITS.maxGen - 1) return { error: `Use a generator of degree ${CRC_LIMITS.maxGen - 1} or less.` };
    bits = Array.from({ length: top + 1 }, (_, i) => (powers.filter((p) => p === top - i).length % 2 ? '1' : '0')).join('');
  }
  if (bits.length < 2) return { error: 'The generator needs at least 2 bits.' };
  if (bits.length > CRC_LIMITS.maxGen) return { error: `Use a generator of at most ${CRC_LIMITS.maxGen} bits.` };
  return { bits };
}

export function parseBits(text: string, max: number, what: string): { bits?: string; error?: string } {
  const t = text.replace(/[\s_]/g, '');
  if (!t) return { error: `Write the ${what} as 0s and 1s.` };
  if (!/^[01]+$/.test(t)) return { error: `The ${what} may contain only 0 and 1.` };
  if (t.length > max) return { error: `Use at most ${max} bits for the ${what}.` };
  return { bits: t };
}

export interface CrcStep {
  /** How many places the divisor is shifted right. */
  offset: number;
  /** The bits being divided at this step (generator length). */
  current: string;
  /** The generator, or zeros when the leading bit is 0. */
  divisor: string;
  /** XOR result (generator length). */
  result: string;
}

export interface CrcResult {
  dividend: string;
  quotient: string;
  remainder: string;
  steps: CrcStep[];
}

const xor = (a: string, b: string) => [...a].map((ch, i) => (ch === b[i] ? '0' : '1')).join('');

/** Modulo-2 long division of `dividend` by `gen`. */
export function mod2divide(dividend: string, gen: string): CrcResult {
  const g = gen.length;
  if (dividend.length < g) return { dividend, quotient: '0', remainder: dividend.padStart(g - 1, '0').slice(-(g - 1)), steps: [] };
  const steps: CrcStep[] = [];
  let current = dividend.slice(0, g);
  let quotient = '';
  for (let i = 0; i + g <= dividend.length; i++) {
    const divisor = current[0] === '1' ? gen : '0'.repeat(g);
    quotient += current[0];
    const result = xor(current, divisor);
    steps.push({ offset: i, current, divisor, result });
    current = result.slice(1) + (dividend[i + g] ?? '');
  }
  return { dividend, quotient, remainder: current.slice(0, g - 1), steps };
}

/** Sender side: append zeros, divide, and put the remainder in their place. */
export function crcEncode(data: string, gen: string): CrcResult & { codeword: string; summary: string[] } {
  const r = gen.length - 1;
  const d = mod2divide(data + '0'.repeat(r), gen);
  const codeword = data + d.remainder;
  return {
    ...d,
    codeword,
    summary: [
      `The generator has ${gen.length} bits, so append ${r} zero${r === 1 ? '' : 's'} to the data: ${data} ${'0'.repeat(r)}.`,
      `Divide by ${gen} using XOR (no carries or borrows). Remainder (CRC) = ${d.remainder}.`,
      `Send the data followed by the remainder: ${data} ${d.remainder}.`,
    ],
  };
}

/** Receiver side: a zero remainder means no error was detected. */
export function crcCheck(received: string, gen: string): CrcResult & { ok: boolean; verdict: string } {
  const d = mod2divide(received, gen);
  const ok = !d.remainder.includes('1');
  return { ...d, ok, verdict: ok ? `Remainder is ${d.remainder}: all zeros, so no error is detected and the frame is accepted.` : `Remainder is ${d.remainder}: not zero, so the frame has an error and is rejected.` };
}

// ---------- Hamming code ----------

export const HAMMING_MAX_DATA = 16;
export type Parity = 'even' | 'odd';
/** Where position 1 is written: left (Tanenbaum, most GATE questions) or right (Forouzan). */
export type BitOrder = 'left' | 'right';

const isPow2 = (n: number) => (n & (n - 1)) === 0;
const covered = (k: number, n: number) => Array.from({ length: n }, (_, i) => i + 1).filter((p) => p & k);
const lay = (pos: number[], order: BitOrder) => (order === 'left' ? pos.slice(1) : pos.slice(1).reverse()).join('');

export interface HammingCode {
  codeword: string;
  parityBits: number;
  /** Position numbers in the order the codeword is written. */
  positions: number[];
  /** "P1", "D1" … in the same order. */
  labels: string[];
  steps: string[];
}

export function hammingEncode(data: string, parity: Parity = 'even', order: BitOrder = 'left'): HammingCode {
  const m = data.length;
  let r = 1;
  while (2 ** r < m + r + 1) r++;
  const n = m + r;
  const pos: number[] = new Array<number>(n + 1).fill(0);
  const labelAt: string[] = new Array<string>(n + 1).fill('');
  // In "right" order the last data bit written sits in the lowest data position.
  const bits = order === 'left' ? [...data] : [...data].reverse();
  let di = 0;
  for (let p = 1; p <= n; p++) {
    if (isPow2(p)) labelAt[p] = `P${p}`;
    else {
      pos[p] = Number(bits[di]);
      labelAt[p] = `D${p}`;
      di++;
    }
  }
  const steps = [`${m} data bits need r parity bits with 2^r ≥ m + r + 1. r = ${r} works: ${2 ** r} ≥ ${m + r + 1}${r > 1 ? ` (r = ${r - 1} gives ${2 ** (r - 1)} < ${m + r}, too few)` : ''}. The codeword has ${n} bits.`, `Parity bits go in positions ${Array.from({ length: r }, (_, i) => 2 ** i).join(', ')} (powers of two); data fills the rest.`];
  for (let k = 1; k <= n; k <<= 1) {
    const cov = covered(k, n).filter((p) => p !== k);
    const ones = cov.reduce((s, p) => s + pos[p]!, 0);
    pos[k] = parity === 'even' ? ones % 2 : (ones + 1) % 2;
    steps.push(`P${k} checks positions ${covered(k, n).join(', ')}. The data bits there are ${cov.map((p) => pos[p]).join(', ')} (${ones} one${ones === 1 ? '' : 's'}), so P${k} = ${pos[k]} to make the count ${parity}.`);
  }
  const positions = order === 'left' ? Array.from({ length: n }, (_, i) => i + 1) : Array.from({ length: n }, (_, i) => n - i);
  return { codeword: lay(pos, order), parityBits: r, positions, labels: positions.map((p) => labelAt[p]!), steps };
}

export interface HammingCheck {
  /** 0 when no error was found. */
  errorPosition: number;
  /** Check bits, highest first (C4 C2 C1), as usually written. */
  syndrome: string;
  corrected: string;
  data: string;
  /** False when the error position is outside the codeword (more than one bit is wrong). */
  correctable: boolean;
  positions: number[];
  steps: string[];
  error?: string;
}

export function hammingCheck(received: string, parity: Parity = 'even', order: BitOrder = 'left'): HammingCheck {
  const n = received.length;
  const pos = [0, ...(order === 'left' ? [...received] : [...received].reverse()).map(Number)];
  const positions = order === 'left' ? Array.from({ length: n }, (_, i) => i + 1) : Array.from({ length: n }, (_, i) => n - i);
  const steps: string[] = [];
  let errorPosition = 0;
  const checks: number[] = [];
  for (let k = 1; k <= n; k <<= 1) {
    const cov = covered(k, n);
    const ones = cov.reduce((s, p) => s + pos[p]!, 0);
    const fail = parity === 'even' ? ones % 2 : (ones + 1) % 2;
    checks.unshift(fail);
    if (fail) errorPosition += k;
    steps.push(`C${k}: positions ${cov.join(', ')} hold ${cov.map((p) => pos[p]).join(', ')}: ${ones} one${ones === 1 ? '' : 's'}, which is ${ones % 2 ? 'odd' : 'even'} → ${fail ? `parity fails, C${k} = 1` : `parity holds, C${k} = 0`}.`);
  }
  const syndrome = checks.join('');
  const correctable = errorPosition <= n;
  if (!errorPosition) steps.push(`All checks hold (${syndrome}), so no error is detected.`);
  else if (correctable) {
    steps.push(`Reading the checks from the highest down gives ${syndrome} = ${errorPosition}, so the bit in position ${errorPosition} is wrong. Flip it from ${pos[errorPosition]} to ${1 - pos[errorPosition]!}.`);
    pos[errorPosition] = 1 - pos[errorPosition]!;
  } else steps.push(`The checks give ${syndrome} = ${errorPosition}, but the codeword has only ${n} positions. More than one bit is wrong, and this code cannot correct that.`);
  const dataPos = Array.from({ length: n }, (_, i) => i + 1).filter((p) => !isPow2(p));
  const dataBits = dataPos.map((p) => pos[p]);
  return { errorPosition, syndrome, corrected: lay(pos, order), data: (order === 'left' ? dataBits : dataBits.reverse()).join(''), correctable, positions, steps };
}
