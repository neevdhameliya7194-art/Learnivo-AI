import { useState } from 'react';
import { compareFormulas, parseFormula, relatedConditionals, showFormula, logicTable, type Formula } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Modus ponens', a: '(p -> q) & p -> q', b: '' },
  { label: 'De Morgan', a: '~(p & q)', b: '~p | ~q' },
  { label: 'Implication', a: 'p -> q', b: '~q -> ~p' },
  { label: 'Converse is different', a: 'p -> q', b: 'q -> p' },
  { label: 'Contradiction', a: 'p & ~p', b: '' },
  { label: 'Three statements', a: '(p | q) -> r', b: '(p -> r) & (q -> r)' },
] as const;

interface Shown {
  key: string;
  formula: Formula;
  variables: string[];
  second: Formula | null;
}
const solve = (a: string, b: string): { shown?: Shown; error?: string } => {
  const first = parseFormula(a);
  if (!first.formula) return { error: first.error };
  if (!b.trim()) return { shown: { key: `${a}|`, formula: first.formula, variables: first.variables!, second: null } };
  const second = parseFormula(b);
  if (!second.formula) return { error: `Second formula: ${second.error}` };
  return { shown: { key: `${a}|${b}`, formula: first.formula, variables: first.variables!, second: second.formula } };
};

export default function PropLogicLab() {
  const [a, setA] = useState<string>(EXAMPLES[0].a);
  const [b, setB] = useState<string>(EXAMPLES[0].b);
  const now = solve(a, b);
  // The last valid formula stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].a, '').shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const t = logicTable(last.formula, last.variables);
  const related = relatedConditionals(last.formula);
  const same = last.second ? compareFormulas(last.formula, last.second) : null;
  const tf = (v: boolean) => (v ? 'T' : 'F');

  return (
    <Screen title="Propositional logic" subtitle="A truth table with a column for every step, and whether the formula is a tautology, a contradiction or neither." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`logic-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Formula" value={a} onChangeText={setA} autoCorrect={false} autoCapitalize="none" testID="logic-formula" />
            <Input label="Second formula to compare (optional)" value={b} onChangeText={setB} autoCorrect={false} autoCapitalize="none" testID="logic-second" />
            {now.error ? (
              <T variant="small" tone="danger" testID="logic-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last formula that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Use letters for statements, ~ for not, & for and, | for or, -> for implies, <-> for if and only if, and xor. Words work too: not, and, or, implies, iff. Up to 5 letters.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="logic-answer" accessibilityLiveRegion="polite">
              {t.summary}
            </T>
            <T variant="small" testID="logic-shown">
              {showFormula(last.formula)}
            </T>
            <MonoTable
              header={[...t.variables, ...t.columns]}
              rows={t.rows.map((r) => r.map(tf))}
              divider={t.variables.length}
              label={`Truth table with ${t.rows.length} rows; T is true and F is false`}
              testID="logic-table"
            />
            {t.kind === 'contingency' ? (
              <T variant="small" tone="muted" testID="logic-true-rows">
                True when: {t.rows.filter((_, i) => t.result[i]).map((r) => t.variables.map((v, j) => `${v} = ${tf(r[j]!)}`).join(', ')).join('; ')}.
              </T>
            ) : null}
          </Stack>
        </Card>

        {same ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Comparing the two</T>
              <T variant="small">
                {showFormula(last.formula)} and {showFormula(last.second!)}
              </T>
              <T variant="small" testID="logic-equivalent">
                {same.summary}
              </T>
            </Stack>
          </Card>
        ) : null}

        {related ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Related statements</T>
              <T variant="small" testID="logic-converse">
                Converse: {related.converse}
              </T>
              <T variant="small" testID="logic-inverse">
                Inverse: {related.inverse}
              </T>
              <T variant="small" testID="logic-contrapositive">
                Contrapositive: {related.contrapositive} (always equivalent to the original)
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">p → q is false only when p is true and q is false. It is the same as ¬p ∨ q, and the same as its contrapositive ¬q → ¬p, but not the same as its converse q → p.</T>
            <T variant="small">A tautology is true in every row, a contradiction in none, and a contingency in some. Two formulas are equivalent when their final columns match in every row.</T>
            <T variant="caption" tone="faint">Order of working when brackets are left out: not, then and, then or and xor, then implies (right to left), then if and only if. Rows are listed with all true first, as most textbooks do.</T>
          </Stack>
        </Card>
        <PractiseLink topics="logic" />
      </Stack>
    </Screen>
  );
}
