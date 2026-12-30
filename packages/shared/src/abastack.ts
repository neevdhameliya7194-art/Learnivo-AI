/**
 * The ABA problem in a lock-free stack. Thread 1 starts a pop: it reads the top node and the node
 * after it, then is paused while thread 2 pops and pushes. Its compare-and-swap (CAS) then checks
 * only that the top is the same node. With a version tag the check also sees that the stack changed.
 * Popped nodes keep their old next pointer, as freed memory often does. Deterministic, no AI.
 */

export type AbaOp = { kind: 'pop' } | { kind: 'push'; node: string };

export interface AbaInput {
  /** Top first. */
  stack: string[];
  ops: AbaOp[];
  tagged: boolean;
}

export interface AbaStep {
  who: 'T1' | 'T2' | '—';
  /** Nodes reached from the top pointer. */
  chain: string[];
  /** Nodes taken out and not put back. */
  freed: string[];
  tag: number;
  note: string;
}

export type AbaOutcome = 'clean' | 'harmless' | 'broken' | 'retry';

export interface AbaResult {
  input: AbaInput;
  steps: AbaStep[];
  outcome: AbaOutcome;
  /** What the stack should hold after a correct pop by T1. */
  expected: string[];
  /** Nodes that should be in the stack but can no longer be reached. */
  lost: string[];
  /** Freed nodes the stack now points to. */
  dangling: string[];
  answer: string;
}

export const ABA_LIMITS = { maxNodes: 6, maxOps: 8 } as const;

export const ABA_EXAMPLES: { label: string; stack: string; ops: string; tagged: boolean }[] = [
  { label: 'ABA breaks the stack', stack: 'A B C', ops: 'pop pop push A', tagged: false },
  { label: 'The same with a tag', stack: 'A B C', ops: 'pop pop push A', tagged: true },
  { label: 'CAS notices a new top', stack: 'A B C', ops: 'push D', tagged: false },
  { label: 'Lucky: nothing lost', stack: 'A B C', ops: 'pop push A', tagged: false },
];

export function parseAba(stackText: string, opsText: string, tagged: boolean): { values?: AbaInput; error?: string } {
  const stack = stackText.trim().toUpperCase().split(/[\s,]+/).filter(Boolean);
  if (!stack.length) return { error: 'Give at least one node, top first, such as A B C.' };
  const bad = stack.find((s) => !/^[A-Z]$/.test(s));
  if (bad) return { error: `"${bad}" is not a node. Use single letters.` };
  if (new Set(stack).size !== stack.length) return { error: 'Every node needs its own letter.' };
  const words = opsText.trim().toUpperCase().split(/[\s,;]+/).filter(Boolean);
  const ops: AbaOp[] = [];
  const live = [...stack];
  const all = new Set(stack);
  for (let i = 0; i < words.length; i++) {
    if (words[i] === 'POP') {
      if (!live.length) return { error: 'Thread 2 pops from an empty stack. Remove a pop or push first.' };
      live.shift();
      ops.push({ kind: 'pop' });
    } else if (words[i] === 'PUSH') {
      const node = words[++i];
      if (!node || !/^[A-Z]$/.test(node)) return { error: 'After push, name one node, such as push A.' };
      if (live.includes(node)) return { error: `${node} is still in the stack, so it cannot be pushed again.` };
      live.unshift(node);
      all.add(node);
      ops.push({ kind: 'push', node });
    } else return { error: `"${words[i]!.toLowerCase().slice(0, 12)}" is not an operation. Use pop or push with a node, such as pop pop push A.` };
  }
  if (all.size > ABA_LIMITS.maxNodes) return { error: `Use at most ${ABA_LIMITS.maxNodes} different nodes.` };
  if (ops.length > ABA_LIMITS.maxOps) return { error: `Give thread 2 at most ${ABA_LIMITS.maxOps} operations.` };
  return { values: { stack, ops, tagged } };
}

export function solveAba(input: AbaInput): AbaResult {
  const next = new Map<string, string | null>();
  input.stack.forEach((n, i) => next.set(n, input.stack[i + 1] ?? null));
  let top: string | null = input.stack[0]!;
  let tag = 0;
  const freed: string[] = [];
  const chain = () => {
    const out: string[] = [];
    for (let n = top; n !== null && !out.includes(n); n = next.get(n) ?? null) out.push(n);
    return out;
  };
  const steps: AbaStep[] = [];
  const show = (n: string | null) => n ?? 'empty';
  const add = (who: AbaStep['who'], note: string) => steps.push({ who, chain: chain(), freed: [...freed], tag, note });
  add('—', `The stack is ${input.stack.join(' → ')}, with ${top} on top.`);
  const [oldTop, oldNext, oldTag] = [top, next.get(top) ?? null, tag];
  const withTag = (t: number) => (input.tagged ? ` and tag ${t}` : '');
  add('T1', `T1 starts a pop. It remembers top = ${oldTop}, next = ${show(oldNext)}${withTag(oldTag)}, and is then paused.`);
  for (const op of input.ops) {
    tag++;
    if (op.kind === 'pop') {
      const gone: string = top!;
      top = next.get(gone) ?? null;
      freed.push(gone);
      add('T2', `T2 pops ${gone}. The top is now ${show(top)}${withTag(tag)}.`);
    } else {
      next.set(op.node, top);
      if (freed.includes(op.node)) freed.splice(freed.indexOf(op.node), 1);
      const under: string | null = top;
      top = op.node;
      add('T2', `T2 pushes ${op.node}, whose next is ${show(under)}. The top is now ${op.node}${withTag(tag)}.`);
    }
  }
  const before = chain();
  const same = top === oldTop && (!input.tagged || tag === oldTag);
  let outcome: AbaOutcome;
  let expected = before.slice(1);
  if (same) {
    outcome = !input.ops.length ? 'clean' : (next.get(oldTop) ?? null) === oldNext ? 'harmless' : 'broken';
    freed.push(oldTop);
    top = oldNext;
    tag++;
    add('T1', `T1 wakes up. CAS finds ${oldTop} on top${input.tagged ? ` with tag ${oldTag}` : ''}, as remembered, so it succeeds and sets top = ${show(oldNext)}.`);
  } else {
    outcome = 'retry';
    const why = top !== oldTop ? `the top is ${show(top)}, not ${oldTop}` : `the top is ${oldTop} again, but the tag is ${tag}, not ${oldTag}`;
    add('T1', `T1 wakes up. CAS fails: ${why}. Nothing is changed, and T1 starts again.`);
    if (top !== null) {
      const gone: string = top;
      top = next.get(gone) ?? null;
      freed.push(gone);
      tag++;
      add('T1', `T1 reads the new top ${gone} and its next, and this time CAS succeeds. The top is now ${show(top)}.`);
    } else {
      expected = [];
      add('T1', 'T1 reads again and finds the stack empty, so there is nothing to pop.');
    }
  }
  const after = chain();
  const lost = expected.filter((n) => !after.includes(n));
  const dangling = after.filter((n) => freed.includes(n));
  const parts = [dangling.length ? `the stack points to freed node${dangling.length === 1 ? '' : 's'} ${dangling.join(', ')}` : '', lost.length ? `node${lost.length === 1 ? '' : 's'} ${lost.join(', ')} ${lost.length === 1 ? 'is' : 'are'} lost` : ''].filter(Boolean);
  const answer =
    outcome === 'broken'
      ? `The CAS succeeds but the stack is broken: ${parts.join(' and ')}.`
      : outcome === 'retry'
        ? 'The CAS fails, T1 tries again, and the stack stays correct.'
        : outcome === 'harmless'
          ? 'The CAS succeeds although the stack was changed in between. This time no harm is done.'
          : 'Nobody interfered, so the CAS succeeds and the stack is correct.';
  return { input, steps, outcome, expected, lost, dangling, answer };
}
