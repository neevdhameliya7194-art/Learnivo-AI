/**
 * A packet filter: an ordered list of rules (action, protocol, source network, destination port)
 * in front of one server. The first rule that fits a packet decides; if none fits, the default does.
 * A rule is never used when earlier rules catch every packet it could catch. That is checked
 * exactly: the borders of all rules cut the sources and the ports into ranges, inside which every
 * packet is treated alike, so one packet of each range is enough. Deterministic, no AI.
 */

export const FIREWALL_LIMITS = { rules: 8 } as const;

export interface FirewallRule {
  action: 'allow' | 'deny';
  proto: 'tcp' | 'udp' | 'any';
  /** First and last address, as numbers, and the text to show. */
  from: number;
  to: number;
  source: string;
  portFrom: number;
  portTo: number;
}

export interface FirewallInput {
  rules: FirewallRule[];
  fallback: 'allow' | 'deny';
  proto: 'tcp' | 'udp';
  source: string;
  address: number;
  port: number;
}

export interface FirewallFields {
  rules: string;
  fallback: 'allow' | 'deny';
  proto: 'tcp' | 'udp';
  source: string;
  port: string;
}

export interface FirewallStep {
  /** Index of the rule, or the number of rules for the default. */
  rule: number;
  proto: boolean;
  source: boolean;
  port: boolean;
  fits: boolean;
  note: string;
}

export interface FirewallResult {
  input: FirewallInput;
  steps: FirewallStep[];
  /** The rule that decided, or −1 for the default. */
  decided: number;
  verdict: 'allow' | 'deny';
  /** Rules that can never decide, with the reason. */
  unused: { rule: number; opposite: boolean; text: string }[];
  answer: string;
}

export const FIREWALL_EXAMPLES: { label: string; fields: FirewallFields }[] = [
  { label: 'Web server', fields: { rules: 'deny any 10.0.5.0/24 any\nallow tcp any 80\nallow tcp any 443\nallow tcp 10.0.0.0/8 22', fallback: 'deny', proto: 'tcp', source: '10.0.7.9', port: '22' } },
  { label: 'Wrong order', fields: { rules: 'allow tcp 10.0.0.0/8 any\ndeny tcp 10.0.5.0/24 22\nallow udp any 53', fallback: 'deny', proto: 'tcp', source: '10.0.5.20', port: '22' } },
  { label: 'Nothing fits', fields: { rules: 'allow tcp any 443\nallow udp any 53\ndeny tcp any 1-1023', fallback: 'deny', proto: 'udp', source: '203.0.113.7', port: '123' } },
];

const ip = (s: string): number | null => {
  const p = s.split('.');
  if (p.length !== 4 || !p.every((x) => /^(0|[1-9]\d{0,2})$/.test(x) && Number(x) < 256)) return null;
  return p.reduce((a, x) => a * 256 + Number(x), 0);
};
const LAST = 2 ** 32 - 1;

export function firewallRuleText(q: FirewallRule): string {
  const port = q.portFrom === 0 && q.portTo === 65535 ? 'any' : q.portFrom === q.portTo ? String(q.portFrom) : `${q.portFrom}-${q.portTo}`;
  return `${q.action} ${q.proto} ${q.source} ${port}`;
}

export function parseFirewall(f: FirewallFields): { values?: FirewallInput; error?: string } {
  const lines = f.rules.split(/[;\n]+/).map((l) => l.trim().toLowerCase()).filter(Boolean);
  if (lines.length < 1 || lines.length > FIREWALL_LIMITS.rules) return { error: `Type 1 to ${FIREWALL_LIMITS.rules} rules, one on each line, such as allow tcp any 443.` };
  const rules: FirewallRule[] = [];
  for (const [i, l] of lines.entries()) {
    const w = l.split(/\s+/);
    if (w.length !== 4) return { error: `Rule ${i + 1} needs four words: allow or deny, protocol, source, port.` };
    const [action, proto, source, port] = w as [string, string, string, string];
    if (action !== 'allow' && action !== 'deny') return { error: `Rule ${i + 1} must start with allow or deny, not "${action}".` };
    if (proto !== 'tcp' && proto !== 'udp' && proto !== 'any') return { error: `Rule ${i + 1}: the protocol is tcp, udp or any, not "${proto}".` };
    let [from, to, shown] = [0, LAST, 'any'];
    if (source !== 'any') {
      const [a, bits = '32', more] = source.split('/');
      const base = ip(a!);
      if (base === null || more !== undefined || !/^\d{1,2}$/.test(bits) || Number(bits) > 32) return { error: `Rule ${i + 1}: "${source}" is not a network. Write any, 10.0.5.0/24 or one address.` };
      const size = 2 ** (32 - Number(bits));
      if (base % size) return { error: `Rule ${i + 1}: ${source} does not start a network. The address must have only 0 bits after the first ${Number(bits)}.` };
      [from, to, shown] = [base, base + size - 1, source];
    }
    const m = port === 'any' ? ['', '0', '65535'] : /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(port);
    const [p1, p2] = m ? [Number(m[1]), Number(m[2] ?? m[1])] : [1, 0];
    if (p1 > p2 || p2 > 65535) return { error: `Rule ${i + 1}: "${port}" is not a port. Write any, 443 or 1000-2000.` };
    rules.push({ action, proto, from, to, source: shown, portFrom: p1, portTo: p2 });
  }
  const address = ip(f.source.trim());
  if (address === null) return { error: `"${f.source.trim()}" is not an address for the packet. Write four numbers from 0 to 255, such as 10.0.7.9.` };
  if (!/^\d{1,5}$/.test(f.port.trim()) || Number(f.port) > 65535) return { error: 'The port of the packet must be a whole number from 0 to 65535.' };
  return { values: { rules, fallback: f.fallback, proto: f.proto, source: f.source.trim(), address, port: Number(f.port) } };
}

const fits = (q: FirewallRule, proto: string, address: number, port: number) => (q.proto === 'any' || q.proto === proto) && address >= q.from && address <= q.to && port >= q.portFrom && port <= q.portTo;

export function solveFirewall(input: FirewallInput): FirewallResult {
  const { rules, fallback, proto, source, address, port } = input;
  const steps: FirewallStep[] = [];
  let decided = -1;
  for (const [i, q] of rules.entries()) {
    const s = { proto: q.proto === 'any' || q.proto === proto, source: address >= q.from && address <= q.to, port: port >= q.portFrom && port <= q.portTo };
    const ok = s.proto && s.source && s.port;
    const why = [...(s.proto ? [] : [`it is for ${q.proto}, not ${proto}`]), ...(s.source ? [] : [`${source} is not in ${q.source}`]), ...(s.port ? [] : [`port ${port} is not ${q.portFrom === q.portTo ? q.portFrom : `in ${q.portFrom}-${q.portTo}`}`])];
    steps.push({ rule: i, ...s, fits: ok, note: ok ? `Rule ${i + 1} fits. The packet is ${q.action === 'allow' ? 'allowed' : 'denied'}, and the rules below are not read.` : `Rule ${i + 1} does not fit: ${why.join(', and ')}. Go on.` });
    if (ok) {
      decided = i;
      break;
    }
  }
  if (decided < 0) steps.push({ rule: rules.length, proto: true, source: true, port: true, fits: true, note: `No rule fits, so the default decides: ${fallback}.` });
  const verdict = decided < 0 ? fallback : rules[decided]!.action;

  // One packet for each range between borders.
  const starts = (a: number[], b: number[]) => [...new Set([0, ...a, ...b.map((v) => v + 1)])];
  const addresses = starts(rules.map((q) => q.from), rules.map((q) => q.to)).filter((v) => v <= LAST);
  const ports = starts(rules.map((q) => q.portFrom), rules.map((q) => q.portTo)).filter((v) => v <= 65535);
  const used = new Set<number>();
  const catchers = rules.map(() => new Set<number>());
  for (const pr of ['tcp', 'udp'])
    for (const a of addresses)
      for (const p of ports) {
        const first = rules.findIndex((q) => fits(q, pr, a, p));
        if (first < 0) continue;
        used.add(first);
        rules.forEach((q, i) => i > first && fits(q, pr, a, p) && catchers[i]!.add(first));
      }
  const unused = rules.flatMap((q, i) => {
    if (used.has(i)) return [];
    const by = [...catchers[i]!].sort((a, b) => a - b);
    const opposite = by.some((k) => rules[k]!.action !== q.action);
    const who = by.length > 1 ? `rules ${by.slice(0, -1).map((k) => k + 1).join(', ')} and ${by.at(-1)! + 1} catch` : `rule ${by[0]! + 1} catches`;
    return [{ rule: i, opposite, text: `Rule ${i + 1} is never used: ${who} all of its packets first${opposite ? ', and the result is not what this rule says' : ''}.` }];
  });
  const answer = `The packet is ${verdict === 'allow' ? 'allowed' : 'denied'} by ${decided < 0 ? 'the default' : `rule ${decided + 1}`}.${unused.length ? ` ${unused.length === 1 ? `Rule ${unused[0]!.rule + 1} can never be used.` : `Rules ${unused.map((u) => u.rule + 1).join(', ')} can never be used.`}` : ''}`;
  return { input, steps, decided, verdict, unused, answer };
}
