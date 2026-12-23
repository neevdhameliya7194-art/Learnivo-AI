/**
 * DNS: how a name becomes an address. A resolver asks the root, the top-level domain and the
 * domain's own server, keeps every answer for its time to live (TTL), and starts as far down as
 * its cache allows. Deterministic, no AI.
 */
export interface DnsInput {
  queries: { t: number; name: string }[];
  /** Time to live of the address and of the two referrals, seconds. */
  ttlA: number;
  ttlNs: number;
  ttlTld: number;
  /** Round trips in ms: computer to resolver, and resolver to root, top level and domain server. */
  rtt: [number, number, number, number];
  /** The first name moves to a new address at this time, s. */
  move: number | null;
}

export interface DnsStep {
  server: 'root' | 'tld' | 'auth';
  who: string;
  ms: number;
  says: string;
}

export interface DnsRecord {
  key: string;
  type: 'NS' | 'A';
  text: string;
  /** Seconds it may still be used. */
  left: number;
}

export interface DnsRow {
  t: number;
  name: string;
  steps: DnsStep[];
  ms: number;
  address: string;
  /** The cache gave an address that is no longer right. */
  stale: boolean;
  cache: DnsRecord[];
  note: string;
}

export interface DnsResult {
  input: DnsInput;
  rows: DnsRow[];
  asked: { root: number; tld: number; auth: number };
  average: number;
  /** Average without any cache in the resolver. */
  uncached: number;
  lines: string[];
  answer: string;
}

export const DNS_LIMITS = { queries: 10, time: 1_000_000, ttl: 1_000_000, rtt: 2000 } as const;

const num4 = (x: number) => String(Number(x.toPrecision(4)));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const times = (n: number) => (n === 0 ? 'never' : n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

export function parseDns(f: { queries: string; ttlA: string; ttlNs: string; ttlTld: string; rtt: string; move: string }): { values?: DnsInput; error?: string } {
  const L = DNS_LIMITS;
  const queries: DnsInput['queries'] = [];
  for (const row of f.queries.split(/[\n;]+/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^(\d+)\s+(\S+)$/.exec(row);
    if (!m) return { error: `“${row}” is not clear. Write a time in seconds and a name, such as 60 www.learn.com.` };
    const [t, name] = [Number(m[1]), m[2]!.toLowerCase().replace(/\.$/, '')];
    if (t > L.time) return { error: `Times may be at most ${L.time} s.` };
    if (name.length > 30 || !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(name)) return { error: `“${m[2]}” is not a name with dots, such as www.learn.com, of at most 30 characters.` };
    if (queries.length && t < queries.at(-1)!.t) return { error: 'Write the lookups in order of time.' };
    queries.push({ t, name });
  }
  if (!queries.length) return { error: 'Write at least one lookup.' };
  if (queries.length > L.queries) return { error: `Use at most ${L.queries} lookups.` };
  const whole = (t: string, max: number) => (/^\d+$/.test(t.trim()) && Number(t) <= max ? Number(t) : null);
  const ttls = [f.ttlA, f.ttlNs, f.ttlTld].map((t) => whole(t, L.ttl));
  if (ttls.some((t) => t === null)) return { error: `Each TTL must be a whole number of seconds from 0 to ${L.ttl}.` };
  const rtt = f.rtt.split(/[\s,]+/).filter(Boolean).map((t) => whole(t, L.rtt));
  if (rtt.length !== 4 || rtt.some((t) => t === null)) return { error: `Give four round trips from 0 to ${L.rtt} ms: to the resolver, the root, the top level and the domain server.` };
  const move = f.move.trim() ? whole(f.move, L.time) : null;
  if (f.move.trim() && move === null) return { error: 'The time of the move must be a whole number of seconds. Leave it empty for no move.' };
  return { values: { queries, ttlA: ttls[0]!, ttlNs: ttls[1]!, ttlTld: ttls[2]!, rtt: rtt as DnsInput['rtt'], move } };
}

/** The top-level domain and the domain of a name: www.learn.com gives com and learn.com. */
export function dnsParts(name: string): { tld: string; domain: string } {
  const p = name.split('.');
  return { tld: p.at(-1)!, domain: p.slice(-2).join('.') };
}

export function solveDns(input: DnsInput): DnsResult {
  const { queries, ttlA, ttlNs, ttlTld, rtt, move } = input;
  const names = [...new Set(queries.map((q) => q.name))];
  // Made-up addresses from the range set aside for examples.
  const address = (name: string, t: number) => `192.0.2.${10 + names.indexOf(name) + (move !== null && name === names[0] && t >= move ? 100 : 0)}`;
  let store: { key: string; type: 'NS' | 'A'; text: string; until: number }[] = [];
  const asked = { root: 0, tld: 0, auth: 0 };
  const rows: DnsRow[] = queries.map(({ t, name }) => {
    store = store.filter((r) => r.until > t);
    const find = (type: 'NS' | 'A', key: string) => store.find((r) => r.type === type && r.key === key);
    const keep = (type: 'NS' | 'A', key: string, text: string, ttl: number) => ttl > 0 && store.push({ key, type, text, until: t + ttl });
    const { tld, domain } = dnsParts(name);
    const steps: DnsStep[] = [];
    const hit = find('A', name);
    let start = 'It has the address in its cache, so it answers at once.';
    if (!hit) {
      const knowsDomain = find('NS', domain);
      const knowsTld = find('NS', tld);
      start = knowsDomain ? `It still knows the server of ${domain} and goes straight there.` : knowsTld ? `It still knows the servers of .${tld} and starts there.` : 'Nothing useful is in its cache, so it starts at the root.';
      if (!knowsDomain && !knowsTld) {
        steps.push({ server: 'root', who: 'root', ms: rtt[1], says: `Ask the servers of .${tld}` });
        asked.root++;
        keep('NS', tld, `servers of .${tld}`, ttlTld);
      }
      if (!knowsDomain) {
        steps.push({ server: 'tld', who: `.${tld}`, ms: rtt[2], says: `Ask the server of ${domain}` });
        asked.tld++;
        keep('NS', domain, `server of ${domain}`, ttlNs);
      }
      steps.push({ server: 'auth', who: domain, ms: rtt[3], says: address(name, t) });
      asked.auth++;
      keep('A', name, address(name, t), ttlA);
    }
    const got = hit ? hit.text : address(name, t);
    const stale = got !== address(name, t);
    const ms = rtt[0] + steps.reduce((a, s) => a + s.ms, 0);
    return {
      t,
      name,
      steps,
      ms,
      address: got,
      stale,
      cache: store.map((r) => ({ key: r.key, type: r.type, text: r.text, left: r.until - t })),
      note: `At ${t} s: ${name}? The computer asks its resolver. ${start} Time: ${[rtt[0], ...steps.map((s) => s.ms)].join(' + ')}${steps.length ? ` = ${ms}` : ''} ms.${stale ? ` The address is out of date: the site has moved to ${address(name, t)}.` : ''}`,
    };
  });
  const n = rows.length;
  const average = rows.reduce((a, r) => a + r.ms, 0) / n;
  const uncached = rtt[0] + rtt[1] + rtt[2] + rtt[3];
  const hits = rows.filter((r) => !r.steps.length).length;
  const stale = rows.filter((r) => r.stale).length;
  return {
    input,
    rows,
    asked,
    average,
    uncached,
    lines: [
      `Lookups: ${rows.map((r) => `${r.t} s: ${r.ms} ms`).join(', ')}.`,
      `The root was asked ${times(asked.root)}, the top level ${times(asked.tld)} and a domain’s own server ${times(asked.auth)}.`,
      `Average: ${num4(average)} ms. With no cache every lookup would take ${rtt.join(' + ')} = ${uncached} ms.`,
      ...(move === null
        ? []
        : [`${names[0]} moves at ${move} s. ${stale ? `${plural(stale, 'lookup')} after that still got the old address.` : 'No lookup got the old address after that.'} In the worst case the cache gives the old one for almost ${ttlA} s, the TTL of the address.`]),
    ],
    answer: `${hits || 'None'} of ${plural(n, 'lookup')} came straight from the cache. The average time is ${num4(average)} ms${average < uncached ? ` instead of ${uncached} ms` : ', the same as with no cache'}.`,
  };
}
