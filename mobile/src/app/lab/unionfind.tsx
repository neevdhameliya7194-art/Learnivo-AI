import { useState } from 'react';
import { parseDsuOps, runDsu, type DsuResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Eight elements', n: '8', ops: 'union 0 1\nunion 2 3\nunion 0 2\nunion 4 5\nunion 6 7\nunion 4 6\nunion 0 4\nfind 7' },
  { label: 'A chain', n: '5', ops: 'union 1 0\nunion 2 1\nunion 3 2\nunion 4 3\nfind 0' },
  { label: 'Edges of a graph (cycle check)', n: '5', ops: 'union 0 1\nunion 1 2\nunion 3 4\nunion 0 2\nunion 2 3' },
] as const;

interface Shown {
  key: string;
  r: DsuResult;
}
const solve = (nText: string, opsText: string, byRank: boolean, compress: boolean): { shown?: Shown; error?: string } => {
  if (!/^\d{1,2}$/.test(nText.trim())) return { error: 'Type the number of elements as a whole number, like 8.' };
  const n = Number(nText.trim());
  const first = runDsu(n, [], { byRank, compress });
  if (!first.result) return { error: first.error };
  const p = parseDsuOps(opsText, n);
  if (!p.ops) return { error: p.error };
  const out = runDsu(n, p.ops, { byRank, compress });
  if (!out.result) return { error: out.error };
  return { shown: { key: `${n}|${byRank}|${compress}|${p.ops.map((o) => (o.kind === 'find' ? `f${o.a}` : `u${o.a},${o.b}`)).join(' ')}`, r: out.result } };
};

export default function UnionFindLab() {
  const [n, setN] = useState<string>(EXAMPLES[0].n);
  const [ops, setOps] = useState<string>(EXAMPLES[0].ops);
  const [byRank, setByRank] = useState(true);
  const [compress, setCompress] = useState(true);
  const now = solve(n, ops, byRank, compress);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].n, EXAMPLES[0].ops, true, true).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const ids = Array.from({ length: r.n }, (_, i) => String(i));

  return (
    <Screen title="Disjoint sets" subtitle="Union-find as a parent array: every find and union, with union by rank and path compression." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && ops === e.ops}
                  onPress={() => {
                    setN(e.n);
                    setOps(e.ops);
                  }}
                  testID={`dsu-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Number of elements (they are named 0, 1, 2, …)" value={n} onChangeText={setN} keyboardType="number-pad" testID="dsu-n" />
            <Input label="Operations, one per line" value={ops} onChangeText={setOps} multiline autoCorrect={false} autoCapitalize="none" testID="dsu-ops" />
            <Row wrap gap={space.xs}>
              <Chip label="Union by rank" selected={byRank} onPress={() => setByRank(true)} testID="dsu-rank-on" />
              <Chip label="Plain union" selected={!byRank} onPress={() => setByRank(false)} testID="dsu-rank-off" />
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Path compression" selected={compress} onPress={() => setCompress(true)} testID="dsu-compress-on" />
              <Chip label="No compression" selected={!compress} onPress={() => setCompress(false)} testID="dsu-compress-off" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="dsu-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Write union 0 1 or find 3 (u 0 1 and f 3 also work). Up to 16 elements and 30 operations. A plain union puts the root of the second element under the root of the first.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dsu-answer" accessibilityLiveRegion="polite">
              {r.groups.length} set{r.groups.length === 1 ? '' : 's'} at the end
            </T>
            <T variant="small" testID="dsu-count">
              {r.countLine}
            </T>
            <MonoTable
              header={['Element', ...ids]}
              rows={[
                ['Parent', ...r.parent.map(String)],
                ...(r.options.byRank ? [['Rank', ...r.rank.map(String)]] : []),
              ]}
              label="The parent array at the end, and the rank of every element when union by rank is on"
              testID="dsu-final"
            />
            <T variant="caption" tone="muted">
              An element whose parent is itself is the root of its set.{r.options.byRank ? ' Only the rank of a root matters.' : ''}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            {r.steps.map((s, i) => (
              <Stack key={`${i}-${s.text}`} gap={space.xs}>
                <T variant="smallStrong" testID={`dsu-step-${i}`}>
                  {i + 1}. {s.text}
                </T>
                {s.lines.map((l, j) => (
                  <T key={j} variant="small" testID={`dsu-line-${i}-${j}`}>
                    {l}
                  </T>
                ))}
                <T variant="caption" tone="muted" testID={`dsu-parent-${i}`}>
                  Parent: [{s.parent.join(', ')}] · {s.sets} set{s.sets === 1 ? '' : 's'}
                </T>
              </Stack>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Union by rank keeps trees shallow: a root of rank k has at least 2^k elements, so a find climbs at most log₂ n steps. The rank grows only when two roots of equal rank are joined.'}</T>
            <T variant="small">{'Path compression makes every element on the path point straight to the root. With both, m operations cost O(m α(n)), which is almost constant per operation.'}</T>
            <T variant="small">{'Kruskal’s algorithm uses this: an edge whose two ends already have the same root would close a cycle.'}</T>
            <T variant="caption" tone="faint">
              {'Books differ on ties and on plain union (some put the first root under the second), so your parent array may be a mirror of this one with the same sets. Union by size and path halving are not here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dsu" />
      </Stack>
    </Screen>
  );
}
