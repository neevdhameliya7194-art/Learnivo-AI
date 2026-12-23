import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSparse, solveSparse, SPARSE_OPS, sparseShow, type SparseResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Minimum, 1 to 5', values: '5 2 4 7 6 3 1 2', op: 'min', l: '1', r: '5' },
  { label: 'Maximum, whole array', values: '5 2 4 7 6 3 1 2', op: 'max', l: '0', r: '7' },
  { label: 'GCD of a range', values: '12 18 24 36 9 27 45 30', op: 'gcd', l: '2', r: '6' },
  { label: '16 numbers', values: '9 4 11 3 8 15 6 2 13 7 10 1 14 5 12 16', op: 'min', l: '3', r: '13' },
];

function Table({ r, width }: { r: SparseResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.values.length;
  const w = Math.max(260, Math.min(width, 560));
  const left = 34;
  const cw = (w - left - 4) / n;
  const rh = 26;
  const top = 18;
  const gridH = r.levels.length * rh;
  const spanY = top + gridH + 14;
  const h = spanY + 34;
  const x = (i: number) => left + i * cw;
  const fs = cw < 24 ? 9 : 11;
  const span = (from: number, to: number, y: number, color: string) => (
    <G>
      <Line x1={x(from) + 2} x2={x(to + 1) - 2} y1={y} y2={y} stroke={color} strokeWidth={4} strokeLinecap="round" />
      <Line x1={x(from) + 2} x2={x(from) + 2} y1={y - 5} y2={y + 5} stroke={color} strokeWidth={2} />
      <Line x1={x(to + 1) - 2} x2={x(to + 1) - 2} y1={y - 5} y2={y + 5} stroke={color} strokeWidth={2} />
    </G>
  );
  return (
    <Svg width={w} height={h}>
      <G>
        {r.input.values.map((_, i) => (
          <SvgText key={`p${i}`} x={x(i) + cw / 2} y={12} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.textMuted}>
            {i}
          </SvgText>
        ))}
        {r.levels.map((lv) => (
          <G key={lv.k}>
            <SvgText x={left - 6} y={top + lv.k * rh + rh / 2 + 4} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
              {`k${lv.k}`}
            </SvgText>
            {lv.cells.map((v, i) => {
              const used = lv.k === r.k && (i === r.leftStart || i === r.rightStart);
              const color = i === r.leftStart ? c.accent : c.secondary;
              return (
                <G key={i}>
                  <Rect x={x(i) + 1} y={top + lv.k * rh + 1} width={cw - 2} height={rh - 2} rx={4} fill={used ? color : c.border} fillOpacity={used ? 0.3 : 0.35} stroke={used ? color : c.border} strokeWidth={used ? 2.5 : 1} />
                  <SvgText x={x(i) + cw / 2} y={top + lv.k * rh + rh / 2 + 4} fontSize={fs} fontWeight={used ? '800' : '600'} textAnchor="middle" fill={c.text}>
                    {sparseShow(v)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        ))}
        {span(r.leftStart, r.leftStart + 2 ** r.k - 1, spanY, c.accent)}
        {r.rightStart !== r.leftStart ? span(r.rightStart, r.input.r, spanY + 14, c.secondary) : null}
      </G>
    </Svg>
  );
}

export default function SparseTableLab() {
  const { c } = useTheme();
  const [values, setValues] = useState(EXAMPLES[0]!.values);
  const [op, setOp] = useState(EXAMPLES[0]!.op);
  const [l, setL] = useState(EXAMPLES[0]!.l);
  const [rt, setR] = useState(EXAMPLES[0]!.r);
  const [width, setWidth] = useState(320);
  const parsed = parseSparse(values, op, l, rt);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SparseResult>(() => solveSparse(parseSparse(EXAMPLES[0]!.values, EXAMPLES[0]!.op, EXAMPLES[0]!.l, EXAMPLES[0]!.r).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSparse(parsed.values));
  const r = last;
  const n = r.input.values.length;

  return (
    <Screen title="Sparse table" subtitle="Range minimum, maximum or GCD in one step after an n log n build: two blocks of length 2^k that may overlap." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={values === e.values && op === e.op && l === e.l && rt === e.r}
                  onPress={() => {
                    setValues(e.values);
                    setOp(e.op);
                    setL(e.l);
                    setR(e.r);
                  }}
                  testID={`st-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Array (2 to 16 whole numbers)" value={values} onChangeText={setValues} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="st-values" />
            <T variant="smallStrong">Operation</T>
            <Row wrap gap={space.xs}>
              {SPARSE_OPS.map((o) => (
                <Chip key={o.id} label={o.label} selected={op === o.id} onPress={() => setOp(o.id)} testID={`st-op-${o.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Left end l (from 0)" value={l} onChangeText={setL} keyboardType="number-pad" testID="st-l" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Right end r" value={rt} onChangeText={setR} keyboardType="number-pad" testID="st-r" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="st-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="st-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="st-cost">
              {`Building: ${r.buildOps} combine steps for ${n} numbers (about n·log₂ n = ${Math.round(n * Math.log2(n))}). Scanning positions ${r.input.l} to ${r.input.r} directly would take ${r.input.r - r.input.l} steps; the table always takes 1.${r.overlap ? ` Positions ${r.overlap[0]} to ${r.overlap[1]} are counted twice, which is harmless because ${r.input.op === 'gcd' ? 'gcd' : r.input.op}(x, x) = x.` : ''}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The table, level by level</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Sparse table with ${r.levels.length} levels. Row k holds the ${r.input.op} of every block of 2^k numbers. The query uses level ${r.k}, cells ${r.leftStart} and ${r.rightStart}.`}>
              <Table r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Left block, starts at l" />
              <LegendItem color={c.secondary} mark="■" label="Right block, ends at r" />
            </Row>
            <MonoTable
              label="Levels"
              header={['k', 'Block', 'Cells', 'Values']}
              rows={r.levels.map((x) => [String(x.k), String(x.len), String(x.cells.length), x.cells.map(sparseShow).join(' ')])}
              testID="st-levels"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'st[0][i] = a[i]\nst[k][i] = op(st[k−1][i], st[k−1][i + 2^(k−1)])\nquery(l, r): k = ⌊log₂(r − l + 1)⌋\n             op(st[k][l], st[k][r − 2^k + 1])'}
            </T>
            <T variant="small">{'Building takes O(n log n) time and space; each query takes O(1). The two blocks may overlap, so this works only for idempotent operations such as min, max and gcd. For sums, use a Fenwick or segment tree, or combine O(log n) disjoint blocks.'}</T>
            <T variant="caption" tone="faint">
              {'The array cannot change after the build: an update means rebuilding the table. Positions count from 0.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sparsetab" />
      </Stack>
    </Screen>
  );
}
