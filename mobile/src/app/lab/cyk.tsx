import { useState } from 'react';
import { cyk, parseCnf, parseCykInput, type CnfGrammar, type CykResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const CLASSIC = 'S -> AB | BC\nA -> BA | a\nB -> CC | b\nC -> AB | a';
const BALANCED = 'S -> AB | AC\nC -> SB\nA -> a\nB -> b';
const EXAMPLES = [
  { label: 'Classic: baaba', grammar: CLASSIC, input: 'baaba' },
  { label: 'Classic: baa (rejected)', grammar: CLASSIC, input: 'baa' },
  { label: 'a^n b^n: aaabbb', grammar: BALANCED, input: 'aaabbb' },
  { label: 'a^n b^n: abab (rejected)', grammar: BALANCED, input: 'abab' },
] as const;

interface Shown {
  key: string;
  g: CnfGrammar;
  r: CykResult;
}
const solve = (grammar: string, input: string): { shown?: Shown; error?: string } => {
  const p = parseCnf(grammar);
  if (!p.grammar) return { error: p.error };
  const s = parseCykInput(input, p.grammar);
  if (s.input === undefined) return { error: s.error };
  return { shown: { key: `${grammar}|${s.input}`, g: p.grammar, r: cyk(p.grammar, s.input) } };
};

export default function CykLab() {
  const [grammar, setGrammar] = useState<string>(EXAMPLES[0].grammar);
  const [input, setInput] = useState<string>(EXAMPLES[0].input);
  const now = solve(grammar, input);
  // The last valid table stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].grammar, EXAMPLES[0].input).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { g, r } = last;
  const n = r.input.length;
  // Longest substrings on top, as the triangle is usually drawn.
  const tableRows = [...r.rows].reverse().map((row) => [String(row[0]!.length), ...Array.from({ length: n }, (_, i) => (row[i] ? (row[i]!.variables.length ? row[i]!.variables.join(',') : '∅') : ''))]);
  const explained = r.rows.slice(1).flat().filter((c) => c.reasons.length);

  return (
    <Screen title="CYK parsing" subtitle="Is a string in the language of a grammar in Chomsky normal form? The table, cell by cell." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={grammar === e.grammar && input === e.input}
                  onPress={() => {
                    setGrammar(e.grammar);
                    setInput(e.input);
                  }}
                  testID={`cyk-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Grammar in Chomsky normal form, one rule per line" value={grammar} onChangeText={setGrammar} multiline numberOfLines={5} autoCorrect={false} autoCapitalize="none" testID="cyk-grammar" />
            <Input label="String to test" value={input} onChangeText={setInput} autoCorrect={false} autoCapitalize="none" testID="cyk-input" />
            {now.error ? (
              <T variant="small" tone="danger" testID="cyk-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last table that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Capital letters are variables; small letters and digits are terminals. Every rule must be A {'->'} BC or A {'->'} a. The first rule gives the start symbol. Strings of up to 8 symbols.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cyk-answer" accessibilityLiveRegion="polite">
              {r.accepted ? 'Accepted' : 'Rejected'}
            </T>
            <T variant="small" testID="cyk-verdict">
              {r.verdict}
            </T>
            {r.derivation ? (
              <T variant="small" testID="cyk-derivation">
                Leftmost derivation: {r.derivation.join(' ⇒ ')}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">CYK table</T>
            <MonoTable
              header={['Len', ...[...r.input].map((ch, i) => `${i + 1}:${ch}`)]}
              rows={tableRows}
              divider={1}
              label={`CYK table for ${r.input}: the row is the substring length, the column is where the substring starts, and each cell lists the variables that generate that substring`}
              testID="cyk-table"
            />
            <T variant="caption" tone="faint">
              Start symbol {g.start}. A cell in row L, column i covers the L symbols starting at position i. The top-left cell covers the whole string.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How each cell was filled</T>
            <T variant="small" testID="cyk-base">
              Length 1: {r.rows[0]!.map((c) => `${c.substring} gives ${c.variables.length ? c.variables.join(', ') : '∅'}`).join('; ')}.
            </T>
            {explained.length ? (
              explained.map((c) => (
                <T key={`${c.start}-${c.length}`} variant="small" testID="cyk-cell">
                  {c.substring} (start {c.start}, length {c.length}): {c.reasons.join('; ')}
                </T>
              ))
            ) : n > 1 ? (
              <T variant="small" testID="cyk-none">
                No longer substring can be built from two smaller parts, so every other cell is empty.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              In a reason such as S {'->'} BC (b | a), the bar shows where the substring was split: B gives the left part and C the right part. Cells not listed are empty.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Fill the table by length. For a substring of length L, try every split into two shorter parts and every rule A {'->'} BC with B in the left cell and C in the right cell.</T>
            <T variant="small">The string is in the language exactly when the start symbol is in the cell for the whole string. The running time is O(n³) times the number of rules.</T>
            <T variant="caption" tone="faint">Only one derivation is shown even when the string has several (an ambiguous grammar). This lab does not convert a grammar to Chomsky normal form for you.</T>
          </Stack>
        </Card>
        <PractiseLink topics="cyk" />
      </Stack>
    </Screen>
  );
}
