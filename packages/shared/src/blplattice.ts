/**
 * Mandatory access control with labels. A label is a level and a set of topics (categories);
 * label A dominates label B when level(A) ≥ level(B) and the topics of A contain those of B.
 *   Bell–LaPadula (secrecy):  read needs subject ⊒ object (no read up),
 *                             write needs object ⊒ subject (no write down).
 *   Biba (integrity):         read needs object ⊒ subject (no read down),
 *                             write needs subject ⊒ object (no write up).
 * Write means append without looking. Under each rule set, information can only flow one way.
 * Deterministic, no AI.
 */

export const BLP_LEVELS = ['Public', 'Internal', 'Secret', 'TopSecret'] as const;
export const BLP_LIMITS = { names: 6, acts: 10, topics: 3 } as const;
export type BlpPolicy = 'blp' | 'biba' | 'none';
export const BLP_POLICIES: { id: BlpPolicy; label: string }[] = [
  { id: 'blp', label: 'Bell–LaPadula' },
  { id: 'biba', label: 'Biba' },
  { id: 'none', label: 'No rules' },
];

export interface BlpLabel {
  name: string;
  /** Index in BLP_LEVELS. */
  level: number;
  topics: string[];
}

export interface BlpAct {
  who: number;
  kind: 'read' | 'write';
  file: number;
}

export interface BlpInput {
  people: BlpLabel[];
  files: BlpLabel[];
  acts: BlpAct[];
  policy: BlpPolicy;
}

export interface BlpStep {
  act: BlpAct;
  allowed: boolean;
  /** Which files' contents each person and each file may now hold, by file number. */
  personHas: number[][];
  fileHas: number[][];
  note: string;
}

export interface BlpResult {
  input: BlpInput;
  steps: BlpStep[];
  refused: number;
  /** Contents of file `from` that ended up in file `to`, where a reader of `to` may not read `from`. */
  leaks: { from: number; to: number }[];
  answer: string;
}

export interface BlpFields {
  people: string;
  files: string;
  acts: string;
  policy: BlpPolicy;
}

const PEOPLE = 'Asha Secret, Ben Internal, Chitra TopSecret';
const FILES = 'menu Public, plan Internal, design Secret, codes TopSecret';
export const BLP_EXAMPLES: { label: string; fields: BlpFields }[] = [
  { label: 'Stop the leak', fields: { people: PEOPLE, files: FILES, acts: 'Asha reads design, Asha writes menu, Ben reads design, Ben writes codes', policy: 'blp' } },
  { label: 'Leak without rules', fields: { people: PEOPLE, files: FILES, acts: 'Asha reads design, Asha writes plan, Ben reads plan, Ben writes menu', policy: 'none' } },
  { label: 'Topics count too', fields: { people: 'Asha Secret:navy, Ben Secret:navy+air', files: 'ships Secret:navy, planes Secret:air, rules Internal', acts: 'Asha reads ships, Asha reads planes, Ben reads planes, Ben writes ships, Asha reads rules', policy: 'blp' } },
  { label: 'Keep data clean', fields: { people: 'updater Secret, browser Public', files: 'system Secret, download Public', acts: 'browser reads download, browser writes system, updater reads download, updater writes system, browser reads system', policy: 'biba' } },
];

export function blpDominates(a: Pick<BlpLabel, 'level' | 'topics'>, b: Pick<BlpLabel, 'level' | 'topics'>): boolean {
  return a.level >= b.level && b.topics.every((t) => a.topics.includes(t));
}

/** "Secret (air, navy)". */
export function blpName(a: Pick<BlpLabel, 'level' | 'topics'>): string {
  return `${BLP_LEVELS[a.level]}${a.topics.length ? ` (${a.topics.join(', ')})` : ''}`;
}

export function parseBlp(f: BlpFields): { values?: BlpInput; error?: string } {
  const split = (s: string) => s.split(/[,;\n]+/).map((w) => w.trim()).filter(Boolean);
  const labels = (text: string, what: string): BlpLabel[] | string => {
    const words = split(text);
    if (words.length < 1 || words.length > BLP_LIMITS.names) return `Type 1 to ${BLP_LIMITS.names} ${what} with commas between, each with a level.`;
    const out: BlpLabel[] = [];
    for (const w of words) {
      const m = /^([A-Za-z]\w{0,9})\s+([A-Za-z]+)(?::([A-Za-z]{1,8}(?:\+[A-Za-z]{1,8})*))?$/.exec(w);
      const level = m ? BLP_LEVELS.findIndex((l) => l.toLowerCase() === m[2]!.toLowerCase()) : -1;
      if (!m || level < 0) return `"${w}" is not a name and a level. The levels are ${BLP_LEVELS.join(', ')}; topics follow a colon, such as Secret:navy.`;
      if (out.some((o) => o.name.toLowerCase() === m[1]!.toLowerCase())) return `The name ${m[1]} is used twice.`;
      out.push({ name: m[1]!, level, topics: [...new Set((m[3] ?? '').toLowerCase().split('+').filter(Boolean))].sort() });
    }
    return out;
  };
  const people = labels(f.people, 'people');
  if (typeof people === 'string') return { error: people };
  const files = labels(f.files, 'files');
  if (typeof files === 'string') return { error: files };
  if (new Set([...people, ...files].flatMap((l) => l.topics)).size > BLP_LIMITS.topics) return { error: `Use at most ${BLP_LIMITS.topics} different topics.` };
  const words = split(f.acts);
  if (words.length < 1 || words.length > BLP_LIMITS.acts) return { error: `Type 1 to ${BLP_LIMITS.acts} actions, such as Asha reads plan, Ben writes menu.` };
  const acts: BlpAct[] = [];
  for (const w of words) {
    const m = /^(\w+)\s+(reads?|writes?)\s+(\w+)$/i.exec(w);
    if (!m) return { error: `"${w}" is not an action. Write a person, reads or writes, and a file.` };
    const who = people.findIndex((p) => p.name.toLowerCase() === m[1]!.toLowerCase());
    const file = files.findIndex((p) => p.name.toLowerCase() === m[3]!.toLowerCase());
    if (who < 0) return { error: `There is no person called ${m[1]}.` };
    if (file < 0) return { error: `There is no file called ${m[3]}.` };
    acts.push({ who, kind: m[2]!.toLowerCase().startsWith('read') ? 'read' : 'write', file });
  }
  return { values: { people, files, acts, policy: f.policy } };
}

/** May this person do it, and why (one sentence)? */
export function blpDecide(policy: BlpPolicy, who: BlpLabel, kind: BlpAct['kind'], file: BlpLabel): { allowed: boolean; why: string } {
  if (policy === 'none') return { allowed: true, why: 'There are no rules.' };
  // The one who receives the information, and the one who gives it.
  const [to, from] = kind === 'read' ? [who, file] : [file, who];
  const allowed = policy === 'blp' ? blpDominates(to, from) : blpDominates(from, to);
  const rule = policy === 'blp' ? (kind === 'read' ? 'no read up' : 'no write down') : kind === 'read' ? 'no read down' : 'no write up';
  const [high, low] = policy === 'blp' ? [to, from] : [from, to];
  const missing = low.topics.filter((t) => !high.topics.includes(t));
  const lead = `${who.name} is ${blpName(who)}, ${file.name} is ${blpName(file)}.`;
  if (allowed) return { allowed, why: `${lead} ${high.name} is at least as high as ${low.name}, as the rule asks.` };
  return { allowed, why: high.level >= low.level ? `${lead} ${high.name} lacks the topic ${missing.join(' and ')}, so “${rule}” forbids it.` : `${lead} “${rule[0]!.toUpperCase()}${rule.slice(1)}” forbids it.` };
}

export function solveBlp(input: BlpInput): BlpResult {
  const { people, files, acts, policy } = input;
  const personHas: number[][] = people.map(() => []);
  const fileHas: number[][] = files.map((_, i) => [i]);
  const merge = (a: number[], b: number[]) => [...new Set([...a, ...b])].sort((x, y) => x - y);
  const steps = acts.map((act): BlpStep => {
    const who = people[act.who]!;
    const file = files[act.file]!;
    const { allowed, why } = blpDecide(policy, who, act.kind, file);
    if (allowed) {
      if (act.kind === 'read') personHas[act.who] = merge(personHas[act.who]!, fileHas[act.file]!);
      else fileHas[act.file] = merge(fileHas[act.file]!, personHas[act.who]!);
    }
    return { act, allowed, personHas: personHas.map((v) => v.slice()), fileHas: fileHas.map((v) => v.slice()), note: `${who.name} ${act.kind}s ${file.name}: ${allowed ? 'allowed' : 'refused'}. ${why}` };
  });
  const leaks = files.flatMap((_, to) => fileHas[to]!.filter((from) => from !== to && !blpDominates(files[to]!, files[from]!)).map((from) => ({ from, to })));
  const refused = steps.filter((s) => !s.allowed).length;
  const head = `${steps.length - refused} of ${steps.length} ${steps.length === 1 ? 'action' : 'actions'} allowed, ${refused} refused.`;
  const answer = `${head} ${leaks.length ? `Leaked: ${leaks.map((l) => `${files[l.from]!.name} into ${files[l.to]!.name}`).join(', ')}.` : 'Nothing leaked to a lower label.'}`;
  return { input, steps, refused, leaks, answer };
}
