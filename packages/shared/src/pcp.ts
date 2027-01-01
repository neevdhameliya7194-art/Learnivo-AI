/**
 * Post correspondence problem (PCP): dominoes with a top and a bottom string; is there a
 * non-empty sequence of dominoes (repeats allowed) whose tops spell the same string as the
 * bottoms? PCP is undecidable in general, so the search is bounded. A breadth-first search over
 * "overhangs" (the part of the longer row still waiting to be matched) finds a shortest match,
 * and among shortest matches the one first in tile-number order. If every reachable overhang has
 * been explored without a match, there is provably no match. Deterministic, no AI.
 */

export const PCP_LIMITS = { maxTiles: 6, maxLen: 8, maxDepth: 20, maxStates: 50000 } as const;

export interface PcpTile {
  top: string;
  bottom: string;
}

export interface PcpInput {
  tiles: PcpTile[];
  /** The largest number of dominoes the search will try. */
  depth: number;
}

export interface PcpStep {
  /** 1-based tile number just placed. */
  tile: number;
  top: string;
  bottom: string;
  /** What is left over: 'top' when the top row is ahead, 'bottom' when the bottom is ahead. */
  ahead: 'top' | 'bottom' | 'none';
  overhang: string;
  note: string;
}

export interface PcpResult {
  input: PcpInput;
  status: 'match' | 'none' | 'unknown';
  /** 1-based tile numbers of the match. */
  match: number[];
  matched: string;
  steps: PcpStep[];
  /** Tiles that can start a match (one string a prefix of the other). */
  starters: number[];
  /** New overhangs found at each number of dominoes (index 0 = one domino). */
  frontier: number[];
  explored: number;
  /** Why no match can exist, when that is proved. */
  reason: string;
  answer: string;
}

export function parsePcp(tilesText: string, depthText: string): { values?: PcpInput; error?: string } {
  const parts = tilesText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < 1) return { error: 'Type the dominoes as top/bottom pairs, such as a/ab, b/ca.' };
  if (parts.length > PCP_LIMITS.maxTiles) return { error: `Use at most ${PCP_LIMITS.maxTiles} dominoes.` };
  const tiles: PcpTile[] = [];
  for (const p of parts) {
    const m = /^([A-Za-z0-9]+)\s*\/\s*([A-Za-z0-9]+)$/.exec(p);
    if (!m) return { error: `"${p}" is not a domino. Write top/bottom with letters or digits on both sides, such as ab/a.` };
    if (m[1]!.length > PCP_LIMITS.maxLen || m[2]!.length > PCP_LIMITS.maxLen) return { error: `Keep each side of a domino to ${PCP_LIMITS.maxLen} symbols or fewer.` };
    tiles.push({ top: m[1]!, bottom: m[2]! });
  }
  const depth = Number(depthText.trim());
  if (!Number.isInteger(depth) || depth < 1 || depth > PCP_LIMITS.maxDepth) return { error: `Search up to 1 to ${PCP_LIMITS.maxDepth} dominoes (a whole number).` };
  return { values: { tiles, depth } };
}

/** Add a domino to an overhang. Returns the new overhang, or null when the rows disagree. */
function extend(ahead: 'top' | 'bottom' | 'none', over: string, t: PcpTile): { ahead: 'top' | 'bottom' | 'none'; over: string } | null {
  const top = (ahead === 'top' ? over : '') + t.top;
  const bottom = (ahead === 'bottom' ? over : '') + t.bottom;
  if (top.startsWith(bottom)) return top.length === bottom.length ? { ahead: 'none', over: '' } : { ahead: 'top', over: top.slice(bottom.length) };
  if (bottom.startsWith(top)) return { ahead: 'bottom', over: bottom.slice(top.length) };
  return null;
}

const key = (a: string, o: string) => `${a}:${o}`;

export function solvePcp(input: PcpInput): PcpResult {
  const { tiles, depth } = input;
  const starters = tiles.map((t, i) => (extend('none', '', t) ? i + 1 : 0)).filter(Boolean);
  type Node = { ahead: 'top' | 'bottom' | 'none'; over: string; path: number[] };
  const seen = new Set<string>();
  let level: Node[] = [{ ahead: 'none', over: '', path: [] }];
  const frontier: number[] = [];
  let explored = 0;
  let match: number[] = [];
  let capped = false;
  for (let d = 1; d <= depth && level.length && !match.length; d++) {
    const next: Node[] = [];
    for (const node of level) {
      for (let i = 0; i < tiles.length; i++) {
        const e = extend(node.ahead, node.over, tiles[i]!);
        if (!e) continue;
        const path = [...node.path, i + 1];
        if (e.ahead === 'none') {
          match = path;
          break;
        }
        const k = key(e.ahead, e.over);
        if (seen.has(k)) continue;
        seen.add(k);
        explored++;
        next.push({ ahead: e.ahead, over: e.over, path });
        if (explored >= PCP_LIMITS.maxStates) capped = true;
      }
      if (match.length || capped) break;
    }
    if (!match.length) frontier.push(next.length);
    level = capped ? [] : next;
  }

  const steps: PcpStep[] = [];
  let top = '';
  let bottom = '';
  let ahead: 'top' | 'bottom' | 'none' = 'none';
  let over = '';
  for (const n of match) {
    const t = tiles[n - 1]!;
    top += t.top;
    bottom += t.bottom;
    const e: { ahead: PcpStep['ahead']; over: string } = extend(ahead, over, t)!;
    ahead = e.ahead;
    over = e.over;
    const note = ahead === 'none' ? `Domino ${n} (${t.top}/${t.bottom}): both rows read ${top}. Match.` : `Domino ${n} (${t.top}/${t.bottom}): the ${ahead} row is ahead by "${over}".`;
    steps.push({ tile: n, top, bottom, ahead, overhang: over, note });
  }

  let status: PcpResult['status'];
  let reason = '';
  if (match.length) status = 'match';
  else if (!starters.length) {
    status = 'none';
    reason = 'No domino can start: on every domino the top and bottom differ in their first symbols.';
  } else if (tiles.every((t) => t.top.length > t.bottom.length) || tiles.every((t) => t.top.length < t.bottom.length)) {
    status = 'none';
    reason = `Every domino's ${tiles[0]!.top.length > tiles[0]!.bottom.length ? 'top' : 'bottom'} is longer than its other side, so the rows can never be the same length.`;
  } else if (!capped && level.length === 0) {
    status = 'none';
    reason = `The search ran out of new overhangs after ${frontier.length} domino${frontier.length === 1 ? '' : 'es'}: every way of continuing repeats an overhang already seen or makes the rows disagree.`;
  } else status = 'unknown';

  const answer =
    status === 'match'
      ? `A match with ${match.length} domino${match.length === 1 ? '' : 'es'}: ${match.join(' ')}. Both rows read ${top}.`
      : status === 'none'
        ? `No match exists. ${reason}`
        : `No match with up to ${depth} domino${depth === 1 ? '' : 'es'}${capped ? ` (the search stopped at ${PCP_LIMITS.maxStates} overhangs)` : ''}. PCP is undecidable, so a longer search might still find one.`;
  return { input, status, match, matched: match.length ? top : '', steps, starters, frontier, explored, reason, answer };
}
