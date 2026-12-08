import { useState } from 'react';
import { analyseSets, showSetItems, type SetsResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Overlapping sets', u: '1 2 3 4 5 6 7 8 9 10', a: '1 2 3 4 5', b: '4 5 6 7' },
  { label: 'Subset', u: '', a: 'a b', b: 'a b c d' },
  { label: 'Disjoint sets', u: '1 2 3 4 5 6', a: '1 3 5', b: '2 4' },
  { label: 'Small sets, all listed', u: '', a: '1 2', b: 'x y z' },
] as const;

interface Shown {
  key: string;
  r: SetsResult;
}
const solve = (u: string, a: string, b: string): { shown?: Shown; error?: string } => {
  const out = analyseSets(u, a, b);
  if (!out.result) return { error: out.error };
  return { shown: { key: `${u}|${a}|${b}`, r: out.result } };
};

export default function SetsLab() {
  const [u, setU] = useState<string>(EXAMPLES[0].u);
  const [a, setA] = useState<string>(EXAMPLES[0].a);
  const [b, setB] = useState<string>(EXAMPLES[0].b);
  const now = solve(u, a, b);
  // The last valid sets stay on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].u, EXAMPLES[0].a, EXAMPLES[0].b).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;

  return (
    <Screen title="Sets" subtitle="Union, intersection, difference, complement, power set and Cartesian product of two sets." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={u === e.u && a === e.a && b === e.b}
                  onPress={() => {
                    setU(e.u);
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`sets-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Set A" value={a} onChangeText={setA} autoCorrect={false} autoCapitalize="none" testID="sets-a" />
            <Input label="Set B" value={b} onChangeText={setB} autoCorrect={false} autoCapitalize="none" testID="sets-b" />
            <Input label="Universal set U (optional)" value={u} onChangeText={setU} autoCorrect={false} autoCapitalize="none" testID="sets-u" />
            {now.error ? (
              <T variant="small" tone="danger" testID="sets-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last sets that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Separate elements with spaces or commas. Up to 12 elements in A and in B. Complements need a universal set.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sets-answer" accessibilityLiveRegion="polite">
              {r.inclusionExclusion}
            </T>
            <T variant="small" testID="sets-given">
              A = {showSetItems(r.a)}, B = {showSetItems(r.b)}
              {r.universe ? `, U = ${showSetItems(r.universe)}` : ''}
            </T>
            {r.facts.map((f) => (
              <T key={f} variant="small" testID="sets-fact">
                {f}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Results</T>
            <MonoTable
              header={['Set', 'Elements', 'Size']}
              rows={r.rows.map((x) => [x.name, showSetItems(x.items), String(x.items.length)])}
              label="Each set operation with its elements and its size"
              testID="sets-table"
            />
            {r.rows.map((x) => (
              <T key={x.id} variant="small" testID={`sets-${x.id}`}>
                {x.name} = {showSetItems(x.items)}: {x.meaning}.
              </T>
            ))}
            {r.deMorgan ? (
              <>
                <T variant="smallStrong">De Morgan checked on these sets</T>
                {r.deMorgan.map((d) => (
                  <T key={d} variant="small" testID="sets-demorgan">
                    {d}
                  </T>
                ))}
              </>
            ) : (
              <T variant="caption" tone="faint" testID="sets-no-universe">
                No universal set was given, so complements are not shown.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Power set and product</T>
            <T variant="small" testID="sets-power">
              A has {r.a.length} element{r.a.length === 1 ? '' : 's'}, so its power set P(A) has 2^{r.a.length} = {r.powerSetCount} subset{r.powerSetCount === 1 ? '' : 's'}
              {r.powerSet ? `: ${r.powerSet.join(', ')}` : '.'}
            </T>
            <T variant="small" testID="sets-product">
              A × B has {r.a.length} × {r.b.length} = {r.productCount} ordered pair{r.productCount === 1 ? '' : 's'}
              {r.product && r.product.length ? `: ${r.product.join(', ')}` : '.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Inclusion-exclusion: adding |A| and |B| counts the shared elements twice, so subtract |A ∩ B| once.</T>
            <T variant="small">De Morgan: the complement of a union is the intersection of the complements, and the other way round.</T>
            <T variant="caption" tone="faint">A ⊕ B (symmetric difference) is also written A Δ B. A′ is also written Aᶜ or with a bar. The subsets are listed only when A has at most 4 elements, and the pairs only when there are at most 16.</T>
          </Stack>
        </Card>
        <PractiseLink topics="sets" />
      </Stack>
    </Screen>
  );
}
