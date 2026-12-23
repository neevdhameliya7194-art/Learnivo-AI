/**
 * Petri nets: places hold tokens, transitions take tokens from some places and put tokens in
 * others. Fires a chosen sequence, then walks through every marking that can be reached to find
 * bounds, deadlocks, dead and live transitions. Deterministic, no AI.
 */
export const PETRI_LIMITS = { places: 8, transitions: 8, steps: 30, weight: 9, start: 20, markings: 500 } as const;

export interface PetriTransition {
  name: string;
  /** Tokens taken from and put in each place, in the order of `places`. */
  take: number[];
  give: number[];
}

export interface PetriInput {
  places: string[];
  transitions: PetriTransition[];
  start: number[];
  /** Transitions to try, in order, as positions in `transitions`. */
  fire: number[];
}

export interface PetriFrame {
  /** The transition tried at this step; −1 at the start. */
  tried: number;
  fired: boolean;
  before: number[];
  marking: number[];
  /** Transitions that could fire next. */
  enabled: number[];
  note: string;
}

export interface PetriResult {
  input: PetriInput;
  frames: PetriFrame[];
  /** Markings that can be reached (all of them only when `complete`). */
  markings: number[][];
  complete: boolean;
  /** Places that can grow without limit, and a firing sequence that shows it. */
  growing: string[];
  growBy: string[];
  /** Largest number of tokens each place ever holds, when `complete`. */
  most: number[];
  deadlocks: { marking: number[]; path: string[] }[];
  /** Transitions that can never fire, and those that can always become possible again. */
  dead: string[];
  live: string[];
  /** The start can be reached again from everywhere. */
  reversible: boolean;
  lines: string[];
  answer: string;
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A marking in words, such as "2 free, 1 busy". */
export function showMarking(places: string[], m: number[]): string {
  return m.map((n, i) => (n ? `${n} ${places[i]}` : '')).filter(Boolean).join(', ') || 'no tokens';
}

/** Reads "p1 2free p3" as names with counts. */
function bag(text: string): { items?: [string, number][]; error?: string } {
  const items: [string, number][] = [];
  for (const word of text.split(/[\s,+]+/).filter(Boolean)) {
    const m = /^(\d*)([A-Za-z][A-Za-z0-9_]*)$/.exec(word);
    if (!m) return { error: `"${word}" is not a place. Write a name such as free, or 2free for two tokens.` };
    if (m[2]!.length > 8) return { error: `"${m[2]}" is too long. Use names of at most 8 characters.` };
    items.push([m[2]!, m[1] ? Number(m[1]) : 1]);
  }
  return { items };
}

export function parsePetri(f: { net: string; start: string; fire: string }): { values?: PetriInput; error?: string } {
  const rows = f.net.split(/[\n;]+/).map((r) => r.trim()).filter(Boolean);
  if (!rows.length) return { error: 'Write one transition on each line, such as enter: wait free -> busy.' };
  if (rows.length > PETRI_LIMITS.transitions) return { error: `Use at most ${PETRI_LIMITS.transitions} transitions.` };
  const places: string[] = [];
  const index = (name: string) => {
    if (!places.includes(name)) places.push(name);
    return places.indexOf(name);
  };
  const raw: { name: string; take: [number, number][]; give: [number, number][] }[] = [];
  for (const row of rows) {
    const m = /^([A-Za-z][A-Za-z0-9_]*)\s*:(.*?)(?:->|→)(.*)$/.exec(row);
    if (!m) return { error: `"${row}" is not a transition. Write it as name: places -> places.` };
    if (m[1]!.length > 8) return { error: `"${m[1]}" is too long. Use names of at most 8 characters.` };
    if (raw.some((t) => t.name === m[1])) return { error: `Two transitions are called ${m[1]}.` };
    const [take, give] = [bag(m[2]!), bag(m[3]!)];
    const wrong = take.error ?? give.error;
    if (wrong) return { error: wrong };
    if (!take.items!.length && !give.items!.length) return { error: `${m[1]} has no places.` };
    raw.push({ name: m[1]!, take: take.items!.map(([p, n]) => [index(p), n]), give: give.items!.map(([p, n]) => [index(p), n]) });
  }
  if (places.length > PETRI_LIMITS.places) return { error: `Use at most ${PETRI_LIMITS.places} places.` };
  const counts = (items: [number, number][]) => places.map((_, i) => items.reduce((a, [p, n]) => a + (p === i ? n : 0), 0));
  const transitions = raw.map((t) => ({ name: t.name, take: counts(t.take), give: counts(t.give) }));
  for (const t of transitions) if ([...t.take, ...t.give].some((n) => n > PETRI_LIMITS.weight)) return { error: `${t.name} moves too many tokens at once. Use at most ${PETRI_LIMITS.weight} for one place.` };
  const s = bag(f.start);
  if (s.error) return { error: s.error };
  const stranger = s.items!.find(([p]) => !places.includes(p));
  if (stranger) return { error: `No transition uses the place ${stranger[0]}.` };
  const start = counts(s.items!.map(([p, n]) => [index(p), n]));
  if (start.some((n) => n > PETRI_LIMITS.start)) return { error: `Start with at most ${PETRI_LIMITS.start} tokens in a place.` };
  const words = f.fire.split(/[\s,]+/).filter(Boolean);
  if (words.length > PETRI_LIMITS.steps) return { error: `Fire at most ${PETRI_LIMITS.steps} transitions.` };
  const fire = words.map((w) => transitions.findIndex((t) => t.name === w));
  if (fire.includes(-1)) return { error: `There is no transition called ${words[fire.indexOf(-1)]}.` };
  return { values: { places, transitions, start, fire } };
}

export const petriEnabled = (t: PetriTransition, m: number[]): boolean => t.take.every((n, i) => m[i]! >= n);
export const petriFire = (t: PetriTransition, m: number[]): number[] => m.map((n, i) => n - t.take[i]! + t.give[i]!);

export function solvePetri(input: PetriInput): PetriResult {
  const { places, transitions, start, fire } = input;
  const enabledAt = (m: number[]) => transitions.flatMap((t, i) => (petriEnabled(t, m) ? [i] : []));
  const names = (ids: number[]) => list(ids.map((i) => transitions[i]!.name));
  const can = (ids: number[]) => (ids.length ? `Can fire now: ${names(ids)}.` : 'Nothing can fire: this is a deadlock.');

  // The chosen sequence.
  const frames: PetriFrame[] = [{ tried: -1, fired: false, before: start, marking: start, enabled: enabledAt(start), note: `Start: ${showMarking(places, start)}. ${can(enabledAt(start))}` }];
  for (const id of fire) {
    const t = transitions[id]!;
    const before = frames.at(-1)!.marking;
    if (!petriEnabled(t, before)) {
      const short = t.take.flatMap((n, i) => (before[i]! < n ? [`${places[i]} has ${before[i]} of the ${n} needed`] : []));
      frames.push({ tried: id, fired: false, before, marking: before, enabled: enabledAt(before), note: `${t.name} cannot fire: ${list(short)}. Nothing changes.` });
      continue;
    }
    const marking = petriFire(t, before);
    const enabled = enabledAt(marking);
    frames.push({ tried: id, fired: true, before, marking, enabled, note: `${t.name} fires: takes ${showMarking(places, t.take)}; puts ${showMarking(places, t.give)}. Now ${showMarking(places, marking)}. ${can(enabled)}` });
  }

  // Every marking that can be reached, breadth first.
  const markings = [start];
  const from: { parent: number; via: number }[] = [{ parent: -1, via: -1 }];
  const seen = new Map([[start.join(), 0]]);
  const edges: [number, number, number][] = [];
  const pathTo = (k: number): string[] => (from[k]!.parent < 0 ? [] : [...pathTo(from[k]!.parent), transitions[from[k]!.via]!.name]);
  let growing: string[] = [];
  let growBy: string[] = [];
  let complete = true;
  search: for (let k = 0; k < markings.length; k++) {
    for (const id of enabledAt(markings[k]!)) {
      const next = petriFire(transitions[id]!, markings[k]!);
      const key = next.join();
      if (!seen.has(key)) {
        // More tokens than an earlier marking on the way here: the same steps can be repeated for ever.
        for (let a = k; a >= 0; a = from[a]!.parent) {
          if (!markings[a]!.every((n, i) => next[i]! >= n)) continue;
          growing = places.filter((_, i) => next[i]! > markings[a]![i]!);
          growBy = [...pathTo(k).slice(pathTo(a).length), transitions[id]!.name];
          complete = false;
          break search;
        }
        if (markings.length >= PETRI_LIMITS.markings) {
          complete = false;
          break search;
        }
        seen.set(key, markings.length);
        markings.push(next);
        from.push({ parent: k, via: id });
      }
      edges.push([k, seen.get(key)!, id]);
    }
  }

  // Which markings can still reach one of the goals?
  const reaches = (goals: number[]) => {
    const ok = new Set(goals);
    const into = new Map<number, number[]>();
    for (const [a, b] of edges) into.set(b, [...(into.get(b) ?? []), a]);
    const queue = [...goals];
    for (let q = queue.pop(); q !== undefined; q = queue.pop()) for (const a of into.get(q) ?? []) if (!ok.has(a)) (ok.add(a), queue.push(a));
    return ok.size === markings.length;
  };
  const most = complete ? places.map((_, i) => Math.max(...markings.map((m) => m[i]!))) : [];
  const deadlocks = complete ? markings.flatMap((m, k) => (enabledAt(m).length ? [] : [{ marking: m, path: pathTo(k) }])) : [];
  const dead = complete ? transitions.filter((_, i) => !edges.some((e) => e[2] === i)).map((t) => t.name) : [];
  const live = complete ? transitions.filter((_, i) => edges.some((e) => e[2] === i) && reaches([...new Set(edges.filter((e) => e[2] === i).map((e) => e[0]))])).map((t) => t.name) : [];
  const reversible = complete && reaches([0]);
  const bound = Math.max(0, ...most);

  const lines: string[] = [];
  if (growing.length) {
    lines.push(`Not bounded: ${list(growBy)}${growBy.length === 1 ? '' : ', fired in that order,'} ${growBy.length === 1 ? 'brings' : 'bring'} back everything taken and ${growBy.length === 1 ? 'leaves' : 'leave'} extra tokens in ${list(growing)}. Repeat it and the tokens grow without end, so the markings cannot all be listed.`);
  } else if (!complete) {
    lines.push(`More than ${PETRI_LIMITS.markings} markings can be reached. The search stopped there, so bounds and deadlocks are not settled.`);
  } else {
    lines.push(`${plural(markings.length, 'marking')} can be reached from the start.`);
    lines.push(bound <= 1 ? 'Safe: no place ever holds more than 1 token.' : `${bound}-bounded: the most any place ever holds is ${bound}. ${places.map((p, i) => `${p} ${most[i]}`).join(', ')}.`);
    lines.push(
      deadlocks.length
        ? `Deadlock: ${plural(deadlocks.length, 'reachable marking')} ${deadlocks.length === 1 ? 'lets' : 'let'} nothing fire. ${deadlocks[0]!.path.length ? `The quickest way there: ${deadlocks[0]!.path.join(', ')}, which leaves ${showMarking(places, deadlocks[0]!.marking)}.` : 'The start is one already.'}`
        : 'No deadlock: in every reachable marking something can fire.',
    );
    lines.push(live.length === transitions.length ? 'Live: from every marking, every transition can become possible again.' : `Not live. ${dead.length ? `Can never fire: ${list(dead)}. ` : ''}${live.length ? `Always possible again: ${list(live)}.` : 'No transition is always possible again.'}`);
    lines.push(reversible ? 'Reversible: the start can be reached again from everywhere.' : 'Not reversible: from some marking there is no way back to the start.');
  }
  const verdict = growing.length ? 'The net is not bounded.' : !complete ? `More than ${PETRI_LIMITS.markings} markings can be reached.` : `${plural(markings.length, 'marking')} can be reached, ${deadlocks.length ? 'and the net can deadlock' : 'and the net never deadlocks'}.`;
  return { input, frames, markings, complete, growing, growBy, most, deadlocks, dead, live, reversible, lines, answer: `${fire.length ? 'At the end' : 'At the start'}: ${showMarking(places, frames.at(-1)!.marking)}. ${verdict}` };
}
