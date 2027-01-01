/**
 * Hard links and symbolic links in one directory: names lead to inodes, an inode counts its names,
 * and a symbolic link only stores another name. Deterministic, no AI.
 */

export type HlOp =
  | { op: 'write'; word: string; name: string }
  | { op: 'ln'; from: string; to: string }
  | { op: 'lns'; from: string; to: string }
  | { op: 'mv'; from: string; to: string }
  | { op: 'rm'; name: string }
  | { op: 'cat'; name: string };

export interface HlInode {
  id: number;
  kind: 'file' | 'link';
  /** Number of names that lead here. */
  links: number;
  /** The text of a file, or the name stored in a symbolic link. */
  body: string;
}

export interface HlFrame {
  command: string;
  note: string;
  failed: boolean;
  /** Name → inode number, in alphabetical order. */
  names: { name: string; inode: number }[];
  inodes: HlInode[];
}

export interface HlResult {
  input: string[];
  frames: HlFrame[];
  /** Symbolic links whose path ends nowhere. */
  dangling: string[];
  answer: string;
}

export const HARDLINK_EXAMPLES: { label: string; commands: string }[] = [
  { label: 'Hard or symbolic', commands: 'echo hello > a\nln a b\nln -s a s\nrm a\ncat b\ncat s' },
  { label: 'A link comes back', commands: 'echo one > a\nln -s a s\nrm a\necho two > a\ncat s' },
  { label: 'Write through a link', commands: 'echo old > a\nln a b\nln -s b s\necho new > s\ncat a' },
  { label: 'Going in circles', commands: 'ln -s y x\nln -s x y\ncat x' },
];

const NAME = '[A-Za-z0-9_.]{1,6}';

export function parseHardlink(text: string): { values?: HlOp[]; lines?: string[]; error?: string } {
  const lines = text.split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (lines.length < 1 || lines.length > 12) return { error: 'Write 1 to 12 commands, one on each line.' };
  const values: HlOp[] = [];
  for (const [i, line] of lines.entries()) {
    let m: RegExpMatchArray | null;
    if ((m = line.match(new RegExp(`^echo ([A-Za-z0-9]{1,8}) ?> ?(${NAME})$`)))) values.push({ op: 'write', word: m[1]!, name: m[2]! });
    else if ((m = line.match(new RegExp(`^ln -s (${NAME}) (${NAME})$`)))) values.push({ op: 'lns', from: m[1]!, to: m[2]! });
    else if ((m = line.match(new RegExp(`^(ln|mv) (${NAME}) (${NAME})$`)))) values.push({ op: m[1] as 'ln' | 'mv', from: m[2]!, to: m[3]! });
    else if ((m = line.match(new RegExp(`^(rm|cat) (${NAME})$`)))) values.push({ op: m[1] as 'rm' | 'cat', name: m[2]! });
    else return { error: `Line ${i + 1}: use echo word > name, ln a b, ln -s a b, mv a b, rm a or cat a. Names have 1 to 6 letters or digits.` };
    const v = values[i]!;
    const used = 'from' in v ? [v.from, v.to] : [v.name];
    if (used.some((n) => /^\.+$/.test(n))) return { error: `Line ${i + 1}: . and .. are directories. This lab has only files.` };
  }
  const names = new Set(values.flatMap((v) => ('from' in v ? [v.from, v.to] : [v.name])));
  if (names.size > 6) return { error: 'Use at most 6 different names, so that the picture stays readable.' };
  return { values, lines };
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function solveHardlink(ops: HlOp[], lines: string[]): HlResult {
  const dir = new Map<string, number>();
  const nodes = new Map<number, HlInode>();
  let next = 11;

  /** Follow symbolic links from a name: the last name reached, or null when they go in a circle. */
  const follow = (name: string): string | null => {
    const seen = new Set<string>();
    let at = name;
    for (;;) {
      const node = nodes.get(dir.get(at) ?? -1);
      if (!node || node.kind === 'file') return at;
      if (seen.has(at)) return null;
      seen.add(at);
      at = node.body;
    }
  };
  const create = (name: string, kind: 'file' | 'link', body: string) => {
    nodes.set(next, { id: next, kind, links: 1, body });
    dir.set(name, next);
    return next++;
  };
  const drop = (name: string): string => {
    const node = nodes.get(dir.get(name)!)!;
    dir.delete(name);
    node.links--;
    if (node.links > 0) return `Inode ${node.id} still has ${count(node.links, 'name')}, so its data stays.`;
    nodes.delete(node.id);
    return `That was the last name of inode ${node.id}, so it is freed.`;
  };

  const frames: HlFrame[] = [];
  const snap = (command: string, note: string, failed = false) =>
    frames.push({
      command,
      note,
      failed,
      names: [...dir].map(([name, inode]) => ({ name, inode })).sort((a, b) => (a.name < b.name ? -1 : 1)),
      inodes: [...nodes.values()].map((n) => ({ ...n })),
    });
  snap('start', 'The directory is empty.');

  ops.forEach((o, i) => {
    const cmd = lines[i]!;
    const missing = (n: string) => snap(cmd, `Error: ${n}: No such file or directory.`, true);
    if (o.op === 'write') {
      const end = follow(o.name);
      if (end === null) return snap(cmd, `Error: ${o.name}: Too many levels of symbolic links.`, true);
      const via = end === o.name ? '' : `${o.name} leads to ${end}. `;
      const id = dir.get(end);
      if (id === undefined) {
        const made = create(end, 'file', o.word);
        return snap(cmd, `${via}${end} does not exist, so a new inode ${made} is made with 1 name.`);
      }
      const node = nodes.get(id)!;
      node.body = o.word;
      return snap(cmd, `${via}Inode ${id} now holds “${o.word}”.${node.links > 1 ? ` All ${node.links} of its names show the change.` : ''}`);
    }
    if (o.op === 'cat') {
      const end = follow(o.name);
      if (end === null) return snap(cmd, `Error: ${o.name}: Too many levels of symbolic links.`, true);
      const id = dir.get(end);
      if (id === undefined) return end === o.name ? missing(o.name) : snap(cmd, `Error: ${o.name}: No such file or directory. The link is there, but ${end} is not.`, true);
      return snap(cmd, `Prints “${nodes.get(id)!.body}”${end === o.name ? '' : `, read through ${end}`} from inode ${id}.`);
    }
    if (o.op === 'rm') {
      if (!dir.has(o.name)) return missing(o.name);
      const symbolic = nodes.get(dir.get(o.name)!)!.kind === 'link';
      return snap(cmd, `The name ${o.name} is removed. ${drop(o.name)}${symbolic ? ' The file it pointed to is not touched.' : ''}`);
    }
    if (o.op === 'lns') {
      if (dir.has(o.to)) return snap(cmd, `Error: ${o.to}: File exists.`, true);
      const id = create(o.to, 'link', o.from);
      return snap(cmd, `New inode ${id} stores only the name “${o.from}”. Nobody checks that ${o.from} exists, and no link count goes up.`);
    }
    if (!dir.has(o.from)) return missing(o.from);
    if (o.op === 'ln') {
      if (dir.has(o.to)) return snap(cmd, `Error: ${o.to}: File exists.`, true);
      const node = nodes.get(dir.get(o.from)!)!;
      dir.set(o.to, node.id);
      node.links++;
      return snap(cmd, `${o.to} is a second way into inode ${node.id}. Its link count is now ${node.links}. No data is copied.`);
    }
    if (o.from === o.to) return snap(cmd, `Error: ${o.from} and ${o.to} are the same file.`, true);
    const id = dir.get(o.from)!;
    const replaced = dir.has(o.to) ? ` The old ${o.to} is replaced. ${drop(o.to)}` : '';
    dir.delete(o.from);
    dir.set(o.to, id);
    return snap(cmd, `Inode ${id} is now called ${o.to}. Only the name moves.${replaced}`);
  });

  const end = frames[frames.length - 1]!;
  const dangling = end.names.filter(({ name }) => {
    const t = follow(name);
    return t === null || !dir.has(t);
  }).map((n) => n.name);
  const tail = dangling.length === 0 ? '' : dangling.length === 1 ? ` ${dangling[0]} is a link that leads nowhere.` : ` ${dangling.slice(0, -1).join(', ')} and ${dangling[dangling.length - 1]} are links that lead nowhere.`;
  const answer = dir.size === 0 ? 'At the end the directory is empty and every inode is free.' : `At the end ${count(dir.size, 'name')} ${dir.size === 1 ? 'leads' : 'lead'} to ${count(nodes.size, 'inode')}.${tail}`;
  return { input: lines, frames, dangling, answer };
}
