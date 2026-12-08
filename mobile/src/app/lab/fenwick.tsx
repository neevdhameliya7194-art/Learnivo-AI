import { useState } from 'react';
import { parseFenwickOps, parseFenwickValues, runFenwick, type FenwickCell, type FenwickResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Eight numbers', values: '3, 2, -1, 6, 5, 4, -3, 3', ops: 'sum 7\nrange 3 6\nadd 3 4\nrange 3 6' },
  { label: 'Running totals', values: '5, 1, 4, 2, 8, 3', ops: 'sum 6\nadd 2 10\nsum 2\nsum 6' },
  { label: 'Just the tree', values: '1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12', ops: '' },
] as const;

interface Shown {
  key: string;
  r: FenwickResult;
}
const solve = (valuesText: string, opsText: string): { shown?: Shown; error?: string } => {
  const v = parseFenwickValues(valuesText);
  if (!v.values) return { error: v.error };
  const o = parseFenwickOps(opsText, v.values.length);
  if (!o.ops) return { error: o.error };
  const r = runFenwick(v.values, o.ops);
  return { shown: { key: `${v.values.join(',')}|${r.steps.map((s) => s.text).join(' ')}`, r } };
};
const minus = (x: number) => String(x).replace('-', '−');
const cellRows = (cells: FenwickCell[]) => cells.map((c) => [String(c.i), c.binary, String(c.lowbit), c.from === c.to ? String(c.to) : `${c.from}-${c.to}`, minus(c.value)]);

export default function FenwickLab() {
  const [values, setValues] = useState<string>(EXAMPLES[0].values);
  const [ops, setOps] = useState<string>(EXAMPLES[0].ops);
  const now = solve(values, ops);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].values, EXAMPLES[0].ops).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;

  return (
    <Screen title="Fenwick tree" subtitle="A binary indexed tree: prefix sums and updates that each touch only a few cells." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={values === e.values && ops === e.ops}
                  onPress={() => {
                    setValues(e.values);
                    setOps(e.ops);
                  }}
                  testID={`fenwick-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Array (position 1 first)" value={values} onChangeText={setValues} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="fenwick-values" />
            <Input label="Operations, one per line (optional)" value={ops} onChangeText={setOps} multiline numberOfLines={4} autoCorrect={false} autoCapitalize="none" testID="fenwick-ops" />
            {now.error ? (
              <T variant="small" tone="danger" testID="fenwick-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Up to 16 whole numbers and 20 operations. sum 5 adds the first 5 elements, range 3 6 adds positions 3 to 6, and add 4 2 adds 2 to element 4. Positions start at 1.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fenwick-answer" accessibilityLiveRegion="polite">
              Tree for {r.values.length} element{r.values.length === 1 ? '' : 's'}
            </T>
            <MonoTable header={['i', 'Binary', 'Lowbit', 'Covers', 'tree[i]']} rows={cellRows(r.cells)} label="Each cell of the tree before any operation: its index in binary, its lowest set bit, the positions it covers and the sum it stores" testID="fenwick-tree" />
            <T variant="small" tone="muted">
              {'tree[i] holds the sum of the last lowbit(i) elements ending at position i, where lowbit(i) is the lowest set bit of i.'}
            </T>
          </Stack>
        </Card>

        {r.steps.length ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Step by step</T>
              {r.steps.map((s, i) => (
                <Stack key={`${i}-${s.text}`} gap={space.xs}>
                  <T variant="smallStrong" testID={`fenwick-step-${i}`}>
                    {i + 1}. {s.text}
                    {s.result === undefined ? '' : ` = ${minus(s.result)}`}
                  </T>
                  {s.lines.map((l, j) => (
                    <T key={j} variant="small" testID={`fenwick-line-${i}-${j}`}>
                      {l}
                    </T>
                  ))}
                </Stack>
              ))}
            </Stack>
          </Card>
        ) : null}

        {r.changed ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">After the updates</T>
              <T variant="small" testID="fenwick-final-values">
                Array: {r.finalValues.map(minus).join(', ')}
              </T>
              <MonoTable header={['i', 'Binary', 'Lowbit', 'Covers', 'tree[i]']} rows={cellRows(r.finalCells)} label="Each cell of the tree after all the operations" testID="fenwick-final" />
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'lowbit(i) = i AND (−i). A prefix sum starts at i and keeps subtracting lowbit(i); an update starts at i and keeps adding lowbit(i). Both take at most log₂ n + 1 steps.'}</T>
            <T variant="small">{'A plain array gives O(1) updates but O(n) sums; a prefix-sum array gives O(1) sums but O(n) updates. The Fenwick tree gives O(log n) for both in the same n cells.'}</T>
            <T variant="caption" tone="faint">
              {'This is the standard point-update, prefix-sum version with positions from 1. Range updates, two-dimensional trees and the segment tree (which also answers minimum and maximum) are not here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fenwick" />
      </Stack>
    </Screen>
  );
}
