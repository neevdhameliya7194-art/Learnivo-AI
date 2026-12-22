import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseWinFn, showWinFn, solveWinFn, type WinFnResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  rows: string;
  top: string;
  partition: boolean;
  desc: boolean;
  frame: 'range' | 'rows';
}

const EXAMPLES: (Form & { label: string })[] = [
  { label: 'Toppers by department', rows: 'Asha CSE 91\nBilal CSE 84\nChitra CSE 91\nDev CSE 77\nEsha ECE 88\nFarhan ECE 88\nGita ECE 95', top: '2', partition: true, desc: true, frame: 'range' },
  { label: 'Whole class', rows: 'Asha CSE 91\nBilal CSE 84\nChitra CSE 91\nDev CSE 77\nEsha ECE 88\nFarhan ECE 88\nGita ECE 95', top: '3', partition: false, desc: true, frame: 'range' },
  { label: 'Running total of sales', rows: 'Mon Shop 40\nTue Shop 55\nWed Shop 55\nThu Shop 70', top: '1', partition: false, desc: false, frame: 'rows' },
];

/** One bar per row in window order; the bars inside the current row's frame are filled. */
function Bars({ r, at, width }: { r: WinFnResult; at: number; width: number }) {
  const { c } = useTheme();
  const cur = r.rows[at]!;
  const rowH = 24;
  const gap = 20;
  const most = Math.max(1, ...r.rows.map((q) => Math.abs(q.value)));
  const nameW = 78;
  const full = width - nameW - 58;
  const starts = [...new Set(r.rows.map((q) => q.from))];
  const top = (i: number) => i * rowH + starts.filter((f) => f <= i).length * gap;
  return (
    <Svg width={width} height={top(r.rows.length - 1) + rowH + 4}>
      {r.rows.map((q, i) => {
        const y = top(i);
        const same = q.from === cur.from;
        const inFrame = same && i <= cur.frameTo;
        const now = i === at;
        const color = now ? c.warning : inFrame ? c.accent : c.textFaint;
        return (
          <G key={q.name}>
            {q.from === i ? (
              <SvgText x={2} y={y - 6} fontSize={11} fontWeight="700" fill={c.text}>
                {r.input.partition ? `Partition ${q.group}` : 'One window: the whole table'}
              </SvgText>
            ) : null}
            <SvgText x={2} y={y + 15} fontSize={11} fontWeight={now ? '700' : '400'} fill={c.text}>
              {`${now ? '▸ ' : ''}${q.name}`}
            </SvgText>
            <Rect x={nameW} y={y + 2} width={Math.max(2, (Math.abs(q.value) / most) * full)} height={rowH - 6} rx={4} fill={color} fillOpacity={inFrame ? 0.45 : 0.12} stroke={color} strokeWidth={now ? 2.4 : 1} />
            <SvgText x={width - 2} y={y + 15} fontSize={11} textAnchor="end" fill={c.text}>
              {showWinFn(q.value)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function WindowFunctionLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Form>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseWinFn(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WinFnResult>(() => solveWinFn(parseWinFn(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWinFn(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const sh = showWinFn;

  return (
    <Screen title="SQL window functions" subtitle="Rank, compare and add up rows without collapsing them into groups." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={(['rows', 'top', 'partition', 'desc', 'frame'] as const).every((k) => f[k] === x[k])} onPress={() => setF(x)} testID={`wf-example-${i}`} />
              ))}
            </Row>
            <Input label="Rows: name, department, marks (one row on each line)" value={f.rows} onChangeText={(rows) => setF({ ...f, rows })} multiline autoCorrect={false} testID="wf-rows" />
            <Row wrap gap={space.xs}>
              <Chip label="PARTITION BY dept" selected={f.partition} onPress={() => setF({ ...f, partition: !f.partition })} testID="wf-partition" />
              <Chip label="Highest first" selected={f.desc} onPress={() => setF({ ...f, desc: true })} testID="wf-desc" />
              <Chip label="Lowest first" selected={!f.desc} onPress={() => setF({ ...f, desc: false })} testID="wf-asc" />
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="RANGE frame (default)" selected={f.frame === 'range'} onPress={() => setF({ ...f, frame: 'range' })} testID="wf-range" />
              <Chip label="ROWS frame" selected={f.frame === 'rows'} onPress={() => setF({ ...f, frame: 'rows' })} testID="wf-rowsframe" />
            </Row>
            <Input label="N in the top-N query" value={f.top} onChangeText={(top) => setF({ ...f, top })} keyboardType="number-pad" testID="wf-top" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Rows in window order. The current row is ${row.name} with ${sh(row.value)}. Its running total adds ${row.frameTo - row.from + 1} of the ${row.to - row.from + 1} rows in its window.`}
            >
              <Bars r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="▸" label="Current row" />
              <LegendItem color={c.accent} mark="Σ" label="Also in its frame" />
            </Row>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The result of the query</T>
            <MonoTable
              label="Window function results"
              header={['name', 'dept', 'marks', 'row_num', 'rnk', 'dense', 'prev', 'next', 'running']}
              rows={r.rows.map((q) => [q.name, q.group, sh(q.value), String(q.rowNumber), String(q.rank), String(q.dense), sh(q.lag), sh(q.lead), sh(q.running)])}
              testID="wf-table"
            />
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="wf-sql">
              {r.sql}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">{`Rows with a rank of at most ${r.input.top}`}</T>
            <T variant="small" testID="wf-kept-row">{`ROW_NUMBER: ${r.kept.rowNumber.join(', ')}`}</T>
            <T variant="small" testID="wf-kept-rank">{`RANK: ${r.kept.rank.join(', ')}`}</T>
            <T variant="small" testID="wf-kept-dense">{`DENSE_RANK: ${r.kept.dense.join(', ')}`}</T>
            <T variant="small">A window function cannot be used in WHERE, because WHERE runs first. Put the query in a subquery or a CTE, then filter on its rank.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">GROUP BY gives one row for each group. A window function keeps every row and adds a column worked out from the rows around it.</T>
            <T variant="small">After a tie, RANK leaves a gap (1, 1, 3) and DENSE_RANK does not (1, 1, 2). ROW_NUMBER never repeats, so it splits ties arbitrarily unless ORDER BY has a tie-breaker.</T>
            <T variant="small">With ORDER BY and no frame, SUM uses RANGE UNBOUNDED PRECEDING, so tied rows all get the total that includes every one of them. Write ROWS for a total that grows one row at a time.</T>
            <T variant="caption" tone="faint">
              Tied rows stay in the order you typed them; a real database may return them in any order. NULL marks, NTILE and sliding frames are not covered, and no SQL is run.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="winfn" />
      </Stack>
    </Screen>
  );
}
