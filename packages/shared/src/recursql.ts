/**
 * WITH RECURSIVE as SQL defines it: the start query fills the result and the working table, then
 * the recursive part joins only the newest rows with the edge table, until no new row comes out.
 * UNION drops rows that were seen before; UNION ALL keeps every row. Deterministic, no AI.
 */

export const RECURSQL_LIMITS = { maxEdges: 24, maxRows: 400, endlessRounds: 8 } as const;

export interface RecursqlInput {
  edges: [string, string][];
  start: string;
  /** UNION ALL keeps duplicates; UNION removes them. */
  all: boolean;
  /** The query also counts the steps, so a row is (node, depth). */
  depth: boolean;
  /** WHERE depth < limit; null for none. Only with depth. */
  limit: number | null;
}

export interface RecursqlRow {
  node: string;
  depth: number;
}

export interface RecursqlRound {
  /** 0 is the start query. */
  n: number;
  /** Rows that go into the result and into the next round. */
  added: RecursqlRow[];
  /** Rows that UNION threw away. */
  dropped: RecursqlRow[];
  note: string;
}

export interface RecursqlResult {
  input: RecursqlInput;
  sql: string;
  rounds: RecursqlRound[];
  /** All rows so far, in the order they were found. */
  rows: RecursqlRow[];
  nodes: string[];
  /** A loop that can be reached from the start, such as B → C → B; null for none. */
  loop: string[] | null;
  /** True when the query would never stop by itself. */
  endless: boolean;
  /** True when the lab gave up because of too many rows, although the query would end. */
  tooMany: boolean;
  lines: string[];
  answer: string;
}

export function parseRecursql(f: { edges: string; start: string; all: boolean; depth: boolean; limit: string }): { values?: RecursqlInput; error?: string } {
  const parts = f.edges
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type at least one row of the table, such as A B.' };
  if (parts.length > RECURSQL_LIMITS.maxEdges) return { error: `Use at most ${RECURSQL_LIMITS.maxEdges} rows.` };
  const edges: [string, string][] = [];
  for (const p of parts) {
    const w = p.split(/\s*(?:->|→|\s)\s*/).filter(Boolean);
    if (w.length !== 2 || !w.every((x) => /^[A-Za-z0-9]{1,8}$/.test(x))) return { error: `"${p}" is not a row. Write two short names, such as A B.` };
    const [a, b] = w as [string, string];
    if (edges.some((e) => e[0] === a && e[1] === b)) return { error: `The row ${a} ${b} is there twice.` };
    edges.push([a, b]);
  }
  const start = f.start.trim();
  if (!start) return { error: 'Type the name to start from.' };
  if (!edges.some((e) => e.includes(start))) return { error: `"${start.slice(0, 12)}" is not in the table.` };
  let limit: number | null = null;
  if (f.depth && f.limit.trim()) {
    limit = Number(f.limit.trim());
    if (!(Number.isInteger(limit) && limit >= 1 && limit <= 12)) return { error: 'The depth limit must be a whole number from 1 to 12, or empty.' };
  }
  return { values: { edges, start, all: f.all, depth: f.depth, limit } };
}

/** A loop that can be reached from the start, found depth first in table order. */
function findLoop(edges: [string, string][], start: string): string[] | null {
  const path: string[] = [];
  const done = new Set<string>();
  const visit = (v: string): string[] | null => {
    const at = path.indexOf(v);
    if (at >= 0) return [...path.slice(at), v];
    if (done.has(v)) return null;
    path.push(v);
    for (const [a, b] of edges) {
      if (a !== v) continue;
      const hit = visit(b);
      if (hit) return hit;
    }
    path.pop();
    done.add(v);
    return null;
  };
  return visit(start);
}

export function recursqlText(input: RecursqlInput): string {
  const { start, all, depth, limit } = input;
  return [
    `WITH RECURSIVE reach(node${depth ? ', depth' : ''}) AS (`,
    `  SELECT '${start}'${depth ? ', 0' : ''}`,
    `  UNION${all ? ' ALL' : ''}`,
    `  SELECT e.child${depth ? ', r.depth + 1' : ''}`,
    '  FROM reach r JOIN edge e ON e.parent = r.node',
    ...(limit === null ? [] : [`  WHERE r.depth < ${limit}`]),
    ')',
    'SELECT * FROM reach;',
  ].join('\n');
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function solveRecursql(input: RecursqlInput): RecursqlResult {
  const { edges, start, all, depth, limit } = input;
  const loop = findLoop(edges, start);
  // Without a limit a loop feeds the query for ever, unless UNION sees that a row is not new.
  // The depth makes every visit a new row, so UNION does not help then.
  const endless = loop !== null && limit === null && (all || depth);
  const show = (r: RecursqlRow) => (depth ? `(${r.node}, ${r.depth})` : r.node);
  const list = (rs: RecursqlRow[]) => (rs.length > 12 ? `${rs.slice(0, 12).map(show).join(', ')} and ${rs.length - 12} more` : rs.map(show).join(', '));
  const key = (r: RecursqlRow) => (depth ? `${r.node} ${r.depth}` : r.node);
  const first = { node: start, depth: 0 };
  const rows = [first];
  const seen = new Set([key(first)]);
  const rounds: RecursqlRound[] = [{ n: 0, added: [first], dropped: [], note: `The start query gives ${show(first)}. It goes into the result and into the working table.` }];
  let work = [first];
  let tooMany = false;
  while (work.length) {
    const n = rounds.length;
    if (endless && n > RECURSQL_LIMITS.endlessRounds) break;
    const found: RecursqlRow[] = [];
    for (const r of work) {
      if (limit !== null && r.depth >= limit) continue;
      for (const [a, b] of edges) if (a === r.node) found.push({ node: b, depth: r.depth + 1 });
    }
    const added: RecursqlRow[] = [];
    const dropped: RecursqlRow[] = [];
    for (const r of found) {
      if (!all && seen.has(key(r))) dropped.push(r);
      else {
        seen.add(key(r));
        added.push(r);
      }
    }
    if (rows.length + added.length > RECURSQL_LIMITS.maxRows) {
      tooMany = true;
      break;
    }
    rows.push(...added);
    const join = `Round ${n}: join the newest ${work.length === 1 ? 'row' : `${work.length} rows`} with the table.`;
    const lost = dropped.length ? ` UNION drops ${list(dropped)}, because ${dropped.length === 1 ? 'it is' : 'they are'} already there.` : '';
    const atLimit = limit !== null && work.every((r) => r.depth >= limit) ? ` The depth has reached the limit ${limit}.` : '';
    rounds.push({ n, added, dropped, note: added.length ? `${join} New: ${list(added)}.${lost}` : `${join} Nothing new comes out.${atLimit}${lost} The query stops.` });
    work = added;
  }
  const nodes = [...new Set(rows.map((r) => r.node))];
  const last = rounds.length - 1;
  const loopText = loop ? loop.join(' → ') : '';
  const lines = [
    loop ? `The table has a loop that can be reached from ${start}: ${loopText}.` : `No loop can be reached from ${start}, so the query must stop: every round goes one step further along a path, and the paths end.`,
    ...(loop
      ? [
          endless
            ? all
              ? 'UNION ALL keeps every row, so the loop is followed again and again.'
              : 'UNION compares whole rows. The same name with a larger depth is a new row, so nothing is dropped and the loop goes on.'
            : limit !== null
              ? `The condition depth < ${limit} cuts the loop off.`
              : 'UNION drops a name that was found before, so the loop is followed only once.',
        ]
      : []),
    endless || tooMany ? `Rows after ${plural(last, 'round')}: ${rows.length}, with ${plural(nodes.length, 'different name')}.` : `Rows in the result: ${rows.length}. Different names: ${nodes.length}.${rows.length > nodes.length ? ' Some names appear more than once, once for each path or depth.' : ''}`,
  ];
  const answer = endless
    ? `This query never stops: ${loopText} is a loop. The lab shows the first ${plural(last, 'round')}.`
    : tooMany
      ? `This query stops, but it makes more than ${RECURSQL_LIMITS.maxRows} rows. The lab shows the first ${plural(last, 'round')}.`
      : `The query stops after ${plural(last, 'round')} with ${plural(rows.length, 'row')}: ${list(rows)}.`;
  return { input, sql: recursqlText(input), rounds, rows, nodes, loop, endless, tooMany, lines, answer };
}
