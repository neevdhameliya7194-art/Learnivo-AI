import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { MC_CURVES, parseMc, showMc, solveMc, type McCurve, type McMethod, type McResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Button, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SIZES = ['100', '400', '1600'];
/** More points than this only slow a phone down; the estimate always uses all of them. */
const DRAWN = 800;

function Points({ r, width }: { r: McResult; width: number }) {
  const { c } = useTheme();
  const k = MC_CURVES.find((m) => m.id === r.input.curve)!;
  const h = 220;
  const x = (v: number) => 26 + ((v - k.a) / (k.b - k.a)) * (width - 36);
  const y = (v: number) => h - 22 - (v / k.top) * (h - 34);
  const curve = Array.from({ length: 81 }, (_, i) => k.a + ((k.b - k.a) * i) / 80);
  return (
    <Svg width={width} height={h}>
      <Rect x={x(k.a)} y={y(k.top)} width={x(k.b) - x(k.a)} height={y(0) - y(k.top)} fill="none" stroke={c.textMuted} strokeWidth={1} />
      <Polygon points={`${x(k.a)},${y(0)} ${curve.map((v) => `${x(v)},${y(k.f(v))}`).join(' ')} ${x(k.b)},${y(0)}`} fill={c.accent} fillOpacity={0.12} />
      {r.points.slice(0, DRAWN).map((p, i) => (
        <Circle key={i} cx={x(p.x)} cy={y(p.y)} r={r.input.n > 300 ? 1.8 : 3} fill={p.hit ? c.accent : c.warning} />
      ))}
      <Polyline points={curve.map((v) => `${x(v)},${y(k.f(v))}`).join(' ')} fill="none" stroke={c.text} strokeWidth={2} />
      <SvgText x={x(k.a)} y={h - 6} fontSize={12} textAnchor="middle" fill={c.text}>
        {showMc(k.a)}
      </SvgText>
      <SvgText x={x(k.b)} y={h - 6} fontSize={12} textAnchor="end" fill={c.text}>
        {showMc(k.b)}
      </SvgText>
      <SvgText x={20} y={y(k.top) + 10} fontSize={12} textAnchor="end" fill={c.text}>
        {showMc(k.top)}
      </SvgText>
    </Svg>
  );
}

/** Estimate after 10 … n points with its 95 % band; the horizontal axis is logarithmic. */
function Running({ r, method, width }: { r: McResult; method: McMethod; width: number }) {
  const { c } = useTheme();
  const k = MC_CURVES.find((m) => m.id === r.input.curve)!;
  const run = method === 'hit' ? r.runHit : r.runMean;
  const h = 170;
  const span = Math.max(...run.map((e) => Math.max(Math.abs(e.high - k.exact), Math.abs(e.low - k.exact)))) || 1;
  const log = (v: number) => Math.log(v / 10) / Math.log(r.input.n / 10 || 1);
  const x = (n: number) => 46 + (r.at.length > 1 ? log(n) : 0) * (width - 66);
  const y = (v: number) => 76 - ((v - k.exact) / span) * 64;
  const line = (f: (e: McResult['hit']) => number) => run.map((e, i) => `${x(r.at[i]!)},${y(f(e))}`);
  return (
    <Svg width={width} height={h}>
      <Polygon points={[...line((e) => e.high), ...line((e) => e.low).reverse()].join(' ')} fill={c.secondary} fillOpacity={0.2} />
      <Line x1={46} y1={y(k.exact)} x2={width - 20} y2={y(k.exact)} stroke={c.text} strokeWidth={1.5} strokeDasharray="6,4" />
      <Polyline points={line((e) => e.value).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2.5} />
      <SvgText x={41} y={y(k.exact) + 4} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
        {showMc(k.exact, 3)}
      </SvgText>
      {[r.at[0]!, r.at.at(-1)!].map((n, i) => (
        <G key={i}>
          <SvgText x={x(n)} y={h - 8} fontSize={12} textAnchor={i ? 'end' : 'start'} fill={c.text}>
            {`${n} points`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function MonteCarloLab() {
  const { c } = useTheme();
  const [curve, setCurve] = useState<McCurve>('circle');
  const [n, setN] = useState('400');
  const [seed, setSeed] = useState('1');
  const [method, setMethod] = useState<McMethod>('hit');
  const [width, setWidth] = useState(320);
  const parsed = parseMc({ curve, n, seed });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<McResult>(() => solveMc({ curve: 'circle', n: 400, seed: 1 }));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveMc(parsed.values));
  const k = MC_CURVES.find((m) => m.id === r.input.curve)!;
  const row = (name: string, e: McResult['hit']) => [name, showMc(e.value), showMc(e.se, 3), showMc(Math.abs(e.value - k.exact), 3), e.covers ? 'yes' : 'no'];

  return (
    <Screen title="Monte Carlo integration" subtitle="Throw random points at a curve and count. Chance gives the area." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MC_CURVES.map((m) => (
                <Chip key={m.id} label={m.name} selected={curve === m.id} onPress={() => setCurve(m.id)} testID={`mc-${m.id}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Input label="Points n" value={n} onChangeText={setN} testID="mc-n" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Seed" value={seed} onChangeText={setSeed} testID="mc-seed" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              {SIZES.map((v) => (
                <Chip key={v} label={v} selected={n === v} onPress={() => setN(v)} testID={`mc-n-${v}`} />
              ))}
            </Row>
            <Button title="Throw again" variant="secondary" onPress={() => setSeed(String(r.input.seed >= 999999998 ? 1 : r.input.seed + 1))} testID="mc-again" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Random points and the curve ${k.formula}. ${r.hits} of ${r.input.n} points are under it.`}>
              <Points r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="under the curve" />
              <LegendItem color={c.warning} mark="●" label="above it" />
            </Row>
            {r.input.n > DRAWN ? (
              <T variant="caption" tone="muted">
                {`Only the first ${DRAWN} points are drawn; all ${r.input.n} are counted.`}
              </T>
            ) : null}
            <MonoTable label="Both methods" header={['', 'area', 'std. error', 'real error', 'in 95 %']} rows={[row('hit or miss', r.hit), row('mean value', r.mean)]} testID="mc-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Better with more points, but slowly</T>
            <Row wrap gap={space.xs}>
              <Chip label="Hit or miss" selected={method === 'hit'} onPress={() => setMethod('hit')} testID="mc-hit" />
              <Chip label="Mean value" selected={method === 'mean'} onPress={() => setMethod('mean')} testID="mc-mean" />
            </Row>
            <View accessible accessibilityRole="image" accessibilityLabel={`The estimate after 10 to ${r.input.n} points. At the end ${showMc(r[method].value)}, between ${showMc(r[method].low)} and ${showMc(r[method].high)}.`}>
              <Running r={r} method={method} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="estimate" />
              <LegendItem color={c.secondary} mark="■" label="95 % band" />
              <LegendItem color={c.text} mark="- -" label="exact" />
            </Row>
            <T variant="small" testID="mc-band">
              {`After ${r.input.n} points: ${showMc(r[method].value)} ± ${showMc(1.96 * r[method].se, 3)}. For one more correct digit you need about 100 times as many points.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'hit or miss: box · hits/n\nmean value:  (b − a) · mean f\nstandard error = s/√n'}
            </T>
            <T variant="small">Four times as many points halve the error. That is slow: Simpson’s rule is far better for one variable.</T>
            <T variant="small">The √n does not depend on the number of variables. With many variables grids become impossible, and Monte Carlo still works.</T>
            <T variant="small">The mean value method uses the height of the curve itself instead of a yes or no, so it varies less.</T>
            <T variant="caption" tone="faint">
              “In 95 %” says whether the exact value lies within 1.96 standard errors. In about 1 of 20 throws it does not, and nothing is wrong. With few points the band is only rough.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mcint" />
      </Stack>
    </Screen>
  );
}
