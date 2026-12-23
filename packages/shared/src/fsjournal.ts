/**
 * Journaling file system: one block is added to a file, which changes three blocks on disk (data,
 * inode, bitmap). A crash stops the writes part of the way; the lab shows the state on disk, what
 * recovery replays, and what is lost or broken. Deterministic, no AI.
 */
export type JournalMode = 'none' | 'writeback' | 'ordered' | 'data';

export const JOURNAL_MODES: { id: JournalMode; label: string }[] = [
  { id: 'none', label: 'No journal' },
  { id: 'writeback', label: 'Writeback' },
  { id: 'ordered', label: 'Ordered' },
  { id: 'data', label: 'Data journal' },
];

export interface JournalInput {
  mode: JournalMode;
  /** Blocks of data added to the file. */
  blocks: number;
  /** Order in which D, I and B reach their places on disk. Only used without a journal. */
  order: string;
  /** Writes finished before the power fails. */
  crash: number;
}

export interface JournalWrite {
  what: 'D' | 'I' | 'B' | 'TxB' | 'TxE' | 'free';
  place: 'journal' | 'home';
  /** Blocks written. */
  blocks: number;
  text: string;
}

export interface JournalState {
  /** New versions in their home places. */
  data: boolean;
  inode: boolean;
  bitmap: boolean;
}

export type JournalOutcome = 'old' | 'new' | 'garbage' | 'leak' | 'clash' | 'clash and garbage' | 'lost data';

export interface JournalFrame {
  done: number;
  disk: JournalState;
  committed: boolean;
  note: string;
}

export interface JournalResult {
  input: JournalInput;
  writes: JournalWrite[];
  frames: JournalFrame[];
  /** At the crash, and after recovery has replayed a committed transaction. */
  before: JournalState;
  after: JournalState;
  replay: boolean;
  outcome: JournalOutcome;
  /** The outcome for a crash after 0, 1, 2… writes. */
  all: JournalOutcome[];
  /** Blocks written to add the data, and how many times the data's own size that is. */
  total: number;
  lines: string[];
  answer: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** What a program finds after the restart, from which of the three new versions are in place. */
export function journalOutcome({ data, inode, bitmap }: JournalState): JournalOutcome {
  if (inode && bitmap) return data ? 'new' : 'garbage';
  if (inode) return data ? 'clash' : 'clash and garbage';
  if (bitmap) return 'leak';
  return data ? 'lost data' : 'old';
}

export const JOURNAL_MEANING: Record<JournalOutcome, { sound: boolean; text: string }> = {
  old: { sound: true, text: 'The file is as it was before. The new data is lost, but nothing is broken.' },
  new: { sound: true, text: 'The file has its new data, and everything agrees.' },
  'lost data': { sound: true, text: 'The new data lies in a block that nothing points to. The file is as it was before, and nothing is broken.' },
  garbage: { sound: false, text: 'The inode and the bitmap agree, but the new block holds whatever was there before. The file ends in garbage, and no check of the file system can see it.' },
  leak: { sound: false, text: 'The bitmap says the block is used, but no file points to it. The space is lost until a full check finds it.' },
  clash: { sound: false, text: 'The inode points to a block that the bitmap calls free. The block can be given to another file, and then two files share it.' },
  'clash and garbage': { sound: false, text: 'The inode points to a block that the bitmap calls free, and the block holds garbage. Another file can be given the same block.' },
};

export function journalWrites(mode: JournalMode, blocks: number, order: string): JournalWrite[] {
  const d = blocks === 1 ? 'the data block' : `${blocks} data blocks`;
  const home: Record<string, JournalWrite> = {
    D: { what: 'D', place: 'home', blocks, text: `${d} to ${blocks === 1 ? 'its place' : 'their places'}` },
    I: { what: 'I', place: 'home', blocks: 1, text: 'inode to its place' },
    B: { what: 'B', place: 'home', blocks: 1, text: 'bitmap to its place' },
  };
  const log = (what: JournalWrite['what'], n: number, text: string): JournalWrite => ({ what, place: 'journal', blocks: n, text });
  if (mode === 'none') return [...order].map((x) => home[x]!);
  const meta = [log('TxB', 1, 'start of the transaction to the journal'), log('I', 1, 'inode to the journal'), log('B', 1, 'bitmap to the journal')];
  const commit = log('TxE', 1, 'commit block to the journal');
  const free = log('free', 1, 'journal marked as empty');
  if (mode === 'data') return [...meta, log('D', blocks, `${d} to the journal`), commit, home.I!, home.B!, home.D!, free];
  if (mode === 'ordered') return [home.D!, ...meta, commit, home.I!, home.B!, free];
  // Writeback gives no order for the data; the worst case is shown, where it comes last.
  return [...meta, commit, home.I!, home.B!, free, home.D!];
}

export function parseJournal(f: { mode: JournalMode; blocks: string; order: string; crash: string }): { values?: JournalInput; error?: string } {
  const blocks = Number(f.blocks.trim() || NaN);
  if (!(Number.isInteger(blocks) && blocks >= 1 && blocks <= 1000)) return { error: 'Add 1 to 1000 data blocks (a whole number).' };
  const order = f.order.toUpperCase().replace(/[^A-Z]/g, '');
  if (f.mode === 'none' && [...order].sort().join('') !== 'BDI') return { error: 'The order must name D, I and B once each, such as D I B.' };
  const most = journalWrites(f.mode, blocks, f.mode === 'none' ? order : 'DIB').length;
  const crash = Number(f.crash.trim() || NaN);
  if (!(Number.isInteger(crash) && crash >= 0 && crash <= most)) return { error: `The crash comes after 0 to ${most} writes (a whole number).` };
  return { values: { mode: f.mode, blocks, order: f.mode === 'none' ? order : 'DIB', crash } };
}

/** Runs the first `done` writes, then recovery. */
function run(writes: JournalWrite[], done: number, dataLogged: boolean) {
  const disk: JournalState = { data: false, inode: false, bitmap: false };
  let committed = false;
  for (const w of writes.slice(0, done)) {
    if (w.place === 'home') disk[w.what === 'D' ? 'data' : w.what === 'I' ? 'inode' : 'bitmap'] = true;
    else if (w.what === 'TxE') committed = true;
    else if (w.what === 'free') committed = false;
  }
  const after = committed ? { data: disk.data || dataLogged, inode: true, bitmap: true } : { ...disk };
  return { disk, committed, after };
}

export function solveJournal(input: JournalInput): JournalResult {
  const { mode, blocks, order, crash } = input;
  const writes = journalWrites(mode, blocks, order);
  const at = (done: number) => run(writes, done, mode === 'data');
  const frames: JournalFrame[] = [];
  for (let k = 0; k <= crash; k++) {
    const { disk, committed } = at(k);
    const w = writes[k - 1];
    const extra = !w ? '' : w.what === 'TxE' ? ' The transaction is committed: from now on recovery can finish it.' : w.what === 'free' ? ' The transaction is finished, and its journal space can be used again.' : '';
    frames.push({ done: k, disk, committed, note: w ? `Write ${k}: ${w.text}.${extra}` : 'Nothing has been written yet. All three changes are only in memory.' });
  }
  const end = at(crash);
  const outcome = journalOutcome(end.after);
  const recovery =
    crash === writes.length
      ? 'Every write is done before the power fails, so there is nothing to repair.'
      : mode === 'none'
        ? 'There is no journal. After the restart nothing says which writes are missing, so the whole disk has to be checked.'
        : end.committed
          ? `The journal holds a committed transaction. Recovery copies ${mode === 'data' ? 'the data, the inode and the bitmap' : 'the inode and the bitmap'} from the journal to ${mode === 'data' ? 'their places' : 'their places; the data was never in the journal'}.`
          : writes.slice(0, crash).some((w) => w.what === 'free')
            ? 'The journal is already empty, so recovery has nothing to do.'
            : crash === 0 || writes.slice(0, crash).every((w) => w.place === 'home')
              ? 'The journal is empty, so recovery has nothing to do.'
              : 'The transaction in the journal has no commit block. Recovery throws it away.';
  frames.push({ done: crash, disk: end.after, committed: end.committed, note: `${crash === writes.length ? '' : 'Power fails here. '}${recovery} ${JOURNAL_MEANING[outcome].text}` });
  const all = Array.from({ length: writes.length + 1 }, (_, k) => journalOutcome(at(k).after));
  const total = writes.reduce((a, w) => a + w.blocks, 0);
  const bad = all.flatMap((o, k) => (JOURNAL_MEANING[o].sound ? [] : [k]));
  const lines = [
    `Order of the writes: ${writes.map((w, i) => `${i + 1}. ${w.text}`).join('; ')}.`,
    recovery,
    JOURNAL_MEANING[outcome].text,
    bad.length ? `A crash after write ${bad.length === 1 ? bad[0] : `${bad.slice(0, -1).join(', ')} or ${bad.at(-1)}`} leaves a broken file or file system.` : 'No crash, at any moment, leaves a broken file or file system.',
    `${plural(total, 'block')} written to add ${plural(blocks, 'data block')}: ${Number((total / blocks).toPrecision(4))} for each.`,
  ];
  return { input, writes, frames, before: end.disk, after: end.after, replay: end.committed, outcome, all, total, lines, answer: `${JOURNAL_MEANING[outcome].sound ? 'Safe' : 'Broken'} after ${crash} of ${writes.length} writes. ${JOURNAL_MEANING[outcome].text}` };
}
