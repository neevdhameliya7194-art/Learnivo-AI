import { describe, expect, it } from 'vitest';
import { FIREWALL_EXAMPLES, firewallRuleText, parseFirewall, solveFirewall, type FirewallFields } from '../src/firewall';

const base = FIREWALL_EXAMPLES[0]!.fields;
const run = (f: Partial<FirewallFields>) => {
  const p = parseFirewall({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveFirewall(p.values);
};
const err = (f: Partial<FirewallFields>) => parseFirewall({ ...base, ...f }).error;
let seed = 23;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
const one = <X,>(v: readonly X[]) => v[rnd(v.length)]!;

describe('Firewall rules', () => {
  it('the first rule that fits decides', () => {
    expect(run({}).decided).toBe(3);
    expect(run({ source: '10.0.5.9' }).answer).toBe('The packet is denied by rule 1.');
    expect(run({ source: '11.0.7.9' }).answer).toBe('The packet is denied by the default.');
    expect(run({ source: '11.0.7.9', port: '443' }).steps.map((s) => s.fits)).toEqual([false, false, true]);
  });

  it('a broad rule on top hides a narrow one', () => {
    const r = run(FIREWALL_EXAMPLES[1]!.fields);
    expect(r.answer).toBe('The packet is allowed by rule 1. Rule 2 can never be used.');
    expect(r.unused[0]!.text).toBe('Rule 2 is never used: rule 1 catches all of its packets first, and the result is not what this rule says.');
    const lines = FIREWALL_EXAMPLES[1]!.fields.rules.split('\n');
    expect(run({ ...FIREWALL_EXAMPLES[1]!.fields, rules: [lines[1], lines[0], lines[2]].join('\n') }).answer).toBe('The packet is denied by rule 1.');
  });

  it('several rules together can hide one', () => {
    const r = run({ rules: 'allow tcp any 0-1000\nallow tcp any 1001-65535\nallow udp any any\ndeny any 10.0.0.0/8 any\ndeny any any any' });
    expect(r.unused.map((u) => u.rule)).toEqual([3, 4]);
    expect(r.unused[0]!.text).toContain('rules 1, 2 and 3 catch all');
    expect(run({ rules: 'allow tcp 0.0.0.0/1 any\nallow tcp 128.0.0.0/1 any\nallow tcp any 80' }).unused).toEqual([{ rule: 2, opposite: false, text: 'Rule 3 is never used: rules 1 and 2 catch all of its packets first.' }]);
  });

  it('unused rules agree with trying every packet in a small world', () => {
    // Only addresses 0.0.0.0 to 0.0.0.15 and ports 0 to 9 are used below, plus the rest seen as "any".
    for (let t = 0; t < 400; t++) {
      const rules = Array.from({ length: 2 + rnd(5) }, () => {
        const bits = one([28, 29, 30, 31, 32]);
        const size = 2 ** (32 - bits);
        const a = rnd(8);
        return `${one(['allow', 'deny'])} ${one(['tcp', 'udp', 'any'])} ${rnd(4) ? `0.0.0.${Math.floor(rnd(16) / size) * size}/${bits}` : 'any'} ${rnd(4) ? `${a}-${a + rnd(3)}` : 'any'}`;
      });
      const r = run({ rules: rules.join('\n') });
      const used = new Set<number>();
      for (const proto of ['tcp', 'udp'] as const)
        for (let a = 0; a < 17; a++)
          for (let port = 0; port < 12; port++) {
            const o = solveFirewall({ ...r.input, proto, address: a, port });
            if (o.decided >= 0) used.add(o.decided);
            const q = r.input.rules.find((x) => (x.proto === 'any' || x.proto === proto) && a >= x.from && a <= x.to && port >= x.portFrom && port <= x.portTo);
            expect(o.verdict).toBe(q ? q.action : 'deny');
          }
      expect(r.unused.map((u) => u.rule)).toEqual(rules.map((_, i) => i).filter((i) => !used.has(i)));
    }
  });

  it('taking an unused rule away changes nothing', () => {
    const f = FIREWALL_EXAMPLES[1]!.fields;
    const lines = f.rules.split('\n');
    for (const source of ['10.0.5.1', '10.9.9.9', '8.8.8.8']) for (const port of ['22', '53']) for (const proto of ['tcp', 'udp'] as const) expect(run({ ...f, source, port, proto, rules: [lines[0], lines[2]].join('\n') }).verdict).toBe(run({ ...f, source, port, proto }).verdict);
    expect(run(f).input.rules.map(firewallRuleText)).toEqual(lines);
  });

  it('clear mistakes', () => {
    expect(err({ rules: '' })).toBe('Type 1 to 8 rules, one on each line, such as allow tcp any 443.');
    expect(err({ rules: 'allow tcp any' })).toBe('Rule 1 needs four words: allow or deny, protocol, source, port.');
    expect(err({ rules: 'drop tcp any 80' })).toBe('Rule 1 must start with allow or deny, not "drop".');
    expect(err({ rules: 'allow icmp any 80' })).toBe('Rule 1: the protocol is tcp, udp or any, not "icmp".');
    expect(err({ rules: 'allow tcp 10.0.0.300 80' })).toBe('Rule 1: "10.0.0.300" is not a network. Write any, 10.0.5.0/24 or one address.');
    expect(err({ rules: 'allow tcp 10.0.5.1/24 80' })).toBe('Rule 1: 10.0.5.1/24 does not start a network. The address must have only 0 bits after the first 24.');
    expect(err({ rules: 'allow tcp any 90-80' })).toBe('Rule 1: "90-80" is not a port. Write any, 443 or 1000-2000.');
    expect(err({ source: '10.0.0' })).toBe('"10.0.0" is not an address for the packet. Write four numbers from 0 to 255, such as 10.0.7.9.');
    expect(err({ port: '70000' })).toBe('The port of the packet must be a whole number from 0 to 65535.');
  });
});
