import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { ROWBOUNDS_MODE_TEXT, parseRowBounds, rowBoundsRange, solveRowBounds, type RowBoundsMode, type RowBoundsResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; m: string; n: string; mode: RowBoundsMode }[] = [
  { label: 'Textbook: 12 and 5 rows', m: '12', n: '5', mode: 'none' },
  { label: 'B is the key of S', m: '12', n: '5', mode: 'key' },
  { label: 'Foreign key: 40 employees, 6 departments', m: '40', n: '6', mode: 'fk' },
  { label: 'S larger than R', m: '3', n: '8', mode: 'none' },
];

const MODES: { id: RowBoundsMode; label: string }[] = [
  { id: 'none', label: 'B: no constraint' },
  { id: 'key', label: 'B is the key of S' },
  { id: 'fk', label: 'Key of S and foreign key in R' },
];

/** One line per operation: a bar from the fewest to the most rows, on a square-root scale so small sizes stay visible. */
function RangeChart({ r, width }: { r: RowBoundsResult; width: number }) {
  const { c } = useTheme();
  const rowH = 26;
  const top = 8;
  const left = 70;
  const right = 86;
  const height = top + rowH * r.rows.length + 6;
  const high = Math.max(...r.rows.map((x) => x.max), 1);
  const x = (v: number) => left + (Math.sqrt(v) / Math.sqrt(high)) * (width - left - right);
  return (
    <Svg width={width} height={height}>
      <Line x1={left} y1={top} x2={left} y2={height - 6} stroke={c.border} strokeWidth={1} />
      {r.rows.map((row, i) => {
        const y = top + rowH * i + rowH / 2;
        const exact = row.min === row.max;
        const color = exact ? c.secondary : c.accent;
        return (
          <G key={row.id}>
            <SvgText x={left - 14} y={y + 4} fontSize={12} textAnchor="end" fill={c.text}>
              {row.name}
            </SvgText>
            <Line x1={x(row.min)} y1={y} x2={x(row.max)} y2={y} stroke={color} strokeWidth={5} strokeLinecap="round" />
            <Circle cx={x(row.min)} cy={y} r={5} fill={color} />
            <Circle cx={x(row.max)} cy={y} r={5} fill={color} />
            <SvgText x={width - 4} y={y + 4} fontSize={12} textAnchor="end" fill={c.text}>
              {exact ? String(row.min) : `${row.min} to ${row.max}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function RowBoundsLab() {
  const { c } = useTheme();
  const [m, setM] = useState(EXAMPLES[0]!.m);
  const [n, setN] = useState(EXAMPLES[0]!.n);
  const [mode, setMode] = useState<RowBoundsMode>(EXAMPLES[0]!.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseRowBounds(m, n, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RowBoundsResult>(() => solveRowBounds(parseRowBounds('12', '5', 'none').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRowBounds(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setM(e.m);
    setN(e.n);
    setMode(e.mode);
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => m === e.m && n === e.n && mode === e.mode;

  return (
    <Screen title="Result sizes: fewest and most rows" subtitle="How big can a query result be, knowing only the sizes of R and S?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`rb-example-${i}`} />
              ))}
            </Row>
            <Input label="Rows in R" value={m} onChangeText={setM} keyboardType="number-pad" testID="rb-m" />
            <Input label="Rows in S" value={n} onChangeText={setN} keyboardType="number-pad" testID="rb-n" />
            <T variant="small" tone="muted">
              For the joins, R(A, B) and S(B, C) share the column B:
            </T>
            <Row wrap gap={space.xs}>
              {MODES.map((x) => (
                <Chip key={x.id} label={x.label} selected={mode === x.id} onPress={() => setMode(x.id)} testID={`rb-mode-${x.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Fewest to most rows for each operation</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Range of result sizes with ${ROWBOUNDS_MODE_TEXT[r.input.mode]}: ${r.rows.map((x) => `${x.words} ${rowBoundsRange(x.min, x.max)}`).join('; ')}.`}
            >
              <RangeChart r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="↔" label="The size depends on the data" />
              <LegendItem color={c.secondary} mark="●" label="The size is fixed" />
            </Row>
            <T variant="caption" tone="muted">
              The bars are drawn on a square-root scale so that small sizes can still be seen beside the product.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Why</T>
            {r.rows.map((row) => (
              <Stack key={row.id} gap={2}>
                <T variant="smallStrong" testID={`rb-row-${row.id}`}>
                  {`${row.name}, ${row.words}: ${rowBoundsRange(row.min, row.max)}`}
                </T>
                <T variant="small" tone="muted">
                  {row.why}
                </T>
              </Stack>
            ))}
            <MonoTable label="Fewest and most rows for every operation" header={['Operation', 'Fewest', 'Most']} rows={r.rows.map((x) => [x.name, String(x.min), String(x.max)])} testID="rb-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'max(m, n) ≤ |R ∪ S| ≤ m + n\n0 ≤ |R ∩ S| ≤ min(m, n)\nmax(0, m − n) ≤ |R − S| ≤ m\n|R × S| = m × n\n0 ≤ |R ⋈ S| ≤ m × n\n0 ≤ |R ÷ S| ≤ ⌊m / n⌋'}
            </T>
            <T variant="small">{'If the join column is the key of S, a row of R can match at most one row of S, so the join has at most m rows. If it is also a NOT NULL foreign key in R, every row of R matches exactly one, and the join has exactly m rows.'}</T>
            <T variant="small">{'An outer join keeps the rows that found no partner, so a left outer join never has fewer than m rows and a full outer join never has fewer than max(m, n).'}</T>
            <T variant="caption" tone="faint">
              {'Limits: relations are sets, as in relational algebra, so duplicates are removed; SQL without DISTINCT keeps them, and UNION ALL always gives m + n. Both relations hold 1 to 1000 rows. A foreign key that may be NULL behaves like the key-only case for the natural join. Only one join column is considered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rowbounds" />
      </Stack>
    </Screen>
  );
}
