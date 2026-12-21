/**
 * Inference in a propositional Horn knowledge base, as in Russell and Norvig:
 *   Forward chaining (PL-FC-ENTAILS): every rule keeps a count of premises not yet known; known
 *   symbols leave a FIFO agenda one at a time, lower the counts of the rules they appear in, and a
 *   rule whose count reaches 0 adds its conclusion to the agenda. Data-driven: it finds everything.
 *   Backward chaining: start from the query and, rule by rule in the order written, try to prove
 *   every premise, depth first, refusing a goal already on the current path (no loops).
 *   Goal-driven: it touches only what the query needs. Deterministic, no AI.
 */

export const CHAINING_LIMITS = { maxClauses: 30, maxPremises: 6, maxSteps: 400 } as const;

export interface HornRule {
  premises: string[];
  conclusion: string;
}

export interface ChainingInput {
  facts: string[];
  rules: HornRule[];
  query: string;
}

export interface FcStep {
  popped: string;
  note: string;
  agenda: string[];
}

export interface BcLine {
  depth: number;
  text: string;
  ok: boolean | null;
}

export interface ProofNode {
  symbol: string;
  /** Index of the rule used, or −1 for a fact. */
  rule: number;
  children: ProofNode[];
}

export interface ChainingResult {
  input: ChainingInput;
  fc: FcStep[];
  /** Symbols in the order forward chaining came to know them. */
  known: string[];
  fcEntails: boolean;
  /** Pop number (1-based) at which the query left the agenda; 0 if never. */
  fcFoundAt: number;
  bc: BcLine[];
  bcEntails: boolean;
  /** Distinct symbols backward chaining set as goals. */
  bcGoals: string[];
  proof: ProofNode | null;
  /** Premises backward chaining needed that are neither facts nor conclusions of any rule. */
  missing: string[];
  answer: string;
}

const SYM = /^[A-Za-z][A-Za-z0-9_]{0,15}$/;

export const showRule = (r: HornRule) => `${r.premises.join(' ∧ ')} → ${r.conclusion}`;

export function parseChaining(kbText: string, queryText: string): { values?: ChainingInput; error?: string } {
  const lines = kbText
    .replace(/\r/g, '')
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the knowledge base: facts such as A, and rules such as A & B -> C, one per line.' };
  if (lines.length > CHAINING_LIMITS.maxClauses) return { error: `Use at most ${CHAINING_LIMITS.maxClauses} facts and rules.` };
  const facts: string[] = [];
  const rules: HornRule[] = [];
  for (const [i, line] of lines.entries()) {
    const m = /^(.*?)(=>|->|→|⇒)(.*)$/.exec(line);
    if (!m) {
      if (!SYM.test(line)) return { error: `Line ${i + 1}: "${line}" is neither a fact (one symbol such as A) nor a rule with an arrow.` };
      if (!facts.includes(line)) facts.push(line);
      continue;
    }
    const conclusion = m[3]!.trim();
    if (!SYM.test(conclusion)) return { error: `Line ${i + 1}: a Horn rule concludes exactly one symbol, but the right side is "${conclusion}".` };
    const premises = m[1]!
      .split(/\s*(?:&|\^|∧|,|\band\b)\s*/i)
      .map((x) => x.trim())
      .filter(Boolean);
    if (!premises.length) return { error: `Line ${i + 1}: the rule has no premises. Write a fact as just ${conclusion}.` };
    if (premises.length > CHAINING_LIMITS.maxPremises) return { error: `Line ${i + 1}: use at most ${CHAINING_LIMITS.maxPremises} premises.` };
    for (const p of premises) if (!SYM.test(p)) return { error: `Line ${i + 1}: "${p}" is not a symbol. Join premises with &, and use letters, digits and _ only (no "or", no negation).` };
    rules.push({ premises: [...new Set(premises)], conclusion });
  }
  const query = queryText.trim();
  if (!query) return { error: 'Type the query symbol to prove, such as Q.' };
  if (!SYM.test(query)) return { error: `The query must be one symbol, but it is "${query}".` };
  return { values: { facts, rules, query } };
}

export function solveChaining(input: ChainingInput): ChainingResult {
  const { facts, rules, query } = input;

  // Forward chaining.
  const count = rules.map((r) => r.premises.length);
  const inferred = new Set<string>();
  const agenda = [...facts];
  const known: string[] = [];
  const fc: FcStep[] = [];
  let fcFoundAt = 0;
  while (agenda.length && fc.length < CHAINING_LIMITS.maxSteps) {
    const p = agenda.shift()!;
    if (inferred.has(p)) {
      fc.push({ popped: p, note: `${p} is already known; nothing to do.`, agenda: [...agenda] });
      continue;
    }
    inferred.add(p);
    known.push(p);
    const notes: string[] = [];
    rules.forEach((r, i) => {
      if (!r.premises.includes(p)) return;
      count[i]!--;
      if (count[i] === 0) {
        agenda.push(r.conclusion);
        notes.push(`rule ${i + 1} (${showRule(r)}) count 0, add ${r.conclusion}`);
      } else notes.push(`rule ${i + 1} count ${count[i]}`);
    });
    if (p === query && !fcFoundAt) fcFoundAt = fc.length + 1;
    fc.push({ popped: p, note: `${p} is now known${p === query ? ' (the query)' : ''}. ${notes.length ? `${notes.join('; ')}.` : 'No rule uses it.'}`, agenda: [...agenda] });
  }
  const fcEntails = inferred.has(query);

  // Backward chaining, depth first, rules in written order, no goal repeated on the current path.
  const bc: BcLine[] = [];
  const proven = new Map<string, ProofNode>();
  const goals: string[] = [];
  const missing = new Set<string>();
  let steps = 0;
  const prove = (q: string, path: string[], depth: number): ProofNode | null => {
    if (++steps > CHAINING_LIMITS.maxSteps) return null;
    if (!goals.includes(q)) goals.push(q);
    if (proven.has(q)) {
      bc.push({ depth, text: `${q}: already proved.`, ok: true });
      return proven.get(q)!;
    }
    if (facts.includes(q)) {
      bc.push({ depth, text: `${q}: a fact.`, ok: true });
      const node = { symbol: q, rule: -1, children: [] };
      proven.set(q, node);
      return node;
    }
    if (path.includes(q)) {
      bc.push({ depth, text: `${q}: already a goal on this path, so this branch fails (no loops).`, ok: false });
      return null;
    }
    const options = rules.map((r, i) => ({ r, i })).filter((x) => x.r.conclusion === q);
    if (!options.length) {
      missing.add(q);
      bc.push({ depth, text: `${q}: not a fact and no rule concludes it. Fail.`, ok: false });
      return null;
    }
    for (const { r, i } of options) {
      bc.push({ depth, text: `${q}: try rule ${i + 1}, ${showRule(r)}.`, ok: null });
      const kids: ProofNode[] = [];
      let all = true;
      for (const p of r.premises) {
        const k = prove(p, [...path, q], depth + 1);
        if (!k) {
          all = false;
          break;
        }
        kids.push(k);
      }
      if (all) {
        bc.push({ depth, text: `${q}: proved by rule ${i + 1}.`, ok: true });
        const node = { symbol: q, rule: i, children: kids };
        proven.set(q, node);
        return node;
      }
    }
    bc.push({ depth, text: `${q}: every rule for it failed.`, ok: false });
    return null;
  };
  const proof = prove(query, [], 0);
  const bcEntails = proof !== null;

  const known2 = fcEntails ? `forward chaining knows it at pop ${fcFoundAt} of ${fc.length}, after deriving ${known.length - facts.length} new symbol${known.length - facts.length === 1 ? '' : 's'}` : `forward chaining derives ${known.length - facts.length} new symbol${known.length - facts.length === 1 ? '' : 's'} but never ${query}`;
  const bcText = bcEntails ? `backward chaining proves it with ${goals.length} goal${goals.length === 1 ? '' : 's'} in ${bc.length} steps` : `backward chaining fails${missing.size ? ` (no way to get ${[...missing].join(', ')})` : ''}`;
  const answer = `${fcEntails ? `KB ⊨ ${query}` : `KB does not entail ${query}`}: ${known2}; ${bcText}.`;
  return { input, fc, known, fcEntails, fcFoundAt, bc, bcEntails, bcGoals: goals, proof, missing: [...missing], answer };
}
