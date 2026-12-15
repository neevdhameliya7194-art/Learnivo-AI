/**
 * IPv6 addresses: expanding and compressing (RFC 5952: lower case, no leading zeros, the longest
 * run of two or more zero groups becomes ::, the first run on a tie), the address type, the
 * network prefix with its first and last address and size, the solicited-node multicast address,
 * and an EUI-64 interface ID built from a MAC address (insert ff:fe, flip the universal/local bit)
 * with the SLAAC and link-local addresses it gives. Deterministic, no AI.
 */

export interface Ipv6Input {
  /** Eight 16-bit groups. */
  groups: number[];
  /** Prefix length 0–128, or null when none was typed. */
  prefix: number | null;
  /** Six MAC bytes, or null. */
  mac: number[] | null;
}

export interface Ipv6Result {
  input: Ipv6Input;
  full: string;
  compressed: string;
  /** Index of the first group replaced by ::, and how many; length 0 when nothing was compressed. */
  zeroRun: { start: number; length: number };
  steps: string[];
  type: string;
  typeNote: string;
  network: { prefix: number; network: string; first: string; last: string; addresses: string; subnets64: string | null; hostBits: number } | null;
  solicited: string | null;
  eui: { interfaceId: string; flipped: string; slaac: string | null; linkLocal: string; note: string } | null;
  answer: string;
}

export const IPV6_EXAMPLES = [
  { label: 'Documentation /64', address: '2001:0db8:0000:0000:0000:ff00:0042:8329/64', mac: '' },
  { label: 'SLAAC with EUI-64', address: '2001:db8:acad:1::/64', mac: '00:1A:2B:3C:4D:5E' },
  { label: 'Two zero runs', address: '2001:db8:0:0:1:0:0:1', mac: '' },
  { label: 'Link-local', address: 'FE80:0000:0000:0000:0202:B3FF:FE1E:8329', mac: '' },
  { label: '/48 site', address: '2001:db8:1234::/48', mac: '' },
  { label: 'Multicast', address: 'ff02::1', mac: '' },
] as const;

const hex4 = (g: number) => g.toString(16).padStart(4, '0');

export function ipv6Full(groups: readonly number[]): string {
  return groups.map(hex4).join(':');
}

/** The longest run of two or more zero groups (the first on a tie), or length 0. */
export function ipv6ZeroRun(groups: readonly number[]): { start: number; length: number } {
  let best = { start: -1, length: 0 };
  for (let i = 0; i < 8; ) {
    if (groups[i] !== 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && groups[j] === 0) j++;
    if (j - i > best.length) best = { start: i, length: j - i };
    i = j;
  }
  return best.length >= 2 ? best : { start: -1, length: 0 };
}

export function ipv6Compress(groups: readonly number[]): string {
  const run = ipv6ZeroRun(groups);
  const parts = groups.map((g) => g.toString(16));
  if (!run.length) return parts.join(':');
  return `${parts.slice(0, run.start).join(':')}::${parts.slice(run.start + run.length).join(':')}`;
}

function parseIpv4(s: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s);
  if (!m) return null;
  const b = m.slice(1).map(Number);
  if (b.some((x) => x > 255)) return null;
  return [(b[0]! << 8) | b[1]!, (b[2]! << 8) | b[3]!];
}

function parseGroups(text: string): { groups?: number[]; error?: string } {
  if (!text) return { error: 'Type an IPv6 address, such as 2001:db8::1.' };
  if (/\s/.test(text)) return { error: 'An IPv6 address has no spaces.' };
  const doubles = text.split('::').length - 1;
  if (text.includes(':::') || doubles > 1) return { error: 'Only one :: is allowed in an address: with two, nobody could tell how many zero groups each stands for.' };
  if ((/^:[^:]/.test(text) || /[^:]:$/.test(text)) || text === ':') return { error: 'An address cannot start or end with a single colon.' };
  const side = (s: string): { gs?: number[]; error?: string } => {
    if (!s) return { gs: [] };
    const parts = s.split(':');
    const gs: number[] = [];
    for (const [i, p] of parts.entries()) {
      if (i === parts.length - 1 && p.includes('.')) {
        const v4 = parseIpv4(p);
        if (!v4) return { error: `"${p}" is not an IPv4 address for the last 32 bits.` };
        gs.push(...v4);
        continue;
      }
      if (!/^[0-9a-fA-F]{1,4}$/.test(p)) return { error: `"${p}" is not a group: each group is 1 to 4 hexadecimal digits (0–9, a–f).` };
      gs.push(parseInt(p, 16));
    }
    return { gs };
  };
  if (doubles === 1) {
    const [l, r] = text.split('::') as [string, string];
    const a = side(l);
    if (a.error) return { error: a.error };
    const b = side(r);
    if (b.error) return { error: b.error };
    const n = a.gs!.length + b.gs!.length;
    if (n >= 8) return { error: `This address already has ${n} groups, so :: has no zero groups left to stand for.` };
    return { groups: [...a.gs!, ...Array<number>(8 - n).fill(0), ...b.gs!] };
  }
  const a = side(text);
  if (a.error) return { error: a.error };
  if (a.gs!.length !== 8) return { error: `This address has ${a.gs!.length} groups; an IPv6 address has exactly 8 (use :: to stand for a run of zero groups).` };
  return { groups: a.gs! };
}

export function parseIpv6(addressText: string, macText = ''): { values?: Ipv6Input; error?: string } {
  const t = addressText.trim();
  const slash = t.indexOf('/');
  const addr = slash >= 0 ? t.slice(0, slash) : t;
  let prefix: number | null = null;
  if (slash >= 0) {
    const p = t.slice(slash + 1).trim();
    if (!/^\d{1,3}$/.test(p) || Number(p) > 128) return { error: 'The prefix length after / is a whole number from 0 to 128.' };
    prefix = Number(p);
  }
  const g = parseGroups(addr.trim());
  if (g.error) return { error: g.error };
  let mac: number[] | null = null;
  const m = macText.trim();
  if (m) {
    const hex = m.replace(/[:\-.]/g, '');
    const sepOk = /^([0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}$/.test(m) || /^[0-9a-fA-F]{4}\.[0-9a-fA-F]{4}\.[0-9a-fA-F]{4}$/.test(m) || /^[0-9a-fA-F]{12}$/.test(m);
    if (!sepOk || hex.length !== 12) return { error: 'A MAC address is 6 bytes, such as 00:1A:2B:3C:4D:5E (with colons, dashes or no separators).' };
    mac = Array.from({ length: 6 }, (_, i) => parseInt(hex.slice(2 * i, 2 * i + 2), 16));
  }
  return { values: { groups: g.groups!, prefix, mac } };
}

const startsWith = (groups: readonly number[], pfx: readonly number[], bits: number) => {
  for (let b = 0; b < bits; b += 16) {
    const take = Math.min(16, bits - b);
    const mask = (0xffff << (16 - take)) & 0xffff;
    if ((groups[b / 16]! & mask) !== (pfx[b / 16]! & mask)) return false;
  }
  return true;
};

export function ipv6Type(groups: readonly number[]): { type: string; note: string; unicast: boolean } {
  const z = (k: number) => groups.slice(0, k).every((g) => g === 0);
  if (groups.every((g) => g === 0)) return { type: 'the unspecified address (::)', note: 'Used as a source address before a host has an address of its own; never a destination.', unicast: false };
  if (z(7) && groups[7] === 1) return { type: 'the loopback address (::1)', note: 'Packets to ::1 never leave the host, like 127.0.0.1 in IPv4.', unicast: false };
  if (z(5) && groups[5] === 0xffff) {
    const v4 = `${groups[6]! >> 8}.${groups[6]! & 255}.${groups[7]! >> 8}.${groups[7]! & 255}`;
    return { type: `an IPv4-mapped address (::ffff:0:0/96) for ${v4}`, note: 'Lets an IPv6 socket talk to an IPv4 host; it is not sent on the wire as IPv6.', unicast: false };
  }
  if (startsWith(groups, [0xff00], 8)) {
    const scope = groups[0]! & 0xf;
    const names: Record<number, string> = { 1: 'interface-local', 2: 'link-local', 4: 'admin-local', 5: 'site-local', 8: 'organisation-local', 14: 'global' };
    let which = '';
    if (groups[0] === 0xff02 && groups.slice(1, 7).every((g) => g === 0) && groups[7] === 1) which = ': all nodes on the link';
    else if (groups[0] === 0xff02 && groups.slice(1, 7).every((g) => g === 0) && groups[7] === 2) which = ': all routers on the link';
    else if (groups[0] === 0xff02 && groups.slice(1, 5).every((g) => g === 0) && groups[5] === 1 && groups[6]! >> 8 === 0xff) which = ': a solicited-node address (used by neighbour discovery)';
    return { type: `a multicast address (ff00::/8), ${names[scope] ?? `scope ${scope.toString(16)}`} scope${which}`, note: 'Multicast replaces broadcast in IPv6: one packet goes to every member of a group. The last hex digit of the first group is the scope.', unicast: false };
  }
  if (startsWith(groups, [0x2001, 0x0db8], 32)) return { type: 'a documentation address (2001:db8::/32)', note: 'Reserved for books and examples, like this lab: it is inside the global unicast range but never routed.', unicast: true };
  if (startsWith(groups, [0xfe80], 10)) return { type: 'a link-local unicast address (fe80::/10)', note: 'Every IPv6 interface has one. Routers never forward it off the local link.', unicast: true };
  if (startsWith(groups, [0xfc00], 7)) return { type: 'a unique local address (fc00::/7)', note: 'Private addressing for inside an organisation, like 10.0.0.0/8 in IPv4; fd00::/8 is the locally assigned half.', unicast: true };
  if (startsWith(groups, [0x2000], 3)) return { type: 'a global unicast address (2000::/3)', note: 'Routable on the Internet: usually a /48 site prefix, a 16-bit subnet ID, then a 64-bit interface ID.', unicast: true };
  return { type: 'an address outside the ranges assigned for use today', note: 'Most of the IPv6 space is still reserved; only 2000::/3 is handed out for global unicast.', unicast: false };
}

const pow2 = (k: number) => {
  if (k <= 40) return (2 ** k).toLocaleString('en-US');
  const v = 2 ** k;
  const e = Math.floor(Math.log10(v));
  return `2^${k} ≈ ${String(Number((v / 10 ** e).toPrecision(4)))} × 10^${e}`;
};

function mask(prefix: number) {
  return Array.from({ length: 8 }, (_, i) => {
    const take = Math.max(0, Math.min(16, prefix - 16 * i));
    return (0xffff << (16 - take)) & 0xffff;
  });
}

export function solveIpv6(input: Ipv6Input): Ipv6Result {
  const { groups, prefix, mac } = input;
  const full = ipv6Full(groups);
  const compressed = ipv6Compress(groups);
  const zeroRun = ipv6ZeroRun(groups);
  const steps = [
    `Write all 8 groups with 4 hex digits each: ${full}.`,
    `Drop the leading zeros of every group: ${groups.map((g) => g.toString(16)).join(':')}.`,
    zeroRun.length
      ? `Replace the longest run of zero groups (${zeroRun.length} groups, from group ${zeroRun.start + 1}) with :: once: ${compressed}.`
      : groups.includes(0)
        ? `No run of two or more zero groups, so a lone 0 stays as it is: ${compressed}.`
        : `No zero groups, so there is nothing to replace with ::: ${compressed}.`,
  ];
  // A tie: say that the first run wins.
  const runs: number[] = [];
  for (let i = 0; i < 8; ) {
    if (groups[i] !== 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && groups[j] === 0) j++;
    if (j - i >= 2) runs.push(j - i);
    i = j;
  }
  if (runs.length > 1 && runs.filter((n) => n === zeroRun.length).length > 1) steps.push('Two runs are equally long, so the first one is compressed (RFC 5952).');
  const t = ipv6Type(groups);

  let network: Ipv6Result['network'] = null;
  if (prefix !== null) {
    const m = mask(prefix);
    const net = groups.map((g, i) => g & m[i]!);
    const last = groups.map((g, i) => (g & m[i]!) | (~m[i]! & 0xffff));
    network = {
      prefix,
      network: `${ipv6Compress(net)}/${prefix}`,
      first: ipv6Compress(net),
      last: ipv6Compress(last),
      addresses: pow2(128 - prefix),
      subnets64: prefix <= 64 ? pow2(64 - prefix) : null,
      hostBits: 128 - prefix,
    };
  }

  const solicited = t.unicast ? ipv6Compress([0xff02, 0, 0, 0, 0, 1, 0xff00 | (groups[6]! & 0xff), groups[7]!]) : null;

  let eui: Ipv6Result['eui'] = null;
  if (mac) {
    const b0 = mac[0]! ^ 0x02;
    const iid = [(b0 << 8) | mac[1]!, (mac[2]! << 8) | 0xff, 0xfe00 | mac[3]!, (mac[4]! << 8) | mac[5]!];
    const iidText = iid.map(hex4).join(':');
    const slaacOk = prefix === null || prefix === 64;
    eui = {
      interfaceId: iidText,
      flipped: `First byte ${mac[0]!.toString(16).padStart(2, '0')} → ${b0.toString(16).padStart(2, '0')}: bit 7 (universal/local) flipped ${mac[0]! & 2 ? '1 → 0' : '0 → 1'}.`,
      slaac: slaacOk ? ipv6Compress([...groups.slice(0, 4).map((g, i) => (prefix === null ? g : g & mask(64)[i]!)), ...iid]) : null,
      linkLocal: ipv6Compress([0xfe80, 0, 0, 0, ...iid]),
      note: slaacOk ? (prefix === null ? 'The first 64 bits of the address are taken as the /64 prefix.' : 'SLAAC joins the /64 prefix and the interface ID.') : `SLAAC needs a /64 prefix, and this one is /${prefix}, so no SLAAC address is formed.`,
    };
  }

  let answer = `Compressed: ${compressed}. It is ${t.type}.`;
  if (network) answer += ` The /${prefix} network ${network.network} holds ${network.addresses} addresses.`;
  if (eui?.slaac) answer += ` With EUI-64 the host gets ${eui.slaac}.`;
  return { input, full, compressed, zeroRun, steps, type: t.type, typeNote: t.note, network, solicited, eui, answer };
}
