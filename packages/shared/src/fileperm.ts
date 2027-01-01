/**
 * UNIX file permissions: octal and symbolic modes, chmod (octal, or clauses such as u+x,go-w), umask,
 * and which of the three permission classes decides for a given user. The symbolic rules follow GNU
 * chmod: with no u, g, o or a, bits in the umask are left alone. Deterministic, no AI.
 */

export type FilePermUser = 'owner' | 'group' | 'other' | 'root';
export const FILEPERM_USERS: readonly { id: FilePermUser; label: string }[] = [
  { id: 'owner', label: 'the owner' },
  { id: 'group', label: 'a group member' },
  { id: 'other', label: 'someone else' },
  { id: 'root', label: 'root' },
];

export interface FilePermInput {
  mode: number;
  directory: boolean;
  command: string;
  umask: number;
}

export interface FilePermStep {
  clause: string;
  mode: number;
  note: string;
}

export interface FilePermResult {
  input: FilePermInput;
  after: number;
  steps: FilePermStep[];
  newFile: number;
  newDirectory: number;
  lines: string[];
  answer: string;
}

const SPECIAL = 0o7000;
const CLASS_BITS = { u: 0o4700, g: 0o2070, o: 0o1007 } as const;
type Who = keyof typeof CLASS_BITS;
const CLASS_NAME: Record<Who, string> = { u: 'owner', g: 'group', o: 'others' };

/** 750, or 4755 when a special bit is set. */
export const filePermOctal = (mode: number) => mode.toString(8).padStart(3, '0');

/** The nine letters that ls -l shows, with s, S, t and T for the special bits. */
export function filePermText(mode: number): string {
  const put = (shift: number, special: number, letter: string) => {
    const x = mode & (1 << shift);
    const last = mode & special ? (x ? letter : letter.toUpperCase()) : x ? 'x' : '-';
    return `${mode & (4 << shift) ? 'r' : '-'}${mode & (2 << shift) ? 'w' : '-'}${last}`;
  };
  return put(6, 0o4000, 's') + put(3, 0o2000, 's') + put(0, 0o1000, 't');
}

function readMode(text: string): number | null {
  const t = text.trim();
  if (/^0?[0-7]{3,4}$/.test(t)) return parseInt(t, 8) <= 0o7777 ? parseInt(t, 8) : null;
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(t)) return null;
  let mode = 0;
  [...t].forEach((ch, i) => {
    if (ch === '-') return;
    if (!'STst'.includes(ch) || ch === 's' || ch === 't') mode |= 1 << (8 - i);
    if ('sS'.includes(ch)) mode |= i === 2 ? 0o4000 : 0o2000;
    if ('tT'.includes(ch)) mode |= 0o1000;
  });
  return mode;
}

interface Action {
  who: Who[];
  op: string;
  perms: string;
}

/** u+x-w gives two actions; null when the clause is not valid chmod syntax. */
function readClause(clause: string): Action[] | null {
  const m = /^([ugoa]*)((?:[+=-](?:[ugo]|[rwxXst]*))+)$/.exec(clause);
  if (!m) return null;
  const who = [...new Set(m[1]!.includes('a') ? 'ugo' : m[1]!)] as Who[];
  return [...m[2]!.matchAll(/([+=-])([ugorwxXst]*)/g)].map((x) => ({ who, op: x[1]!, perms: x[2]! }));
}

export function parseFilePerm(modeText: string, directory: boolean, commandText: string, umaskText: string): { values?: FilePermInput; error?: string } {
  const mode = readMode(modeText);
  if (mode === null) return { error: 'Write the starting mode as 3 or 4 octal digits like 644, or as 9 letters like rw-r--r--.' };
  const u = umaskText.trim();
  if (!/^0?[0-7]{1,3}$/.test(u)) return { error: 'The umask must be up to 3 octal digits, like 022.' };
  const command = commandText.trim().replace(/^chmod\s+/, '').replace(/−/g, '-').replace(/\s*,\s*/g, ',');
  if (!command) return { error: 'Type what follows chmod, like u+x,go-w or 750.' };
  if (/^\d+$/.test(command)) {
    if (!/^0?[0-7]{3,4}$/.test(command) || parseInt(command, 8) > 0o7777) return { error: `"${command}" is not a mode: use 3 or 4 digits from 0 to 7.` };
  } else {
    const bad = command.split(',').find((c) => !readClause(c));
    if (bad !== undefined) return { error: `"${bad}" is not a chmod clause. Use u, g, o or a, then +, − or =, then r, w, x, X, s or t, like go-w.` };
  }
  return { values: { mode, directory, command, umask: parseInt(u, 8) } };
}

function applyAction(mode: number, a: Action, input: FilePermInput): number {
  let bits = 0;
  if (/^[ugo]$/.test(a.perms)) {
    const three = (mode >> { u: 6, g: 3, o: 0 }[a.perms as Who]) & 7;
    bits = three * 0o111;
  } else
    for (const p of a.perms) {
      if (p === 'r') bits |= 0o444;
      else if (p === 'w') bits |= 0o222;
      else if (p === 'x') bits |= 0o111;
      else if (p === 'X') bits |= input.directory || mode & 0o111 ? 0o111 : 0;
      else if (p === 's') bits |= 0o6000;
      else bits |= 0o1000;
    }
  const reach = a.who.length ? a.who.reduce((s, w) => s | CLASS_BITS[w], 0) : 0o7777;
  bits &= a.who.length ? reach : ~input.umask;
  if (a.op === '+') return mode | bits;
  if (a.op === '-') return mode & ~bits;
  return (mode & ~reach) | bits;
}

const bitsNote = (before: number, after: number): string => {
  const names = (bits: number) =>
    [
      ...(['u', 'g', 'o'] as const).flatMap((w, k) => {
        const three = (bits >> (6 - 3 * k)) & 7;
        return three ? [`${CLASS_NAME[w]} ${three & 4 ? 'r' : ''}${three & 2 ? 'w' : ''}${three & 1 ? 'x' : ''}`] : [];
      }),
      ...(bits & 0o4000 ? ['setuid'] : []),
      ...(bits & 0o2000 ? ['setgid'] : []),
      ...(bits & 0o1000 ? ['sticky bit'] : []),
    ].join(', ');
  const on = names(after & ~before);
  const off = names(before & ~after);
  return [on && `turns on ${on}`, off && `turns off ${off}`].filter(Boolean).join('; ') || 'changes nothing';
};

export function solveFilePerm(input: FilePermInput): FilePermResult {
  const steps: FilePermStep[] = [];
  let mode = input.mode;
  if (/^\d+$/.test(input.command)) {
    const next = parseInt(input.command, 8);
    steps.push({ clause: input.command, mode: next, note: bitsNote(mode, next) });
    mode = next;
  } else
    for (const clause of input.command.split(',')) {
      const next = readClause(clause)!.reduce((m, a) => applyAction(m, a, input), mode);
      steps.push({ clause, mode: next, note: bitsNote(mode, next) });
      mode = next;
    }
  const newFile = 0o666 & ~input.umask;
  const newDirectory = 0o777 & ~input.umask;
  const both = (m: number) => `${filePermOctal(m)} (${filePermText(m)})`;
  const digits = (['u', 'g', 'o'] as const).map((w, k) => {
    const d = (mode >> (6 - 3 * k)) & 7;
    const parts = [d & 4 && '4 (r)', d & 2 && '2 (w)', d & 1 && '1 (x)'].filter(Boolean);
    return `${CLASS_NAME[w]} ${parts.length > 1 ? `${parts.join(' + ')} = ${d}` : parts.length ? parts[0] : '0'}`;
  });
  const lines = [`Each octal digit adds up its bits: ${digits.join('; ')}.`];
  if (mode & 0o4000) lines.push(input.directory ? 'Setuid (4000) has no effect on a directory in Linux.' : 'Setuid (4000): the program runs with the rights of the file’s owner, not of the person who starts it.');
  if (mode & 0o2000) lines.push(input.directory ? 'Setgid (2000): new files inside take the group of this directory.' : 'Setgid (2000): the program runs with the rights of the file’s group.');
  if (mode & 0o1000) lines.push(input.directory ? 'Sticky bit (1000): only a file’s owner, the directory’s owner or root may delete or rename a file here, as in /tmp.' : 'The sticky bit (1000) has no effect on an ordinary file in Linux.');
  lines.push(`With umask ${filePermOctal(input.umask)}, a new file starts as 666 with those bits cleared: ${both(newFile)}. A new directory starts from 777: ${both(newDirectory)}.`);
  return {
    input,
    after: mode,
    steps,
    newFile,
    newDirectory,
    lines,
    answer: mode === input.mode ? `chmod ${input.command} leaves the mode at ${both(mode)}.` : `chmod ${input.command} turns ${both(input.mode)} into ${both(mode)}.`,
  };
}

/** What one user may do. Only one class is looked at: the first that fits. */
export function filePermAccess(mode: number, directory: boolean, user: FilePermUser): { r: boolean; w: boolean; x: boolean; text: string } {
  let three: number;
  let why: string;
  if (user === 'root') {
    const run = directory || (mode & 0o111) !== 0;
    three = run ? 7 : 6;
    why = run ? 'Root passes every check' : 'Root may read and write anything, but can run a file only if at least one x bit is set';
  } else {
    const k = user === 'owner' ? 6 : user === 'group' ? 3 : 0;
    three = (mode >> k) & 7;
    const name = user === 'owner' ? 'the owner' : user === 'group' ? 'the group' : 'others';
    why = `Only the bits for ${name} (${filePermText(mode & ~SPECIAL).slice(6 - k, 9 - k)}) count`;
    const later = (['group', 'other'] as const).filter((x) => (user === 'owner' ? true : user === 'group' ? x === 'other' : false));
    if (later.some((x) => ((mode >> (x === 'group' ? 3 : 0)) & ~three & 7) !== 0)) why += ', even though a later class allows more';
  }
  const [r, w, x] = [(three & 4) !== 0, (three & 2) !== 0, (three & 1) !== 0];
  const can = directory
    ? [r && 'list the names', w && x && 'create, rename and delete entries', x && 'enter it to reach files inside'].filter(Boolean)
    : [r && 'read it', w && 'change it', x && 'run it'].filter(Boolean);
  const text = `${why}. They can ${can.length ? (can.length > 1 ? `${can.slice(0, -1).join(', ')} and ${can[can.length - 1]}` : can[0]) : 'do nothing with it'}.${directory && w && !x ? ' Write without execute is useless on a directory.' : ''}`;
  return { r, w, x, text };
}
