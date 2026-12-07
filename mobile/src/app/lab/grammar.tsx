import { Scissors, Shuffle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { analyseGrammar, END, formatGrammar, GRAMMAR_EXAMPLES, inputSymbols, leftFactor, parseGrammar, predictiveParse, removeLeftRecursion, showProduction, type Grammar } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { Badge, Button, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const START = GRAMMAR_EXAMPLES[0];
const set = (items: string[]) => `{ ${items.join(', ')} }`;

function ParseTrace({ g, input, setInput }: { g: Grammar; input: string; setInput: (t: string) => void }) {
  const a = useMemo(() => analyseGrammar(g), [g]);
  const symbols = useMemo(() => inputSymbols(g, input), [g, input]);
  const r = useMemo(() => (symbols.symbols ? predictiveParse(g, a, symbols.symbols) : null), [g, a, symbols]);
  return (
    <Card>
      <Stack gap={space.sm}>
        <T variant="h3">Parse a string</T>
        <Input label="Input string" value={input} onChangeText={setInput} autoCapitalize="none" autoCorrect={false} error={symbols.error} placeholder={`Terminals: ${g.terminals.join(' ')}`} testID="gr-input" />
        {r ? (
          <>
            <Row wrap>
              <T variant="bodyStrong" style={{ flex: 1 }} tone={r.accepted ? 'default' : 'danger'} accessibilityLiveRegion="polite" testID="gr-verdict">
                {r.message}
              </T>
              <Badge label={r.accepted ? 'Accepted' : 'Rejected'} tone={r.accepted ? 'accent' : 'danger'} />
            </Row>
            <MonoTable header={['Stack', 'Input', 'Action']} rows={r.rows.map((x) => [x.stack, x.input, x.action])} label="Predictive parsing steps" testID="gr-trace" />
            <T variant="caption" tone="faint">
              The top of the stack is on the right. An empty input string is written by leaving the box empty.
            </T>
          </>
        ) : null}
      </Stack>
    </Card>
  );
}

export default function GrammarLab() {
  const { c } = useTheme();
  const [text, setText] = useState<string>(START.text);
  const [input, setInput] = useState<string>(START.input);
  const [note, setNote] = useState<string | null>(null);
  const parsed = useMemo(() => parseGrammar(text), [text]);
  // The last valid grammar stays on screen while a mistake is being corrected.
  const [g, setG] = useState<Grammar>(() => parseGrammar(START.text).grammar!);
  if (parsed.grammar && formatGrammar(parsed.grammar) !== formatGrammar(g)) setG(parsed.grammar);
  const a = useMemo(() => analyseGrammar(g), [g]);

  const pick = (e: (typeof GRAMMAR_EXAMPLES)[number]) => {
    setText(e.text);
    setInput(e.input);
    setNote(null);
  };
  const transform = (fn: typeof removeLeftRecursion, done: string) => {
    const r = fn(g);
    if (r.grammar) {
      setText(formatGrammar(r.grammar));
      setNote(done);
    } else setNote(r.error ?? 'This grammar could not be changed.');
  };
  const columns = [...g.terminals, END];

  return (
    <Screen title="Grammars and LL(1)" subtitle="FIRST and FOLLOW sets, the predictive parsing table, and a parse with the stack at every step." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {GRAMMAR_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => pick(e)} testID={`gr-example-${i}`} />
              ))}
            </Row>
            <Input label="Grammar, one nonterminal per line (the first is the start symbol)" value={text} onChangeText={(t) => (setText(t), setNote(null))} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 130 }} error={parsed.error} testID="gr-grammar" />
            <T variant="caption" tone="faint">
              Write A -&gt; B c | d, with ε or eps for the empty string. With spaces between symbols, words such as id or while stay whole; typed with no spaces at all (S-&gt;aSb), every character is one symbol.
            </T>
            <T variant="small" tone="muted" testID="gr-symbols">
              Read as: nonterminals {g.nonterminals.join(' ')}; terminals {g.terminals.join(' ') || '(none)'}.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h2" style={{ flex: 1 }} accessibilityLiveRegion="polite" testID="gr-ll1">
                {a.ll1 ? 'This grammar is LL(1)' : 'Not LL(1)'}
              </T>
              <Badge label={a.ll1 ? 'No table conflicts' : `${a.conflicts.length} table conflict${a.conflicts.length === 1 ? '' : 's'}`} tone={a.ll1 ? 'accent' : 'warning'} />
            </Row>
            {a.leftRecursive.length ? (
              <T variant="small" testID="gr-left-recursive">
                Left-recursive: {a.leftRecursive.join(', ')}. A left-recursive grammar is never LL(1), because the parser would expand the same nonterminal for ever without reading input.
              </T>
            ) : null}
            {a.needsFactoring.length ? (
              <T variant="small" testID="gr-factoring">
                Needs left factoring: {a.needsFactoring.join(', ')} {a.needsFactoring.length === 1 ? 'has' : 'have'} alternatives that start with the same symbol.
              </T>
            ) : null}
            {a.unreachable.length ? (
              <T variant="small" tone="muted">
                Cannot be reached from {g.start}: {a.unreachable.join(', ')}.
              </T>
            ) : null}
            {a.conflicts.map((x, i) => (
              <T key={i} variant="small" tone="danger" testID="gr-conflict">
                {x.kind} conflict in M[{x.nonterminal}, {x.terminal}]. {x.message}
              </T>
            ))}
            {a.leftRecursive.length || a.needsFactoring.length ? (
              <Row wrap gap={space.sm}>
                {a.leftRecursive.length ? <Button title="Remove left recursion" icon={Shuffle} size="sm" variant="secondary" onPress={() => transform(removeLeftRecursion, 'Left recursion removed: A → Aα | β becomes A → βA′ and A′ → αA′ | ε. The new grammar is in the box above.')} testID="gr-remove-lr" /> : null}
                {a.needsFactoring.length ? <Button title="Left factor" icon={Scissors} size="sm" variant="secondary" onPress={() => transform(leftFactor, 'Left factored: A → αβ | αγ becomes A → αA′ and A′ → β | γ. The new grammar is in the box above.')} testID="gr-factor" /> : null}
              </Row>
            ) : null}
            {note ? (
              <T variant="small" tone="muted" accessibilityLiveRegion="polite" testID="gr-note">
                {note}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">FIRST and FOLLOW</T>
            {g.nonterminals.map((n) => (
              <View key={n} style={{ borderLeftWidth: 3, borderLeftColor: c.border, paddingLeft: space.sm }}>
                <T variant="mono" testID="gr-first">
                  FIRST({n}) = {set(a.first[n]!)}
                </T>
                <T variant="mono" tone="muted" testID="gr-follow">
                  FOLLOW({n}) = {set(a.follow[n]!)}
                </T>
              </View>
            ))}
            <T variant="caption" tone="faint">
              {END} marks the end of the input. ε in a FIRST set means the nonterminal can derive the empty string.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Predictive parsing table</T>
            <View testID="gr-table">
              {g.nonterminals.map((n) => (
                <View key={n} style={{ marginBottom: space.xs }}>
                  {columns
                    .filter((t) => a.table[n]![t]?.length)
                    .map((t) => {
                      const cell = a.table[n]![t]!;
                      return (
                        <T key={t} variant="mono" tone={cell.length > 1 ? 'danger' : 'default'} testID="gr-cell">
                          M[{n}, {t}] = {cell.map((i) => showProduction(g.productions[i]!)).join('  and  ')}
                        </T>
                      );
                    })}
                </View>
              ))}
            </View>
            <T variant="caption" tone="faint">
              A → α goes under every terminal in FIRST(α); if α can vanish, also under every symbol in FOLLOW(A). Entries not listed are errors. Two productions in one entry is a conflict.
            </T>
          </Stack>
        </Card>

        {a.ll1 ? (
          <ParseTrace g={g} input={input} setInput={setInput} />
        ) : (
          <T variant="small" tone="muted" testID="gr-no-parse">
            A string can be parsed here once the table has no conflicts.
          </T>
        )}
      </Stack>
    </Screen>
  );
}
