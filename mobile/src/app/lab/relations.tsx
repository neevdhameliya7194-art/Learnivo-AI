import { useState } from 'react';
import { analyseRelation, parseRelation, type Relation, type RelationResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Equivalence relation', set: '1 2 3 4', pairs: '(1,1), (2,2), (3,3), (4,4), (1,2), (2,1), (3,4), (4,3)' },
  { label: 'Divides (partial order)', set: '1 2 3 6', pairs: '(1,1), (2,2), (3,3), (6,6), (1,2), (1,3), (1,6), (2,6), (3,6)' },
  { label: 'A chain to close', set: '1 2 3 4', pairs: '(1,2), (2,3), (3,4)' },
  { label: 'Less than', set: '1 2 3', pairs: '(1,2), (1,3), (2,3)' },
] as const;

interface Shown {
  key: string;
  rel: Relation;
  r: RelationResult;
}
const solve = (set: string, pairs: string): { shown?: Shown; error?: string } => {
  const p = parseRelation(set, pairs);
  if (!p.relation) return { error: p.error };
  return { shown: { key: `${set}|${pairs}`, rel: p.relation, r: analyseRelation(p.relation) } };
};

export default function RelationsLab() {
  const [set, setSet] = useState<string>(EXAMPLES[0].set);
  const [pairs, setPairs] = useState<string>(EXAMPLES[0].pairs);
  const now = solve(set, pairs);
  // The last valid relation stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].set, EXAMPLES[0].pairs).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { rel, r } = last;
  const grid = (m: boolean[][]) => m.map((row, i) => [rel.elements[i]!, ...row.map((v) => (v ? '1' : '0'))]);

  return (
    <Screen title="Relations and closures" subtitle="Reflexive, symmetric, antisymmetric, transitive: which hold and why not, plus the three closures." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={set === e.set && pairs === e.pairs}
                  onPress={() => {
                    setSet(e.set);
                    setPairs(e.pairs);
                  }}
                  testID={`relations-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Set A" value={set} onChangeText={setSet} autoCorrect={false} autoCapitalize="none" testID="relations-set" />
            <Input label="Pairs in the relation R" value={pairs} onChangeText={setPairs} multiline numberOfLines={3} autoCorrect={false} autoCapitalize="none" testID="relations-pairs" />
            {now.error ? (
              <T variant="small" tone="danger" testID="relations-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last relation that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Up to 8 elements. Write pairs as (a, b). Leave the pairs empty for the empty relation.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="relations-answer" accessibilityLiveRegion="polite">
              {r.verdict}
            </T>
            {r.classes ? (
              <T variant="small" testID="relations-classes">
                Equivalence classes: {r.classes.map((c) => `{${c.join(', ')}}`).join(', ')}
              </T>
            ) : null}
            {r.properties.map((p) => (
              <T key={p.id} variant="small" testID={`relations-${p.id}`}>
                {p.name}: {p.holds ? 'yes' : 'no'}. {p.reason}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Matrix of R</T>
            <MonoTable header={['', ...rel.elements]} rows={grid(r.matrix)} divider={1} label="Relation matrix: 1 in row a, column b means (a, b) is in R" testID="relations-matrix" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Closures</T>
            {[r.closures.reflexive, r.closures.symmetric, r.closures.transitive].map((c) => (
              <T key={c.name} variant="small" testID="relations-closure">
                {c.name}: {c.added.length ? `add ${c.added.join(', ')} (${c.size} pairs in all)` : 'nothing to add, R already has this property'}
              </T>
            ))}
            <T variant="smallStrong">Matrix of the transitive closure</T>
            <MonoTable header={['', ...rel.elements]} rows={grid(r.transitiveMatrix)} divider={1} label="Matrix of the transitive closure, found with Warshall's algorithm" testID="relations-transitive-matrix" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Equivalence relation = reflexive + symmetric + transitive; it splits the set into classes. Partial order = reflexive + antisymmetric + transitive.</T>
            <T variant="small">Antisymmetric is not the opposite of symmetric: a relation can be both (only loops), or neither. A closure adds the fewest pairs needed to gain a property.</T>
            <T variant="caption" tone="faint">The transitive closure is found with the Warshall algorithm: for each middle element k, connect a to b whenever a reaches k and k reaches b. When a property fails, only the first counterexample is shown.</T>
          </Stack>
        </Card>
        <PractiseLink topics="closure" />
      </Stack>
    </Screen>
  );
}
