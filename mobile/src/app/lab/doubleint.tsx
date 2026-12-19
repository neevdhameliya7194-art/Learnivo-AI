import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { fmtDoubleInt, parseDoubleInt, solveDoubleInt, type DoubleIntOrder, type DoubleIntResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; f: string; order: DoubleIntOrder; lo: string; hi: string; inLo: string; inHi: string }[] = [
  { label: 'x·y over a triangle', f: 'x*y', order: 'dydx', lo: '0', hi: '1', inLo: '0', inHi: 'x' },
  { label: 'Same triangle, order changed', f: 'x*y', order: 'dxdy', lo: '0', hi: '1', inLo: 'y', inHi: '1' },
  { label: 'Area between y = x² and y = √x', f: '1', order: 'dydx', lo: '0', hi: '1', inLo: 'x^2', inHi: 'sqrt(x)' },
  { label: 'x² + y² over a quarter circle', f: 'x^2 + y^2', order: 'dydx', lo: '0', hi: '1', inLo: '0', inHi: 'sqrt(1 - x^2)' },
  { label: 'e^(x+y), x from 0 to y', f: 'exp(x + y)', order: 'dxdy', lo: '0', hi: '1', inLo: '0', inHi: 'y' },
];

/** The region, the current strip and the centroid, with y upwards. */
function RegionView({ r, strip, width }: { r: DoubleIntResult; strip: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 440);
  const h = Math.round(w * 0.8);
  const pad = 30;
  const pts = [...r.lower, ...r.upper];
  let x0 = Math.min(...pts.map((p) => p[0]));
  let x1 = Math.max(...pts.map((p) => p[0]));
  let y0 = Math.min(...pts.map((p) => p[1]));
  let y1 = Math.max(...pts.map((p) => p[1]));
  if (x1 - x0 < 1e-9) x1 = x0 + 1;
  if (y1 - y0 < 1e-9) y1 = y0 + 1;
  // Same scale on both axes where it fits, so circles look round.
  const sc = Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (y1 - y0));
  const ox = (w - sc * (x1 - x0)) / 2;
  const oy = (h - sc * (y1 - y0)) / 2;
  const px = (x: number) => ox + (x - x0) * sc;
  const py = (y: number) => h - oy - (y - y0) * sc;
  const poly = [...r.lower, ...[...r.upper].reverse()].map(([x, y]) => `${px(x)},${py(y)}`).join(' ');
  const s = r.strips[strip]!;
  const vertical = r.input.order === 'dydx';
  const half = (r.input.hi - r.input.lo) / r.strips.length / 2;
  const sr = vertical
    ? { x: px(s.t - half), y: py(s.to), width: Math.max(2, 2 * half * sc), height: Math.max(1, (s.to - s.from) * sc) }
    : { x: px(s.from), y: py(s.t + half), width: Math.max(1, (s.to - s.from) * sc), height: Math.max(2, 2 * half * sc) };
  return (
    <Svg width={w} height={h}>
      {x0 <= 0 && x1 >= 0 ? <Line x1={px(0)} y1={8} x2={px(0)} y2={h - 8} stroke={c.border} strokeWidth={1} /> : null}
      {y0 <= 0 && y1 >= 0 ? <Line x1={8} y1={py(0)} x2={w - 8} y2={py(0)} stroke={c.border} strokeWidth={1} /> : null}
      <Polygon points={poly} fill={c.secondary} fillOpacity={0.22} stroke={c.secondary} strokeWidth={2} />
      <Rect {...sr} fill={c.accent} fillOpacity={0.45} stroke={c.accent} strokeWidth={1.5} />
      {Number.isFinite(r.cx) ? (
        <G>
          <Circle cx={px(r.cx)} cy={py(r.cy)} r={5} fill={c.danger} />
          <SvgText x={px(r.cx) + 8} y={py(r.cy) - 6} fontSize={11} fontWeight="bold" fill={c.text}>
            G
          </SvgText>
        </G>
      ) : null}
      <SvgText x={px(x0)} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
        {fmtDoubleInt(x0)}
      </SvgText>
      <SvgText x={px(x1)} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
        {fmtDoubleInt(x1)}
      </SvgText>
      <SvgText x={4} y={py(y0) + 4} fontSize={10} fill={c.text}>
        {fmtDoubleInt(y0)}
      </SvgText>
      <SvgText x={4} y={py(y1) + 4} fontSize={10} fill={c.text}>
        {fmtDoubleInt(y1)}
      </SvgText>
      <SvgText x={w - 10} y={h - 4} fontSize={11} fontWeight="bold" textAnchor="end" fill={c.text}>
        x →
      </SvgText>
      <SvgText x={pad + 6} y={14} fontSize={11} fontWeight="bold" fill={c.text}>
        ↑ y
      </SvgText>
    </Svg>
  );
}

export default function DoubleIntLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0.f);
  const [order, setOrder] = useState<DoubleIntOrder>(e0.order);
  const [lo, setLo] = useState(e0.lo);
  const [hi, setHi] = useState(e0.hi);
  const [inLo, setInLo] = useState(e0.inLo);
  const [inHi, setInHi] = useState(e0.inHi);
  const [width, setWidth] = useState(320);
  const parsed = parseDoubleInt(f, order, lo, hi, inLo, inHi);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DoubleIntResult>(() => solveDoubleInt(parseDoubleInt(e0.f, e0.order, e0.lo, e0.hi, e0.inLo, e0.inHi).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDoubleInt(parsed.values));
  const r = last;
  const st = useStepper(r.strips.length, JSON.stringify(r.input));
  const s = r.strips[st.index]!;
  const out = order === 'dydx' ? 'x' : 'y';
  const inn = order === 'dydx' ? 'y' : 'x';
  const rOut = r.input.order === 'dydx' ? 'x' : 'y';
  const rIn = r.input.order === 'dydx' ? 'y' : 'x';
  const note = `Strip ${st.index + 1} at ${rOut} = ${fmtDoubleInt(s.t)}: ${rIn} runs from ${fmtDoubleInt(s.from)} to ${fmtDoubleInt(s.to)}, and ∫ f d${rIn} along it = ${fmtDoubleInt(s.inner)}.`;

  return (
    <Screen title="Double integrals" subtitle="Integrate f(x, y) over a region between two curves: one strip at a time, in either order, with the area and centroid of the region." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={f === x.f && order === x.order && lo === x.lo && hi === x.hi && inLo === x.inLo && inHi === x.inHi}
                  onPress={() => {
                    setF(x.f);
                    setOrder(x.order);
                    setLo(x.lo);
                    setHi(x.hi);
                    setInLo(x.inLo);
                    setInHi(x.inHi);
                  }}
                  testID={`di-example-${i}`}
                />
              ))}
            </Row>
            <Input label="f(x, y)" value={f} onChangeText={setF} autoCapitalize="none" autoCorrect={false} testID="di-f" />
            <Row wrap gap={space.xs}>
              <Chip label="dy dx (vertical strips)" selected={order === 'dydx'} onPress={() => setOrder('dydx')} testID="di-order-dydx" />
              <Chip label="dx dy (horizontal strips)" selected={order === 'dxdy'} onPress={() => setOrder('dxdy')} testID="di-order-dxdy" />
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label={`${out} from (number)`} value={lo} onChangeText={setLo} autoCapitalize="none" testID="di-lo" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label={`${out} to (number)`} value={hi} onChangeText={setHi} autoCapitalize="none" testID="di-hi" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label={`${inn} from (in ${out})`} value={inLo} onChangeText={setInLo} autoCapitalize="none" autoCorrect={false} testID="di-inlo" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label={`${inn} to (in ${out})`} value={inHi} onChangeText={setInHi} autoCapitalize="none" autoCorrect={false} testID="di-inhi" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="di-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="di-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The region, strip by strip</T>
            <T variant="small" testID="di-setup">
              {`∫ from ${rOut} = ${fmtDoubleInt(r.input.lo)} to ${fmtDoubleInt(r.input.hi)} [ ∫ from ${rIn} = ${r.input.inLo} to ${r.input.inHi} of ${r.input.f} d${rIn} ] d${rOut}`}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Region between ${rIn} = ${r.input.inLo} and ${rIn} = ${r.input.inHi} for ${rOut} from ${fmtDoubleInt(r.input.lo)} to ${fmtDoubleInt(r.input.hi)}, with strip ${st.index + 1} highlighted.`} style={{ alignItems: 'center' }}>
              <RegionView r={r} strip={st.index} width={width} />
            </View>
            <StepControls s={st} note={note} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▢" label="region" />
              <LegendItem color={c.accent} mark="▮" label="current strip" />
              <LegendItem color={c.danger} mark="G" label="centroid" />
            </Row>
            <MonoTable
              label="Inner integral along each strip"
              header={[rOut, `${rIn} from`, `${rIn} to`, `∫ f d${rIn}`]}
              rows={r.strips.map((x) => [fmtDoubleInt(x.t), fmtDoubleInt(x.from), fmtDoubleInt(x.to), fmtDoubleInt(x.inner)])}
              testID="di-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Inner limits may depend on the outer variable; outer limits are always numbers. Integrate the inner variable first, treating the outer one as a constant.'}</T>
            <T variant="small">{'To change the order, sketch the region and read it the other way: ∫₀¹∫₀ˣ f dy dx is the same region as ∫₀¹∫ᵧ¹ f dx dy. A region may need splitting into pieces when one curve does not bound it all the way.'}</T>
            <T variant="small">{'With f = 1 the double integral is the area. x̄ = ∬ x dA / A and ȳ = ∬ y dA / A give the centroid; ∬ f dA / A is the average value of f.'}</T>
            <T variant="caption" tone="faint">{'Computed numerically (5-point Gauss–Legendre on 32 panels in each direction, points crowded towards the ends), not symbolically; results are shown to 4 significant figures. The lower curve must stay at or below the upper one; limits are kept within ±100 for the outer variable and ±1000 for the curves.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="doubleint" />
      </Stack>
    </Screen>
  );
}
