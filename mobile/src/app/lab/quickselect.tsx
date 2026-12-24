import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { QUICKSELECT_PIVOT_NAMES, parseQuickselect, quickselectShow, solveQuickselect, type QuickselectPivot, type QuickselectResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; list: string; k: string; pivot: QuickselectPivot }[] = [
  { label: 'Median in one partition', list: '7 2 9 4 1 8 5', k: '4', pivot: 'last' },
  { label: 'Worst case: sorted list', list: '1 2 3 4 5 6', k: '1', pivot: 'last' },
  { label: 'First value as pivot', list: '12 3 5 7 4 19 26', k: '3', pivot: 'first' },
  { label: 'Middle value as pivot', list: '9 4 7 1 8 2 6 3 5', k: '5', pivot: 'middle' },
];

const PIVOTS: QuickselectPivot[] = ['last', 'first', 'middle'];

/** The list before the first partition and after each one; the part still in play is outlined. */
function Rounds({ r, width }: { r: QuickselectResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.values.length;
  const label = 46;
  const top = 24;
  const rowH = 40;
  const cellW = (width - label - 2) / n;
  const rows = [{ name: 'Start', values: r.input.values, lo: 0, hi: n - 1, pivotAt: -1, found: false }, ...r.rounds.map((x, i) => ({ name: `After ${i + 1}`, values: x.after, lo: x.lo, hi: x.hi, pivotAt: x.pivotAt, found: x.decision === 'found' }))];
  const height = top + rows.length * rowH + 4;
  const cx = (i: number) => label + i * cellW + cellW / 2;
  return (
    <Svg width={width} height={height}>
      {r.input.values.map((_, i) => (
        <SvgText key={i} x={cx(i)} y={14} fontSize={11} textAnchor="middle" fontWeight={i === r.target ? '700' : '400'} fill={i === r.target ? c.secondary : c.textMuted}>
          {i === r.target ? `k=${i + 1}` : String(i + 1)}
        </SvgText>
      ))}
      <Rect x={label + r.target * cellW} y={top - 4} width={cellW} height={rows.length * rowH + 4} fill={c.secondary} fillOpacity={0.12} />
      {rows.map((row, ri) => {
        const y = top + ri * rowH;
        return (
          <G key={ri}>
            <SvgText x={0} y={y + 22} fontSize={11} fill={c.textMuted}>
              {row.name}
            </SvgText>
            {row.values.map((v, i) => {
              const inPlay = i >= row.lo && i <= row.hi;
              const isPivot = i === row.pivotAt;
              return (
                <G key={i}>
                  <Rect x={label + i * cellW + 1.5} y={y + 3} width={cellW - 3} height={rowH - 10} rx={4} fill={isPivot ? c.accent : 'none'} fillOpacity={isPivot ? 0.22 : 0} stroke={isPivot ? c.accent : inPlay ? c.textMuted : c.border} strokeWidth={isPivot ? 2 : 1} strokeDasharray={inPlay ? undefined : '3 3'} />
                  <SvgText x={cx(i)} y={y + 23} fontSize={cellW < 30 ? 11 : 13} textAnchor="middle" fontWeight={isPivot ? '700' : '400'} fill={inPlay ? c.text : c.textMuted}>
                    {quickselectShow(v)}
                  </SvgText>
                </G>
              );
            })}
            {row.pivotAt >= 0 && !row.found ? <Line x1={cx(row.pivotAt) - cellW / 2 + 3} y1={y + rowH - 4} x2={cx(row.pivotAt) + cellW / 2 - 3} y2={y + rowH - 4} stroke={c.accent} strokeWidth={2} /> : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function QuickselectLab() {
  const { c } = useTheme();
  const [list, setList] = useState(EXAMPLES[0]!.list);
  const [k, setK] = useState(EXAMPLES[0]!.k);
  const [pivot, setPivot] = useState<QuickselectPivot>(EXAMPLES[0]!.pivot);
  const [width, setWidth] = useState(320);
  const parsed = parseQuickselect(list, k, pivot);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<QuickselectResult>(() => solveQuickselect(parseQuickselect(EXAMPLES[0]!.list, EXAMPLES[0]!.k, EXAMPLES[0]!.pivot).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveQuickselect(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setList(e.list);
    setK(e.k);
    setPivot(e.pivot);
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => list === e.list && k === e.k && pivot === e.pivot;

  return (
    <Screen title="Quickselect: k-th smallest" subtitle="Find one position of the sorted order without sorting it all" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`qs-example-${i}`} />
              ))}
            </Row>
            <Input label="List (2 to 10 whole numbers)" value={list} onChangeText={setList} testID="qs-list" />
            <Input label="k (1 = smallest)" value={k} onChangeText={setK} keyboardType="number-pad" testID="qs-k" />
            <T variant="caption" tone="muted">
              Pivot of each partition
            </T>
            <Row wrap gap={space.xs}>
              {PIVOTS.map((p) => (
                <Chip key={p} label={`${QUICKSELECT_PIVOT_NAMES[p][0]!.toUpperCase()}${QUICKSELECT_PIVOT_NAMES[p].slice(1)} value`} selected={pivot === p} onPress={() => setPivot(p)} testID={`qs-pivot-${p}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="qs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="qs-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The list after each partition</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The list at the start and after each of ${r.rounds.length} ${r.rounds.length === 1 ? 'partition' : 'partitions'}, with position ${r.input.k} marked. ${r.rounds.map((x, i) => `After partition ${i + 1}: ${x.after.map(quickselectShow).join(', ')}; pivot ${quickselectShow(x.pivotValue)} at position ${x.pivotAt + 1}.`).join(' ')} The answer is ${quickselectShow(r.value)}.`}
            >
              <Rounds r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Pivot, now in its final sorted position" />
              <LegendItem color={c.secondary} mark="▮" label={`Position k = ${r.input.k}, the one wanted`} />
              <LegendItem color={c.textMuted} mark="□" label="Solid box: part that was partitioned" />
              <LegendItem color={c.textMuted} mark="┄" label="Dashed box: left out, never looked at again" />
            </Row>
            <T variant="caption" tone="muted">
              {`${r.comparisons} of at most ${r.worst} comparisons. Positions count from 1 on the left.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`qs-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'partition a part of m values: m − 1 comparisons\npivot lands at p:  k = p stop,  k < p go left,  k > p go right\naverage O(n), worst n(n − 1)/2 = O(n²)'}
            </T>
            <T variant="small">{'Quickselect is quicksort that follows only one side. After a partition the pivot sits exactly where it would be in the sorted list, with smaller values on its left, so one comparison of positions tells which side holds the k-th smallest. The other side is dropped without ever being sorted.'}</T>
            <T variant="small">{'With good pivots the part in play roughly halves each time: n + n/2 + n/4 + … is less than 2n, which is why the average is linear and beats sorting first (n log n). With bad pivots, such as the last value of an already sorted list, only one value is removed per partition and the work grows to n(n − 1)/2.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: this lab uses the Lomuto partition (the pivot is swapped to the end, then smaller values are moved to the front) with a fixed pivot rule and 2 to 10 values from −99 to 999. Values equal to the pivot stay on its right. Hoare’s partition, a random pivot or the median-of-medians rule (which guarantees O(n)) give different intermediate lists and counts, though the same answer.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="quickselect" />
      </Stack>
    </Screen>
  );
}
