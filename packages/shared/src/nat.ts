/**
 * Network address translation on a home or office router, packet by packet.
 *  - PAT (NAPT, "NAT overload"): one public address; each new (inside address, inside port) gets
 *    the next public port, counting up from a start port. A repeat from the same inside socket
 *    reuses its entry.
 *  - Dynamic NAT with a pool: each new inside host gets the next free public address from the
 *    pool and keeps its own ports; when the pool is used up, new hosts' packets are dropped.
 * Outbound packets are rewritten (source address, and port for PAT). An inbound packet is let in
 * only when it matches an entry AND comes from a remote address and port that the entry has
 * already sent to (the "port-restricted" filtering of most home routers); its destination is
 * rewritten back to the inside host. Entries never time out here. Deterministic, no AI.
 */

export const NAT_LIMITS = { maxEvents: 12, maxPool: 8 } as const;

export type NatMode = 'pat' | 'pool';

export interface NatSocket {
  ip: string;
  port: number;
}

export interface NatEvent {
  dir: 'out' | 'in';
  src: NatSocket;
  dst: NatSocket;
}

export interface NatInput {
  mode: NatMode;
  publicIp: string;
  /** Number of public addresses in the pool (1 for PAT). */
  pool: number;
  /** The first public port PAT hands out. */
  startPort: number;
  events: NatEvent[];
}

export interface NatEntry {
  inside: NatSocket;
  outside: NatSocket;
  /** Remote sockets this entry has sent to, as "ip:port". */
  remotes: string[];
  /** The packet number that created the entry. */
  created: number;
}

export interface NatRow {
  step: number;
  dir: 'out' | 'in';
  before: { src: NatSocket; dst: NatSocket };
  after: { src: NatSocket; dst: NatSocket } | null;
  action: 'new entry' | 'translated' | 'dropped';
  /** Index of the entry used, if any. */
  entry: number | null;
  note: string;
}

export interface NatResult {
  input: NatInput;
  publicIps: string[];
  rows: NatRow[];
  entries: NatEntry[];
  sentOut: number;
  letIn: number;
  dropped: number;
  insideHosts: number;
  steps: string[];
  answer: string;
}

export const NAT_EXAMPLES = [
  {
    label: 'Home router (PAT)',
    mode: 'pat' as NatMode,
    publicIp: '203.0.113.5',
    pool: '1',
    startPort: '5000',
    events: 'out 192.168.1.10:51000 > 93.184.216.34:80\nout 192.168.1.11:51000 > 93.184.216.34:80\nin 93.184.216.34:80 > 203.0.113.5:5001\nout 192.168.1.10:51000 > 93.184.216.34:80\nout 192.168.1.10:51001 > 142.250.1.1:443\nin 198.51.100.7:80 > 203.0.113.5:5000\nin 142.250.1.1:443 > 203.0.113.5:6000',
  },
  {
    label: 'Address pool',
    mode: 'pool' as NatMode,
    publicIp: '203.0.113.8',
    pool: '2',
    startPort: '5000',
    events: 'out 10.0.0.2:40000 > 8.8.8.8:53\nout 10.0.0.3:40000 > 8.8.8.8:53\nin 8.8.8.8:53 > 203.0.113.9:40000\nout 10.0.0.2:40001 > 1.1.1.1:443\nout 10.0.0.4:40000 > 8.8.8.8:53',
  },
  {
    label: 'Unsolicited packet',
    mode: 'pat' as NatMode,
    publicIp: '198.51.100.1',
    pool: '1',
    startPort: '1024',
    events: 'in 192.0.2.50:4444 > 198.51.100.1:1024\nout 172.16.5.5:3000 > 192.0.2.50:4444\nin 192.0.2.50:4444 > 198.51.100.1:1024',
  },
] as const;

const fmt = (s: NatSocket) => `${s.ip}:${s.port}`;

function parseIp(t: string): number[] | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(t);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.every((x) => x <= 255) ? parts : null;
}

/** RFC 1918 private ranges: 10/8, 172.16/12, 192.168/16. */
export function isPrivateIpv4(ip: string): boolean {
  const p = parseIp(ip);
  if (!p) return false;
  return p[0] === 10 || (p[0] === 172 && p[1]! >= 16 && p[1]! <= 31) || (p[0] === 192 && p[1] === 168);
}

function parseSocket(t: string): NatSocket | string {
  const m = /^([^:]+):(\d+)$/.exec(t);
  if (!m || !parseIp(m[1]!)) return `"${t}" should be an IPv4 address and port, such as 192.168.1.10:5000.`;
  const port = Number(m[2]);
  if (port < 1 || port > 65535) return `The port in "${t}" must be from 1 to 65535.`;
  return { ip: m[1]!, port };
}

const addIp = (ip: string, k: number) => {
  const p = parseIp(ip)!;
  const n = ((p[0]! * 256 + p[1]!) * 256 + p[2]!) * 256 + p[3]! + k;
  return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
};

export function parseNat(mode: string, publicText: string, poolText: string, startText: string, eventsText: string): { values?: NatInput; error?: string } {
  if (mode !== 'pat' && mode !== 'pool') return { error: 'Choose PAT or an address pool.' };
  const publicIp = publicText.trim();
  const pp = parseIp(publicIp);
  if (!pp) return { error: 'The public address should be an IPv4 address such as 203.0.113.5.' };
  if (isPrivateIpv4(publicIp)) return { error: 'The public address must not be a private (10.x, 172.16–31.x or 192.168.x) address.' };
  const pool = mode === 'pat' ? 1 : Number(poolText.trim());
  if (!Number.isInteger(pool) || pool < 1 || pool > NAT_LIMITS.maxPool) return { error: `The pool holds 1 to ${NAT_LIMITS.maxPool} public addresses (a whole number).` };
  if (pp[3]! + pool - 1 > 254) return { error: 'The pool runs past the end of the address block; start it lower.' };
  const startPort = mode === 'pool' ? 1024 : Number(startText.trim());
  if (!Number.isInteger(startPort) || startPort < 1024 || startPort > 65000) return { error: 'The first public port must be a whole number from 1024 to 65000.' };
  const lines = eventsText
    .split(/[;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Enter at least one packet, such as "out 192.168.1.10:5000 > 93.184.216.34:80".' };
  if (lines.length > NAT_LIMITS.maxEvents) return { error: `Use at most ${NAT_LIMITS.maxEvents} packets.` };
  const publics = Array.from({ length: pool }, (_, k) => addIp(publicIp, k));
  const events: NatEvent[] = [];
  for (const line of lines) {
    const tok = line.split(/\s+/).filter((t) => !['>', '->', '→', 'to'].includes(t));
    const dir = tok[0]?.toLowerCase();
    if ((dir !== 'out' && dir !== 'in') || tok.length !== 3) return { error: `"${line}" should be "out" or "in", then the source and the destination, such as "out 192.168.1.10:5000 > 93.184.216.34:80".` };
    const src = parseSocket(tok[1]!);
    if (typeof src === 'string') return { error: src };
    const dst = parseSocket(tok[2]!);
    if (typeof dst === 'string') return { error: dst };
    if (dir === 'out') {
      if (!isPrivateIpv4(src.ip)) return { error: `In "${line}", an outgoing packet must come from a private address (10.x, 172.16–31.x or 192.168.x).` };
      if (isPrivateIpv4(dst.ip)) return { error: `In "${line}", the destination is private, so the packet would not cross the router.` };
    } else {
      if (isPrivateIpv4(src.ip)) return { error: `In "${line}", an incoming packet must come from a public address on the internet.` };
      if (!publics.includes(dst.ip)) return { error: `In "${line}", ${dst.ip} is not this router's public address (${publics.join(', ')}).` };
    }
    events.push({ dir, src, dst });
  }
  return { values: { mode, publicIp, pool, startPort, events } };
}

export function solveNat(input: NatInput): NatResult {
  const publics = Array.from({ length: input.pool }, (_, k) => addIp(input.publicIp, k));
  const entries: NatEntry[] = [];
  const rows: NatRow[] = [];
  let nextPort = input.startPort;
  input.events.forEach((ev, i) => {
    const step = i + 1;
    const before = { src: ev.src, dst: ev.dst };
    if (ev.dir === 'out') {
      const key = (e: NatEntry) => (input.mode === 'pat' ? e.inside.ip === ev.src.ip && e.inside.port === ev.src.port : e.inside.ip === ev.src.ip);
      let k = entries.findIndex(key);
      let action: NatRow['action'] = 'translated';
      if (k < 0) {
        if (input.mode === 'pool' && entries.length >= publics.length) {
          rows.push({ step, dir: 'out', before, after: null, action: 'dropped', entry: null, note: `${step}. Out from ${fmt(ev.src)}: all ${publics.length} public addresses are taken, so the packet is dropped.` });
          return;
        }
        const outside = input.mode === 'pat' ? { ip: publics[0]!, port: nextPort++ } : { ip: publics[entries.length]!, port: ev.src.port };
        entries.push({ inside: { ...ev.src }, outside, remotes: [], created: step });
        k = entries.length - 1;
        action = 'new entry';
      }
      const e = entries[k]!;
      const r = fmt(ev.dst);
      if (!e.remotes.includes(r)) e.remotes.push(r);
      const src = input.mode === 'pat' ? e.outside : { ip: e.outside.ip, port: ev.src.port };
      rows.push({
        step,
        dir: 'out',
        before,
        after: { src, dst: ev.dst },
        action,
        entry: k,
        note: `${step}. Out: source ${fmt(ev.src)} is rewritten to ${fmt(src)}${action === 'new entry' ? ` (new entry ${k + 1})` : ` (entry ${k + 1} reused)`}, then sent to ${fmt(ev.dst)}.`,
      });
      return;
    }
    // Inbound: find the entry for the destination.
    const k = entries.findIndex((e) => e.outside.ip === ev.dst.ip && (input.mode === 'pool' || e.outside.port === ev.dst.port));
    if (k < 0) {
      rows.push({ step, dir: 'in', before, after: null, action: 'dropped', entry: null, note: `${step}. In to ${fmt(ev.dst)}: no entry for ${input.mode === 'pat' ? `port ${ev.dst.port}` : ev.dst.ip}, so the packet is dropped (nobody inside asked for it).` });
      return;
    }
    const e = entries[k]!;
    if (!e.remotes.includes(fmt(ev.src))) {
      rows.push({ step, dir: 'in', before, after: null, action: 'dropped', entry: k, note: `${step}. In from ${fmt(ev.src)}: entry ${k + 1} exists, but ${fmt(e.inside)} never sent to ${fmt(ev.src)}, so the packet is dropped.` });
      return;
    }
    const dst = input.mode === 'pat' ? e.inside : { ip: e.inside.ip, port: ev.dst.port };
    rows.push({ step, dir: 'in', before, after: { src: ev.src, dst }, action: 'translated', entry: k, note: `${step}. In: reply from ${fmt(ev.src)} matches entry ${k + 1}; destination ${fmt(ev.dst)} is rewritten to ${fmt(dst)}.` });
  });
  const sentOut = rows.filter((r) => r.dir === 'out' && r.action !== 'dropped').length;
  const letIn = rows.filter((r) => r.dir === 'in' && r.action !== 'dropped').length;
  const dropped = rows.filter((r) => r.action === 'dropped').length;
  const insideHosts = new Set(entries.map((e) => e.inside.ip)).size;
  const steps = [
    input.mode === 'pat'
      ? `PAT: every inside socket shares ${publics[0]}; new entries take ports ${input.startPort}, ${input.startPort + 1}, …`
      : `Dynamic NAT: inside hosts take ${publics.join(', ')} in turn and keep their own ports.`,
    ...rows.map((r) => r.note),
    `NAT table: ${entries.length ? entries.map((e, i) => `${i + 1}) ${input.mode === 'pat' ? fmt(e.inside) : e.inside.ip} ↔ ${input.mode === 'pat' ? fmt(e.outside) : e.outside.ip}`).join('; ') : 'empty'}.`,
  ];
  const pl = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const answer = `${pl(rows.length, 'packet')}: ${sentOut} sent out, ${letIn} let in, ${dropped} dropped. ${pl(entries.length, 'NAT entry').replace('entrys', 'entries')} for ${pl(insideHosts, 'inside host')} on ${pl(input.mode === 'pat' ? 1 : publics.length, 'public address').replace('addresss', 'addresses')}.`;
  return { input, publicIps: publics, rows, entries, sentOut, letIn, dropped, insideHosts, steps, answer };
}

export function showNatSocket(s: NatSocket): string {
  return fmt(s);
}
