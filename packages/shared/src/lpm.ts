/**
 * IPv4 forwarding by longest prefix match: a destination goes to the next hop of the matching
 * route with the longest prefix (the most specific route); 0.0.0.0/0 is the default route.
 * Also the smallest single block that covers every non-default route (route aggregation, or
 * supernetting) and whether that block covers exactly those routes or more. Deterministic, no AI.
 */

export const LPM_LIMITS = { maxRoutes: 10, maxAddresses: 8 } as const;

export interface LpmRoute {
  /** Network address as a 32-bit unsigned number. */
  net: number;
  len: number;
  hop: string;
  text: string;
}

export interface LpmInput {
  routes: LpmRoute[];
  /** Destinations as 32-bit unsigned numbers. */
  addresses: number[];
}

export interface LpmMatch {
  address: number;
  addressText: string;
  /** Route indices that match, in typed order. */
  matches: number[];
  /** The longest match, or −1 when nothing matches. */
  chosen: number;
  /** For each route, the first bit (0–31) where the address differs inside the prefix, or −1 if it matches. */
  firstDiff: number[];
  note: string;
}

export interface LpmResult {
  input: LpmInput;
  results: LpmMatch[];
  /** Smallest block covering every non-default route, or null with fewer than two of them. */
  aggregate: { net: number; len: number; text: string; exact: boolean; covered: number; size: number } | null;
  answer: string;
}

export const ipText = (n: number) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
const mask = (len: number) => (len === 0 ? 0 : (0xffffffff << (32 - len)) >>> 0);
/** The 32 bits of an address, most significant first. */
export const ipBits = (n: number) => Array.from({ length: 32 }, (_, i) => (n >>> (31 - i)) & 1);

function parseIp(text: string): number | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  if (parts.some((p) => p > 255)) return null;
  return (((parts[0]! << 24) >>> 0) + (parts[1]! << 16) + (parts[2]! << 8) + parts[3]!) >>> 0;
}

export function parseLpm(routesText: string, addressesText: string): { values?: LpmInput; error?: string } {
  const items = routesText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!items.length) return { error: 'Type the routing table, such as 200.23.16.0/20 R1; 0.0.0.0/0 ISP.' };
  if (items.length > LPM_LIMITS.maxRoutes) return { error: `Use at most ${LPM_LIMITS.maxRoutes} routes.` };
  const routes: LpmRoute[] = [];
  for (const item of items) {
    const m = /^(\S+)\/(\d{1,2})\s+([A-Za-z][A-Za-z0-9_-]{0,11})$/.exec(item);
    if (!m) return { error: `"${item}" should be a prefix and a next hop, such as 10.1.0.0/16 R2.` };
    const net = parseIp(m[1]!);
    if (net === null) return { error: `${m[1]} is not an IPv4 address: four numbers from 0 to 255 with dots.` };
    const len = Number(m[2]);
    if (len > 32) return { error: `/${len} is too long: a prefix has 0 to 32 bits.` };
    const fixed = (net & mask(len)) >>> 0;
    if (fixed !== net) return { error: `${m[1]}/${len} has host bits set: its network address is ${ipText(fixed)}/${len}.` };
    if (routes.some((r) => r.net === net && r.len === len)) return { error: `${ipText(net)}/${len} is in the table twice.` };
    routes.push({ net, len, hop: m[3]!, text: `${ipText(net)}/${len}` });
  }
  const addrs = addressesText
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!addrs.length) return { error: 'Type at least one destination address, such as 200.23.18.5.' };
  if (addrs.length > LPM_LIMITS.maxAddresses) return { error: `Use at most ${LPM_LIMITS.maxAddresses} destination addresses.` };
  const addresses: number[] = [];
  for (const a of addrs) {
    const v = parseIp(a);
    if (v === null) return { error: `${a} is not an IPv4 address: four numbers from 0 to 255 with dots.` };
    addresses.push(v);
  }
  return { values: { routes, addresses } };
}

export function solveLpm(input: LpmInput): LpmResult {
  const { routes, addresses } = input;
  const results: LpmMatch[] = addresses.map((address) => {
    const firstDiff = routes.map((r) => {
      for (let i = 0; i < r.len; i++) if (((address >>> (31 - i)) & 1) !== ((r.net >>> (31 - i)) & 1)) return i;
      return -1;
    });
    const matches = routes.map((_, i) => i).filter((i) => firstDiff[i] === -1);
    let chosen = -1;
    for (const i of matches) if (chosen === -1 || routes[i]!.len > routes[chosen]!.len) chosen = i;
    const addressText = ipText(address);
    const note =
      chosen === -1
        ? `${addressText} matches no route and there is no default route, so the router drops it (ICMP destination unreachable).`
        : matches.length === 1
          ? `${addressText} matches only ${routes[chosen]!.text}, so it goes to ${routes[chosen]!.hop}.`
          : `${addressText} matches ${matches.length} routes (${matches.map((i) => routes[i]!.text).join(', ')}); the longest is /${routes[chosen]!.len}, so it goes to ${routes[chosen]!.hop}.`;
    return { address, addressText, matches, chosen, firstDiff, note };
  });

  const real = routes.filter((r) => r.len > 0);
  let aggregate: LpmResult['aggregate'] = null;
  if (real.length >= 2) {
    let len = Math.min(...real.map((r) => r.len));
    while (len > 0 && !real.every((r) => ((r.net & mask(len)) >>> 0) === ((real[0]!.net & mask(len)) >>> 0))) len--;
    const net = (real[0]!.net & mask(len)) >>> 0;
    const size = 2 ** (32 - len);
    // Prefixes are nested or disjoint, so the outermost routes never overlap.
    const outer = real.filter((r) => !real.some((o) => o !== r && o.len < r.len && ((r.net & mask(o.len)) >>> 0) === o.net));
    const covered = outer.reduce((s, r) => s + 2 ** (32 - r.len), 0);
    aggregate = { net, len, text: `${ipText(net)}/${len}`, exact: covered === size, covered, size };
  }
  const answer = `${results.length} destination${results.length === 1 ? '' : 's'}: ${results.map((r) => (r.chosen === -1 ? `${r.addressText} dropped` : `${r.addressText} → ${routes[r.chosen]!.hop} (/${routes[r.chosen]!.len})`)).join(', ')}.`;
  return { input, results, aggregate, answer };
}
