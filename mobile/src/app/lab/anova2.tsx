import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { ANOVA_ALPHAS, parseAnova2, showAnova2, solveAnova2, type Anova2Result, type AnovaAlpha } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Both matter', text: '3 4 5 6\n4 6 7 7\n8 8 9 11' },
  { label: 'Blocking saves the test', text: '40 44 47\n52 55 60\n31 36 38\n64 66 71' },
  { label: 'Only the rows differ', text: '20 21 19\n30 28 31\n25 27 25' },
  { label: 'Nothing significant', text: '12 15 11\n14 10 13\n11 14 15' },
];

/** One line for each row across the columns, with the column means drawn thick. */
function Profiles({ r, width }: { r: Anova2Result; width: number }) {
  const { c } = useTheme();
  const { data } = r.input;
  const cols = data[0]!.length;
  const all = data.flat();
  const lo = Math.min(...all);
  const span = Math.max(...all) - lo || 1;
  const left = 38;
  const right = width - 26;
  const top = 14;
  const h = 170;
  const X = (j: number) => left + ((right - left) * j) / (cols - 1);
  const Y = (v: number) => top + h - ((v - lo) / span) * h;
  const dashes = [undefined, '8 4', '3 3', '10 3 2 3'];
  return (
    <Svg width={width} height={top + h + 30}>
      {[lo, lo + span / 2, lo + span].map((v) => (
        <G key={v}>
          <Line x1={left} y1={Y(v)} x2={right} y2={Y(v)} stroke={c.text} strokeOpacity={0.2} strokeWidth={1} />
          <SvgText x={left - 6} y={Y(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {showAnova2(v)}
          </SvgText>
        </G>
      ))}
      {data.map((row, i) => (
        <G key={i}>
          <Polyline points={row.map((v, j) => `${X(j)},${Y(v)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={1.8} strokeDasharray={dashes[i % 4]} />
          {row.map((v, j) => (
            <Circle key={j} cx={X(j)} cy={Y(v)} r={3} fill={c.secondary} />
          ))}
          <SvgText x={right + 6} y={Y(row[cols - 1]!) + 4} fontSize={11} fontWeight="700" fill={c.text}>
            {`R${i + 1}`}
          </SvgText>
        </G>
      ))}
      <Polyline points={r.columnMeans.map((v, j) => `${X(j)},${Y(v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={4} />
      {r.columnMeans.map((_, j) => (
        <SvgText key={j} x={X(j)} y={top + h + 20} fontSize={11} textAnchor="middle" fill={c.text}>
          {`C${j + 1}`}
        </SvgText>
      ))}
    </Svg>
  );
}

/** The total sum of squares as one bar, cut into rows, columns and error. */
function Shares({ r, width }: { r: Anova2Result; width: number }) {
  const { c } = useTheme();
  const parts = [
    { ss: r.rows.ss, color: c.secondary },
    { ss: r.columns.ss, color: c.accent },
    { ss: r.sse, color: c.danger },
  ];
  return (
    <Svg width={width} height={34}>
      {parts.map((p, i) => {
        const x = (parts.slice(0, i).reduce((a, q) => a + q.ss, 0) / r.sst) * width;
        const w = (p.ss / r.sst) * width;
        return (
          <G key={i}>
            <Rect x={x + 1} y={3} width={Math.max(0, w - 2)} height={28} rx={3} fill={p.color} fillOpacity={0.25} stroke={p.color} strokeWidth={1.5} />
            {w > 34 ? (
              <SvgText x={x + w / 2} y={21} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
                {`${Math.round((p.ss / r.sst) * 100)}%`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function Anova2Lab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [alpha, setAlpha] = useState<AnovaAlpha>(0.05);
  const [width, setWidth] = useState(320);
  const parsed = parseAnova2(text, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Anova2Result>(() => solveAnova2(parseAnova2(e0.text, 0.05).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAnova2(parsed.values));
  const r = last;
  const s = showAnova2;
  const n = r.input.data.length * r.input.data[0]!.length;

  return (
    <Screen title="Two-way ANOVA" subtitle="Rows, columns and error: test two factors at once with one value in each cell." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={text === x.text} onPress={() => setText(x.text)} testID={`an2-example-${i}`} />
              ))}
            </Row>
            <Input label="Data: one row (block) on each line, one number for each column (treatment)" value={text} onChangeText={setText} multiline keyboardType="numbers-and-punctuation" style={{ fontFamily: 'monospace' }} testID="an2-data" />
            <T variant="smallStrong">Significance level</T>
            <Row wrap gap={space.xs}>
              {ANOVA_ALPHAS.map((a) => (
                <Chip key={a} label={`${a * 100}%`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`an2-alpha-${a * 100}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="an2-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="an2-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Two-way ANOVA table"
              header={['Source', 'SS', 'df', 'MS', 'F']}
              rows={[
                ...[r.rows, r.columns].map((x) => [x.name, s(x.ss), String(x.df), s(x.ms), s(x.f)]),
                ['Error', s(r.sse), String(r.dfe), s(r.mse), ''],
                ['Total', s(r.sst), String(n - 1), '', ''],
              ]}
              testID="an2-table"
            />
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="an2-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the variation comes from</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Share of the total sum of squares: rows ${Math.round((r.rows.ss / r.sst) * 100)} percent, columns ${Math.round((r.columns.ss / r.sst) * 100)} percent, error ${Math.round((r.sse / r.sst) * 100)} percent. Below, one line for each row across the columns. Column means: ${r.columnMeans.map(s).join(', ')}. Row means: ${r.rowMeans.map(s).join(', ')}.`}
            >
              <Shares r={r} width={width} />
              <Profiles r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="┅" label="Rows" />
              <LegendItem color={c.accent} mark="━" label="Columns; the thick line is the column means" />
              <LegendItem color={c.danger} mark="▭" label="Error" />
            </Row>
            <T variant="small">Lines at different heights show row differences. If every line were parallel to the thick one, the error would be 0.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'SST = SS rows + SS columns + SSE\ndf: r − 1, c − 1, (r − 1)(c − 1)\nF = MS of the factor / MS error'}
            </T>
            <T variant="small">{'Blocking takes known differences, such as between operators or plots of land, out of the error, so a real treatment effect is easier to see.'}</T>
            <T variant="caption" tone="faint">
              {'Numbers are shown to 4 figures but worked out without rounding. One value in each cell: an interaction between rows and columns cannot be tested and ends up in the error. The test assumes independent, normal errors with equal spread. A significant F does not say which means differ. Some books always divide the larger mean square by the smaller; this lab always divides by the error.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="anova2" />
      </Stack>
    </Screen>
  );
}
