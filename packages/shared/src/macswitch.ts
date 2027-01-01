/**
 * Learning Ethernet switch. Every frame teaches it one thing: the sender is behind the port on which
 * the frame came in. Then it looks for the receiver: known on another port → forward there; known on the
 * same port → filter (drop); unknown or broadcast (*) → flood to all other ports that are in use.
 * Several hosts on one port hang on a hub, so they hear each other's frames without the switch.
 * Entries that were not refreshed for longer than the ageing time are forgotten. Deterministic, no AI.
 */

export const SWITCH_LIMITS = { ports: 8, hosts: 10, events: 24 } as const;

export interface MacHost {
  name: string;
  port: number;
}

export type MacEvent = { kind: 'send'; from: string; to: string } | { kind: 'wait'; seconds: number } | { kind: 'move'; host: string; port: number };

export interface MacInput {
  hosts: MacHost[];
  age: number;
  events: MacEvent[];
}

export type MacAction = 'forward' | 'flood' | 'filter' | 'none';

export interface MacEntry {
  host: string;
  port: number;
  /** Second at which the entry was last refreshed. */
  at: number;
}

export interface MacStep {
  text: string;
  time: number;
  action: MacAction;
  from: string;
  to: string;
  /** Port on which the frame came in, or 0. */
  inPort: number;
  outPorts: number[];
  /** Did the receiver get the frame? (A broadcast is always delivered.) */
  delivered: boolean;
  hosts: MacHost[];
  table: MacEntry[];
  note: string;
}

export interface MacResult {
  input: MacInput;
  ports: number[];
  steps: MacStep[];
  counts: { forward: number; flood: number; filter: number };
  /** Frames sent out by the switch, and what a hub in its place would have sent. */
  copies: number;
  hubCopies: number;
  answer: string;
}

const list = (a: number[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

export function solveMac(input: MacInput): MacResult {
  let hosts = input.hosts;
  let table: MacEntry[] = [];
  let time = 0;
  const steps: MacStep[] = [];
  const all = new Set(input.hosts.map((h) => h.port));
  let hubCopies = 0;
  for (const e of input.events) {
    if (e.kind === 'wait') {
      time += e.seconds;
      const gone = table.filter((t) => time - t.at > input.age);
      table = table.filter((t) => time - t.at <= input.age);
      const note = `${e.seconds} second${e.seconds === 1 ? '' : 's'} pass. ${gone.length ? `Not heard for more than ${input.age} s, so forgotten: ${gone.map((g) => g.host).join(', ')}.` : 'No entry is old enough to be forgotten.'}`;
      steps.push({ text: `t${e.seconds}`, time, action: 'none', from: '', to: '', inPort: 0, outPorts: [], delivered: false, hosts, table, note });
      continue;
    }
    if (e.kind === 'move') {
      hosts = hosts.map((h) => (h.name === e.host ? { ...h, port: e.port } : h));
      all.add(e.port);
      const old = table.find((t) => t.host === e.host);
      const note = `${e.host} is plugged into port ${e.port}. ${old && old.port !== e.port ? `The switch does not notice: its table still says port ${old.port}.` : 'The table does not change.'}`;
      steps.push({ text: `m${e.host}${e.port}`, time, action: 'none', from: '', to: '', inPort: 0, outPorts: [], delivered: false, hosts, table, note });
      continue;
    }
    const port = hosts.find((h) => h.name === e.from)!.port;
    const known = table.find((t) => t.host === e.from);
    const learn = !known ? `It learns: ${e.from} is on port ${port}.` : known.port !== port ? `It corrects its table: ${e.from} is now on port ${port}, not ${known.port}.` : `It knew that ${e.from} is on port ${port}.`;
    table = [...table.filter((t) => t.host !== e.from), { host: e.from, port, at: time }].sort((a, b) => (a.host < b.host ? -1 : 1));
    const others = [...new Set(hosts.map((h) => h.port))].filter((p) => p !== port).sort((a, b) => a - b);
    hubCopies += others.length;
    const goal = e.to === '*' ? undefined : table.find((t) => t.host === e.to);
    const real = hosts.find((h) => h.name === e.to)?.port;
    const action: MacAction = !goal ? 'flood' : goal.port === port ? 'filter' : 'forward';
    const outPorts = action === 'flood' ? others : action === 'forward' ? [goal!.port] : [];
    const delivered = e.to === '*' || real === port || outPorts.includes(real!);
    let what: string;
    if (action === 'flood') what = `${e.to === '*' ? 'A broadcast' : `${e.to} is not in the table, so the frame`} goes to every other port in use${others.length ? ` (${list(others)})` : ', but there is none'}.`;
    else if (action === 'forward') what = `${e.to} is on port ${goal!.port}, so the frame goes only there.`;
    else what = `${e.to} is on the same port, so the switch drops the frame${delivered ? `: ${e.to} has already heard it on the hub` : ''}.`;
    if (!delivered) what += ` But ${e.to} has moved to port ${real}, so the frame is lost.`;
    steps.push({ text: `${e.from}>${e.to}`, time, action, from: e.from, to: e.to, inPort: port, outPorts, delivered, hosts, table, note: `${e.from} sends to ${e.to === '*' ? 'everyone' : e.to}. ${learn} ${what}` });
  }
  const n = (a: MacAction) => steps.filter((s) => s.action === a).length;
  const counts = { forward: n('forward'), flood: n('flood'), filter: n('filter') };
  const frames = counts.forward + counts.flood + counts.filter;
  const lost = steps.filter((s) => s.action !== 'none' && !s.delivered).length;
  const answer = `${frames} frame${frames === 1 ? '' : 's'}: ${counts.flood} flooded, ${counts.forward} forwarded to one port, ${counts.filter} dropped as local.${lost ? ` ${lost} ${lost === 1 ? 'was' : 'were'} lost.` : ''}`;
  return { input, ports: [...all].sort((a, b) => a - b), steps, counts, copies: steps.reduce((s, x) => s + x.outPorts.length, 0), hubCopies, answer };
}

export function parseMac(t: { hosts: string; age: string; events: string }): { values?: MacInput; error?: string } {
  const L = SWITCH_LIMITS;
  const words = (s: string) => s.toUpperCase().split(/[\s,;]+/).filter(Boolean);
  const hs = words(t.hosts);
  if (hs.length < 2) return { error: 'Type at least two hosts with their ports, such as A1 B2 C3.' };
  if (hs.length > L.hosts) return { error: `Use at most ${L.hosts} hosts.` };
  const hosts: MacHost[] = [];
  for (const w of hs) {
    const m = /^([A-Z])([1-8])$/.exec(w);
    if (!m) return { error: `“${w}” is not a host. Use one letter and a port from 1 to ${L.ports}, such as A1.` };
    if (hosts.some((h) => h.name === m[1])) return { error: `Host ${m[1]} is there twice.` };
    hosts.push({ name: m[1]!, port: Number(m[2]) });
  }
  const age = /^\d{1,5}$/.test(t.age.trim()) ? Number(t.age) : NaN;
  if (!(age >= 1 && age <= 10000)) return { error: 'The ageing time must be 1 to 10000 seconds.' };
  const es = words(t.events);
  if (!es.length) return { error: 'Type what happens, such as A>B B>A.' };
  if (es.length > L.events) return { error: `Use at most ${L.events} events.` };
  const events: MacEvent[] = [];
  for (const w of es) {
    const send = /^([A-Z])>([A-Z*])$/.exec(w);
    const wait = /^T(\d{1,5})$/.exec(w);
    const move = /^M([A-Z])([1-8])$/.exec(w);
    const name = send?.[1] ?? move?.[1];
    const missing = [name, send?.[2]].find((x) => x && x !== '*' && !hosts.some((h) => h.name === x));
    if (missing) return { error: `There is no host ${missing}.` };
    if (send) {
      if (send[1] === send[2]) return { error: `${send[1]} cannot send to itself.` };
      events.push({ kind: 'send', from: send[1]!, to: send[2]! });
    } else if (wait && Number(wait[1]) > 0) events.push({ kind: 'wait', seconds: Number(wait[1]) });
    else if (move) events.push({ kind: 'move', host: move[1]!, port: Number(move[2]) });
    else return { error: `“${w}” is not an event. Use A>B (frame), A>* (broadcast), t60 (wait 60 s) or mB4 (plug B into port 4).` };
  }
  return { values: { hosts, age, events } };
}
