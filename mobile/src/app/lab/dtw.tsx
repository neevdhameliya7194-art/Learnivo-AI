import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { DTW_EXAMPLES, fmtDtw, parseDtw, solveDtw, type DtwResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { a: string; b: string; window: string };

/** Both series, one above the other, with a line for each matched pair. */
function Matches({ r, width }: { r: DtwResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const { a, b } = r.input;
  const all = [...a, ...b];
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  const X = (i: number) => 14 + (i * (w - 28)) / (Math.max(a.length, b.length) - 1);
  const Y = (v: number, top: number) => top + 70 - ((v - lo) / (hi - lo || 1)) * 70;
  const [ya, yb] = [(v: number) => Y(v, 22), (v: number) => Y(v, 138)];
  return (
    <Svg width={w} height={232}>
      <G>
        {r.path.map((p) => (
          <Line key={`${p.i} ${p.j}`} x1={X(p.i)} y1={ya(a[p.i]!)} x2={X(p.j)} y2={yb(b[p.j]!)} stroke={p.cost ? c.danger : c.textMuted} strokeWidth={p.cost ? 2 : 1.3} strokeDasharray={p.cost ? undefined : '4 3'} />
        ))}
        <Polyline points={a.map((v, i) => `${X(i)},${ya(v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.6} />
        <Polyline points={b.map((v, i) => `${X(i)},${yb(v)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2.6} />
        {a.map((v, i) => (
          <G key={i}>
            <Circle cx={X(i)} cy={ya(v)} r={4} fill={c.accent} />
            <SvgText x={X(i)} y={ya(v) - 8} fontSize={11} textAnchor="middle" fill={c.text}>
              {fmtDtw(v)}
            </SvgText>
          </G>
        ))}
        {b.map((v, i) => (
          <G key={i}>
            <Circle cx={X(i)} cy={yb(v)} r={4} fill={c.secondary} />
            <SvgText x={X(i)} y={yb(v) + 17} fontSize={11} textAnchor="middle" fill={c.text}>
              {fmtDtw(v)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ a: e.a, b: e.b, window: e.window });
const START = pickFields(DTW_EXAMPLES[0]!);
const INPUTS: { key: keyof Fields; label: string; wide?: boolean }[] = [
  { key: 'a', label: 'First series', wide: true },
  { key: 'b', label: 'Second series', wide: true },
  { key: 'window', label: 'Window (empty = no limit)' },
];

export default function DtwLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseDtw(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DtwResult>(() => solveDtw(parseDtw(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDtw(parsed.values));
  const r = last;
  const { a, b, window: limit } = r.input;
  const f = fmtDtw;
  const onPath = new Set(r.path.map((x) => `${x.i} ${x.j}`));

  return (
    <Screen title="Dynamic time warping" subtitle="Compare two series that follow the same shape at different speeds." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {DTW_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`dw-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: x.wide ? 280 : 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} autoCapitalize="none" autoCorrect={false} testID={`dw-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="dw-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Which points are matched</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The two series with ${r.path.length} matched pairs. The differences add up to ${f(r.distance)}.`} style={{ alignItems: 'center' }}>
              <Matches r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="first" />
              <LegendItem color={c.secondary} mark="●" label="second" />
              <LegendItem color={c.textMuted} mark="¦" label="equal values" />
              <LegendItem color={c.danger} mark="|" label="values differ" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The table</T>
            <MonoTable label="Cheapest total for every pair of points" header={['', ...b.map(f)]} divider={1} rows={r.table.map((row, i) => [f(a[i]!), ...row.map((v, j) => (v === null ? '·' : onPath.has(`${i} ${j}`) ? `[${f(v)}]` : f(v)))])} testID="dw-table" />
            <T variant="small" testID="dw-path">{`Cells in brackets are the cheapest path. Its differences are ${r.path.map((x) => f(x.cost)).join(' + ')} = ${f(r.distance)}.`}</T>
            {limit !== null ? <T variant="small">{`Dots are outside the window: positions may differ by at most ${limit}.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'D(i, j) = |aᵢ − bⱼ| + min( D(i−1, j−1), D(i−1, j), D(i, j−1) )'}
            </T>
            <T variant="small">{'One point may match several points of the other series, but the matches never cross and the ends always match.'}</T>
            <T variant="small">{'Without a window, warping can never cost more than comparing point by point, because that is one of the allowed paths.'}</T>
            <T variant="small">{'A window keeps the matches close in time and saves work. It is used to compare spoken words, gestures, heartbeats and signatures.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: the difference in size counts, so scale the two series first if their units differ. DTW is not a true distance: it can break the triangle inequality. When two paths cost the same, the diagonal step is shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dtw" />
      </Stack>
    </Screen>
  );
}
