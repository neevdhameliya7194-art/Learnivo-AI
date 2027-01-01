import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseSkyline, SKY_EXAMPLES, solveSkyline, type SkyResult, type SkyWish } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { rows: string; wantX: SkyWish; wantY: SkyWish };

/** All rows as points. The window at this step is joined by a staircase; the area it beats is tinted. */
function Plot({ r, index, width }: { r: SkyResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const [L, top, H, R] = [46, 16, 210, 16];
  const { rows, wantX, wantY } = r.input;
  const span = (vals: number[]) => {
    const [lo, hi] = [Math.min(...vals), Math.max(...vals)];
    const pad = (hi - lo || 1) * 0.12;
    return [lo - pad, hi + pad] as const;
  };
  const [xs, ys] = [span(rows.map((p) => p.x)), span(rows.map((p) => p.y))];
  const X = (v: number) => L + ((v - xs[0]) / (xs[1] - xs[0])) * (w - L - R);
  const Y = (v: number) => top + H - ((v - ys[0]) / (ys[1] - ys[0])) * H;
  const step = r.steps[index]!;
  const win = rows.filter((p) => step.window.includes(p.name));
  const [ex, ey] = [wantX === 'low' ? w - R : L, wantY === 'low' ? top : top + H];
  // Corner points from the best x onwards; equal rows fall on one another.
  const order = [...win].sort((p, q) => (wantX === 'low' ? p.x - q.x : q.x - p.x) || (wantY === 'low' ? q.y - p.y : p.y - q.y));
  const stairs = order.flatMap((p, i) => [`${X(p.x).toFixed(1)},${(i ? Y(order[i - 1]!.y) : ey).toFixed(1)}`, `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`]);
  stairs.push(`${ex},${Y(order.at(-1)!.y).toFixed(1)}`);
  return (
    <Svg width={w} height={top + H + 36}>
      <G>
        <Rect x={L} y={top} width={w - L - R} height={H} fill="none" stroke={c.border} strokeWidth={1} />
        <Polyline points={[...stairs, `${ex},${ey}`].join(' ')} fill={c.accent} fillOpacity={0.12} stroke="none" />
        <Polyline points={stairs.join(' ')} fill="none" stroke={c.accent} strokeWidth={2} />
        <Line x1={L} x2={w - R} y1={top + H} y2={top + H} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={L} x2={L} y1={top} y2={top + H} stroke={c.textMuted} strokeWidth={1.2} />
        {rows.map((p, i) => {
          const inside = step.window.includes(p.name);
          const seen = i <= index;
          // Window labels sit on the better side, the others on the worse side, clear of each other.
          const right = inside === (wantX === 'high');
          const above = inside === (wantY === 'high');
          return (
            <G key={p.name}>
              <Circle cx={X(p.x)} cy={Y(p.y)} r={i === index ? 7 : 5} fill={inside ? c.accent : seen ? c.danger : c.card} stroke={inside ? c.accent : seen ? c.danger : c.textMuted} strokeWidth={1.8} />
              <SvgText x={X(p.x) + (right ? 9 : -9)} y={Y(p.y) + (above ? -7 : 16)} textAnchor={right ? 'start' : 'end'} fontSize={12} fontWeight={i === index ? '700' : '400'} fill={c.text}>
                {p.name}
              </SvgText>
            </G>
          );
        })}
        <SvgText x={(L + w - R) / 2} y={top + H + 28} fontSize={12} textAnchor="middle" fill={c.text}>
          {`first number (${wantX} is better)`}
        </SvgText>
        <SvgText x={L} y={11} fontSize={12} fill={c.text}>
          {`second number (${wantY} is better)`}
        </SvgText>
        {[rows.reduce((m, p) => (p.x < m.x ? p : m)), rows.reduce((m, p) => (p.x > m.x ? p : m))].map((p, i) => (
          <SvgText key={i} x={X(p.x)} y={top + H + 14} fontSize={11} textAnchor="middle" fill={c.textMuted}>
            {String(p.x)}
          </SvgText>
        ))}
        {[rows.reduce((m, p) => (p.y < m.y ? p : m)), rows.reduce((m, p) => (p.y > m.y ? p : m))].map((p, i) => (
          <SvgText key={i} x={L - 5} y={Y(p.y) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
            {String(p.y)}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ rows: e.rows, wantX: e.wantX, wantY: e.wantY });
const START = pickFields(SKY_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseSkyline(f.rows, f.wantX, f.wantY);
  return v.values ? { r: solveSkyline(v.values) } : { error: v.error };
};
const WISHES: SkyWish[] = ['low', 'high'];

export default function SkylineLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SkyResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const op = (w: SkyWish) => (w === 'low' ? '<' : '>');
  const { wantX, wantY } = r.input;

  return (
    <Screen title="Skyline query" subtitle="Find every row that no other row beats: the cheap, the near, and the good compromises between." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SKY_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`sk-example-${i}`} />
              ))}
            </Row>
            <Input label="Rows, one on each line: a name and two numbers" value={f.rows} onChangeText={(t) => setF({ ...f, rows: t })} multiline autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 184 }} testID="sk-rows" />
            <Row wrap gap={space.xs}>
              {WISHES.map((k) => (
                <Chip key={k} label={`First: ${k} is better`} selected={f.wantX === k} onPress={() => setF({ ...f, wantX: k })} testID={`sk-x-${k}`} />
              ))}
              {WISHES.map((k) => (
                <Chip key={k} label={`Second: ${k} is better`} selected={f.wantY === k} onPress={() => setF({ ...f, wantY: k })} testID={`sk-y-${k}`} />
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="sk-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Rows as points. After row ${step.row.name} the window holds ${step.window.join(', ')}.`}
              style={{ alignItems: 'center' }}
            >
              <Plot r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="in the window; the tinted area is beaten" />
              <LegendItem color={c.danger} mark="●" label="beaten" />
              <LegendItem color={c.textMuted} mark="○" label="not read yet" />
            </Row>
            <T variant="small" testID="sk-window">{`Window: ${step.window.join(', ')}.`}</T>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every row</T>
            <MonoTable label="Each row and the rows that beat it" header={['Row', '1st', '2nd', 'Beaten by']} rows={r.input.rows.map((p) => [p.name, String(p.x), String(p.y), r.dominators[p.name]?.join(' ') ?? 'none: skyline'])} testID="sk-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">In plain SQL</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="sk-sql">
              {`SELECT * FROM t q\nWHERE NOT EXISTS (\n  SELECT * FROM t p\n  WHERE p.a ${op(wantX)}= q.a AND p.b ${op(wantY)}= q.b\n  AND (p.a ${op(wantX)} q.a OR p.b ${op(wantY)} q.b));`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A row dominates another if it is at least as good in every column and better in at least one. The skyline is every row that nothing dominates, also called the Pareto-optimal set.'}</T>
            <T variant="small">{'Whatever positive weights you give the columns, the row with the best weighted sum is in the skyline. So the skyline is useful before you know how much each column matters.'}</T>
            <T variant="small">{'Reading strong rows first keeps the window small and saves comparisons. That is why some methods sort the table before the scan.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: two columns, up to 12 rows, and a window that fits in memory. Two equal rows do not beat each other, so both stay. With many columns almost every row ends up in the skyline.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="skyline" />
      </Stack>
    </Screen>
  );
}
