/**
 * Edge chasing (Chandy–Misra–Haas, the AND model): finding a deadlock whose cycle crosses sites.
 * No site knows the whole wait-for graph. A blocked process i starts a probe. A probe (i, j, k)
 * goes from the site of j to the site of k along the wait j → k. A process that receives a probe
 * of i for the first time passes it on along everything it waits for; if the probe comes back
 * to i, there is a deadlock. Deterministic, no AI.
 */

export const EDGECHASE_LIMITS = { maxSites: 4, maxPerSite: 4, maxWaits: 20 } as const;

export interface EdgeChaseInput {
  /** Process numbers at each site. */
  sites: number[][];
  waits: [number, number][];
  start: number;
}

export interface EdgeStep {
  kind: 'start' | 'local' | 'probe' | 'found' | 'end';
  /** The wait being followed. */
  edge: [number, number] | null;
  /** Processes known to be waited for, directly or not, by the initiator. */
  reached: number[];
  /** Probes sent so far. */
  probes: number;
  note: string;
}

export interface EdgeChaseResult {
  input: EdgeChaseInput;
  steps: EdgeStep[];
  probes: number;
  deadlock: boolean;
  /** The cycle through the initiator, starting and ending with it. */
  cycle: number[];
  /** A cycle that the initiator waits for but is not part of. */
  otherCycle: number[];
  remoteWaits: number;
  answer: string;
}

export const EDGECHASE_EXAMPLES = [
  { label: 'Cycle over three sites', sites: '1 2\n3 4\n5 6', waits: '1>2 2>3 3>4 4>5 5>6 6>1', start: '1' },
  { label: 'No cycle', sites: '1 2\n3 4\n5 6', waits: '1>2 2>3 2>5 3>4 5>6 6>4', start: '1' },
  { label: 'Waiting for a cycle', sites: '1 2\n3 4', waits: '1>2 2>3 3>4 4>2', start: '1' },
  { label: 'Inside one site', sites: '1 2 3\n4', waits: '1>2 2>3 3>1 2>4', start: '1' },
] as const;

export function parseEdgeChase(sitesText: string, waitsText: string, startText: string): { values?: EdgeChaseInput; error?: string } {
  const L = EDGECHASE_LIMITS;
  const proc = (s: string) => (/^p?\d{1,2}$/i.test(s) ? Number(s.replace(/^p/i, '')) : NaN);
  const lines = sitesText.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > L.maxSites) return { error: `Give 2 to ${L.maxSites} sites, one on each line.` };
  const sites = lines.map((l) => l.split(/[\s,]+/).filter(Boolean).map(proc));
  if (sites.some((s) => s.some((v) => !Number.isFinite(v)))) return { error: 'List the process numbers of each site, such as 1 2.' };
  if (sites.some((s) => s.length > L.maxPerSite)) return { error: `A site holds at most ${L.maxPerSite} processes here.` };
  const all = sites.flat();
  const twice = all.find((v, i) => all.indexOf(v) !== i);
  if (twice !== undefined) return { error: `Process ${twice} is listed twice.` };
  const waits: [number, number][] = [];
  for (const w of waitsText.split(/[\s,]+/).filter(Boolean)) {
    const [a, b, more] = w.split(/->|>|→/);
    const e: [number, number] = [proc(a ?? ''), proc(b ?? '')];
    if (more !== undefined || e.some((v) => !Number.isFinite(v))) return { error: `“${w}” is not a wait. Write 1>2 when process 1 waits for process 2.` };
    const missing = e.find((v) => !all.includes(v));
    if (missing !== undefined) return { error: `Process ${missing} is not at any site.` };
    if (e[0] === e[1]) return { error: `Process ${e[0]} cannot wait for itself.` };
    if (!waits.some((x) => x[0] === e[0] && x[1] === e[1])) waits.push(e);
  }
  if (!waits.length) return { error: 'Give at least one wait, such as 1>2.' };
  if (waits.length > L.maxWaits) return { error: `Use at most ${L.maxWaits} waits.` };
  const start = proc(startText.trim());
  if (!all.includes(start)) return { error: 'The process that starts the check must be at one of the sites.' };
  return { values: { sites, waits, start } };
}

export function solveEdgeChase(input: EdgeChaseInput): EdgeChaseResult {
  const { sites, waits, start } = input;
  const site = (p: number) => sites.findIndex((s) => s.includes(p));
  const next = (p: number) => waits.filter((w) => w[0] === p).map((w) => w[1]);
  const reached: number[] = [start];
  const parent = new Map<number, number>();
  const steps: EdgeStep[] = [];
  let probes = 0;
  const add = (kind: EdgeStep['kind'], edge: EdgeStep['edge'], note: string) => steps.push({ kind, edge, reached: reached.slice(), probes, note });
  const first = next(start);
  add('start', null, first.length ? `P${start} at site ${site(start) + 1} has waited too long, so it asks: am I waiting for myself?` : `P${start} waits for nobody, so it cannot be deadlocked.`);
  const queue = [start];
  let cycle: number[] = [];
  while (queue.length && !cycle.length) {
    const j = queue.shift()!;
    for (const k of next(j)) {
      const remote = site(j) !== site(k);
      if (remote) probes++;
      const how = remote ? `Probe (${start}, ${j}, ${k}) goes from site ${site(j) + 1} to site ${site(k) + 1}` : `Site ${site(j) + 1} sees by itself that P${j} waits for P${k}`;
      if (k === start) {
        const path = [j];
        while (path[0] !== start) path.unshift(parent.get(path[0]!)!);
        cycle = [...path, start];
        add('found', [j, k], `${how}. P${start} started this check, so it is waiting for itself: deadlock.`);
        break;
      }
      if (reached.includes(k)) {
        add(remote ? 'probe' : 'local', [j, k], `${how}. P${k} was already reached, so nothing more is sent.`);
        continue;
      }
      reached.push(k);
      parent.set(k, j);
      queue.push(k);
      add(remote ? 'probe' : 'local', [j, k], `${how}. ${next(k).length ? `P${k} is blocked too, so the chase goes on from it.` : `P${k} is running, so the chase stops here.`}`);
    }
  }
  const deadlock = cycle.length > 0;
  // A cycle among the processes reached, for the note at the end.
  let otherCycle: number[] = [];
  if (!deadlock) {
    const state = new Map<number, 1 | 2>();
    const path: number[] = [];
    const dfs = (p: number) => {
      state.set(p, 1);
      path.push(p);
      for (const k of next(p)) {
        if (otherCycle.length) return;
        if (state.get(k) === 1) otherCycle = [...path.slice(path.indexOf(k)), k];
        else if (!state.has(k)) dfs(k);
      }
      path.pop();
      state.set(p, 2);
    };
    dfs(start);
    if (first.length) add('end', null, `The chase has ended and never came back to P${start}. ${otherCycle.length ? `P${start} is not on a cycle, but it waits for one: P${otherCycle.slice(0, -1).join(', P')}. A check started by one of them would find it.` : `P${start} is not deadlocked.`}`);
  }
  const count = `${probes} probe${probes === 1 ? '' : 's'}`;
  const chain = (c: number[]) => c.map((v) => `P${v}`).join(' → ');
  const answer = deadlock ? `Deadlock: ${chain(cycle)}. Found with ${count} between sites.` : `P${start} is not on a cycle. ${count[0] === '0' ? 'No probe was' : `${count} ${probes === 1 ? 'was' : 'were'}`} sent${otherCycle.length ? `, but it waits for a deadlock: ${chain(otherCycle)}` : ''}.`;
  return { input, steps, probes, deadlock, cycle, otherCycle, remoteWaits: waits.filter(([a, b]) => site(a) !== site(b)).length, answer };
}
