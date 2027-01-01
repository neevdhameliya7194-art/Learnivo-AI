/**
 * Beam search over a tiny language model in which the next word depends only on the word
 * before it. Keeps the k best openings at every step, sets finished sentences aside, and
 * compares the result with greedy choice and with the best sentence of all (found by
 * dynamic programming). Deterministic, no AI.
 */

export interface BeamsrchInput {
  /** For each word (START first), the possible next words with their chances. END closes a sentence. */
  model: { word: string; next: { word: string; p: number }[] }[];
  /** Openings kept at each step. */
  width: number;
  /** Most words in a sentence, END not counted. */
  most: number;
  /** Length rule: score = log chance ÷ words^power. 0 switches it off. */
  power: number;
}

export interface BeamsrchPath {
  words: string[];
  p: number;
  done: boolean;
}

export interface BeamsrchStep {
  step: number;
  /** Every extension made, best first; the first `kept` survive. */
  tried: BeamsrchPath[];
  kept: number;
  note: string;
}

export interface BeamsrchResult {
  input: BeamsrchInput;
  steps: BeamsrchStep[];
  /** Finished sentences, best score first. */
  finished: BeamsrchPath[];
  best: BeamsrchPath | null;
  greedy: BeamsrchPath | null;
  /** Best sentence of all. */
  exact: BeamsrchPath;
  /** Extensions scored. */
  work: number;
  answer: string;
}

export interface BeamsrchFields {
  model: string;
  width: string;
  most: string;
  power: string;
}

export const BEAMSRCH_START = 'START';
export const BEAMSRCH_END = 'END';

const WEATHER = 'START: it 0.6, rain 0.4; it: may 0.4, will 0.35, is 0.25; may: rain 0.5, stop 0.5; will: rain 0.9, stop 0.1; is: wet 0.6, dry 0.4; rain: END 0.7, today 0.3; stop: END 1; wet: END 1; dry: END 1; today: END 1';

export const BEAMSRCH_EXAMPLES: { label: string; fields: BeamsrchFields }[] = [
  { label: 'Two openings kept', fields: { model: 'START: the 0.6, a 0.4; the: cat 0.4, dog 0.35, sun 0.25; a: bird 0.95, cat 0.05; cat: END 1; dog: END 1; sun: END 1; bird: END 1', width: '2', most: '4', power: '0' } },
  { label: 'Greedy (one)', fields: { model: 'START: the 0.6, a 0.4; the: cat 0.4, dog 0.35, sun 0.25; a: bird 0.95, cat 0.05; cat: END 1; dog: END 1; sun: END 1; bird: END 1', width: '1', most: '4', power: '0' } },
  { label: 'Short wins', fields: { model: WEATHER, width: '3', most: '5', power: '0' } },
  { label: 'Length rule on', fields: { model: WEATHER, width: '3', most: '5', power: '1' } },
];

export function fmtBeamsrch(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Score used to compare sentences: log chance over words^power (higher is better). */
export function beamsrchScore(path: Pick<BeamsrchPath, 'words' | 'p'>, power: number): number {
  return Math.log(path.p) / Math.max(1, path.words.length) ** power;
}

export function parseBeamsrch(t: BeamsrchFields): { values?: BeamsrchInput; error?: string } {
  const width = Number(t.width.trim() || 'x');
  const most = Number(t.most.trim() || 'x');
  const power = Number(t.power.trim() || 'x');
  if (!(Number.isInteger(width) && width >= 1 && width <= 5)) return { error: 'The beam keeps 1 to 5 openings (a whole number).' };
  if (!(Number.isInteger(most) && most >= 1 && most <= 5)) return { error: 'A sentence has at most 1 to 5 words (a whole number).' };
  if (!(power >= 0 && power <= 1)) return { error: 'The length rule is a number from 0 (off) to 1.' };
  const model: BeamsrchInput['model'] = [];
  for (const part of t.model.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\S+)\s*:\s*(.+)$/);
    if (!m) return { error: `"${part}" should look like: the: cat 0.6, dog 0.4` };
    const word = m[1]!;
    if (word === BEAMSRCH_END) return { error: 'Nothing can follow END.' };
    if (model.some((x) => x.word === word)) return { error: `"${word}" is listed twice.` };
    const next: { word: string; p: number }[] = [];
    for (const bit of m[2]!.split(',').map((s) => s.trim()).filter(Boolean)) {
      const b = bit.match(/^(\S+)\s+(\d*\.?\d+)$/);
      if (!b || !(Number(b[2]) > 0 && Number(b[2]) <= 1)) return { error: `"${bit}" should be a word and a chance up to 1, such as cat 0.6.` };
      if (b[1] === BEAMSRCH_START) return { error: 'START cannot come after another word.' };
      if (word === BEAMSRCH_START && b[1] === BEAMSRCH_END) return { error: 'A sentence needs at least one word, so END cannot come first.' };
      if (next.some((x) => x.word === b[1])) return { error: `After "${word}", "${b[1]}" is listed twice.` };
      next.push({ word: b[1]!, p: Number(b[2]) });
    }
    if (Math.abs(next.reduce((a, x) => a + x.p, 0) - 1) > 0.005) return { error: `The chances after "${word}" must add up to 1.` };
    model.push({ word, next });
  }
  if (model.length > 14) return { error: 'Use at most 14 words.' };
  if (!model.some((x) => x.word === BEAMSRCH_START)) return { error: 'Say how a sentence can begin, such as START: the 0.6, a 0.4' };
  for (const x of model) for (const y of x.next) if (y.word !== BEAMSRCH_END && !model.some((z) => z.word === y.word)) return { error: `Say what can follow "${y.word}".` };
  if (model.some((x) => x.word.length > 6)) return { error: 'Use words of at most 6 letters.' };
  const values = { model, width, most, power };
  if (!beamsrchExact(values)) return { error: `No sentence can end within ${most} ${most === 1 ? 'word' : 'words'}.` };
  return { values };
}

/** Best finished sentence: the best chance for every (length, last word), then the best score. */
export function beamsrchExact(v: BeamsrchInput): BeamsrchPath | null {
  let layer = new Map<string, BeamsrchPath>([[BEAMSRCH_START, { words: [], p: 1, done: false }]]);
  let best: BeamsrchPath | null = null;
  for (let len = 0; len <= v.most; len++) {
    const following = new Map<string, BeamsrchPath>();
    for (const [word, path] of layer) {
      for (const n of v.model.find((x) => x.word === word)!.next) {
        const p = path.p * n.p;
        if (n.word === BEAMSRCH_END) {
          const full = { words: path.words, p, done: true };
          if (!best || beamsrchScore(full, v.power) > beamsrchScore(best, v.power) + 1e-12) best = full;
        } else if (p > (following.get(n.word)?.p ?? 0)) following.set(n.word, { words: [...path.words, n.word], p, done: false });
      }
    }
    layer = following;
  }
  return best;
}

function beamsrchRun(v: BeamsrchInput): Pick<BeamsrchResult, 'steps' | 'finished' | 'work'> {
  const f = fmtBeamsrch;
  const steps: BeamsrchStep[] = [];
  const finished: BeamsrchPath[] = [];
  let live: BeamsrchPath[] = [{ words: [], p: 1, done: false }];
  let work = 0;
  const say = (x: BeamsrchPath) => `“${[...x.words, ...(x.done ? ['END'] : [])].join(' ') || 'END'}” (${f(x.p)})`;
  while (live.length) {
    const tried: BeamsrchPath[] = [];
    for (const path of live) {
      for (const n of v.model.find((x) => x.word === (path.words.at(-1) ?? BEAMSRCH_START))!.next) {
        if (n.word === BEAMSRCH_END) tried.push({ words: path.words, p: path.p * n.p, done: true });
        else if (path.words.length < v.most) tried.push({ words: [...path.words, n.word], p: path.p * n.p, done: false });
      }
    }
    if (!tried.length) break;
    work += tried.length;
    // All openings at a step are equally long, so the plain chance decides; ties keep their order.
    tried.sort((a, b) => (Math.abs(a.p - b.p) < 1e-12 ? 0 : b.p - a.p));
    const kept = Math.min(v.width, tried.length);
    const keep = tried.slice(0, kept);
    const ended = keep.filter((x) => x.done);
    const dropped = tried.length - kept;
    finished.push(...ended);
    live = keep.filter((x) => !x.done);
    steps.push({ step: steps.length + 1, tried, kept, note: `Keep ${keep.map(say).join(', ')}.${dropped ? ` Drop ${dropped === 1 ? 'the other one' : `the other ${dropped}`}.` : ''}${ended.length ? ` ${ended.length === 1 ? 'One sentence is' : `${ended.length} sentences are`} finished and set aside.` : ''}` });
  }
  finished.sort((a, b) => {
    const d = beamsrchScore(b, v.power) - beamsrchScore(a, v.power);
    return Math.abs(d) < 1e-12 ? 0 : d;
  });
  return { steps, finished, work };
}

export function solveBeamsrch(input: BeamsrchInput): BeamsrchResult {
  const run = beamsrchRun(input);
  const best = run.finished[0] ?? null;
  const exact = beamsrchExact(input)!;
  const f = fmtBeamsrch;
  const text = (x: BeamsrchPath) => `“${x.words.join(' ')}”`;
  const same = best !== null && beamsrchScore(best, input.power) > beamsrchScore(exact, input.power) - 1e-9;
  return {
    input,
    ...run,
    best,
    greedy: beamsrchRun({ ...input, width: 1 }).finished[0] ?? null,
    exact,
    answer: !best ? `No kept sentence ended within ${input.most} words. The best one is ${text(exact)}, with chance ${f(exact.p)}.` : `The beam finds ${text(best)}, with chance ${f(best.p)}. ${same ? 'No sentence scores higher.' : `It misses the best one, ${text(exact)}, with chance ${f(exact.p)}.`}`,
  };
}
