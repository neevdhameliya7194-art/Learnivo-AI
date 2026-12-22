import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseWeibull, showWeibull, solveWeibull, weibullReliability, type WeibullResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook sample', times: '16, 34, 53, 75, 93, 120', mission: '50', age: '40' },
  { label: 'Early failures', times: '2, 9, 25, 60, 140, 310, 700', mission: '100', age: '100' },
  { label: 'Bearings wearing out', times: '410, 520, 590, 640, 700, 760, 850', mission: '500', age: '400' },
];
const PERCENTS = [5, 10, 20, 50, 63.2, 90, 95];

/** Weibull paper: ln t across, ln(−ln(1 − F)) up, labelled with the times and percentages themselves. */
function Paper({ r, width }: { r: WeibullResult; width: number }) {
  const { c } = useTheme();
  const xs = r.points.map((p) => p.x);
  const pad = 0.12 * (xs.at(-1)! - xs[0]!);
  const [x0, x1] = [xs[0]! - pad, Math.max(xs.at(-1)!, Math.log(r.scale)) + pad];
  const yOf = (pct: number) => Math.log(-Math.log(1 - pct / 100));
  const y0 = Math.min(yOf(8), r.points[0]!.y - 0.3);
  const y1 = Math.max(yOf(90), r.points.at(-1)!.y + 0.2);
  const [left, right, top, base] = [46, width - 14, 12, 214];
  const X = (x: number) => left + ((x - x0) / (x1 - x0)) * (right - left);
  const Y = (y: number) => base - ((y - y0) / (y1 - y0)) * (base - top);
  const at = (x: number) => r.shape * x + r.intercept;
  // The part of the line inside the frame.
  const from = Math.max(x0, (y0 - r.intercept) / r.shape);
  const to = Math.min(x1, (y1 - r.intercept) / r.shape);
  const lnEta = Math.log(r.scale);
  return (
    <Svg width={width} height={246}>
      {PERCENTS.filter((p) => yOf(p) >= y0 && yOf(p) <= y1).map((p) => (
        <G key={p}>
          <Line x1={left} y1={Y(yOf(p))} x2={right} y2={Y(yOf(p))} stroke={p === 63.2 ? c.warning : c.border} strokeWidth={p === 63.2 ? 1.6 : 1} strokeDasharray={p === 63.2 ? '5 3' : undefined} />
          <SvgText x={left - 5} y={Y(yOf(p)) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {`${p}%`}
          </SvgText>
        </G>
      ))}
      <Line x1={X(lnEta)} y1={Y(0)} x2={X(lnEta)} y2={base} stroke={c.warning} strokeWidth={1.6} strokeDasharray="5 3" />
      <Line x1={left} y1={base} x2={right} y2={base} stroke={c.text} strokeWidth={1.2} />
      <Line x1={X(from)} y1={Y(at(from))} x2={X(to)} y2={Y(at(to))} stroke={c.accent} strokeWidth={2.6} />
      {r.points.map((p, i) => (
        <Circle key={i} cx={X(p.x)} cy={Y(p.y)} r={5} fill={c.secondary} />
      ))}
      <SvgText x={X(xs[0]!)} y={base + 15} fontSize={11} textAnchor="middle" fill={c.text}>
        {showWeibull(r.points[0]!.t)}
      </SvgText>
      <SvgText x={X(lnEta)} y={base + 15} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`η = ${showWeibull(r.scale)}`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={base + 30} fontSize={11} textAnchor="middle" fill={c.text}>
        time to failure, log scale
      </SvgText>
    </Svg>
  );
}

/** The chance that a part is still working, against time. */
function Survival({ r, width }: { r: WeibullResult; width: number }) {
  const { c } = useTheme();
  const { mission } = r.input;
  const end = Math.max(1.15 * mission, 1.1 * r.input.times.at(-1)!);
  const [left, right, top, base] = [40, width - 14, 12, 150];
  const X = (t: number) => left + (t / end) * (right - left);
  const Y = (v: number) => base - v * (base - top);
  const curve = Array.from({ length: 121 }, (_, k) => (k / 120) ** 2 * end);
  return (
    <Svg width={width} height={184}>
      {[0, 0.5, 1].map((v) => (
        <G key={v}>
          <Line x1={left} y1={Y(v)} x2={right} y2={Y(v)} stroke={v ? c.border : c.text} strokeWidth={1} />
          <SvgText x={left - 5} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {`${v * 100}%`}
          </SvgText>
        </G>
      ))}
      <Polyline points={curve.map((t) => `${X(t).toFixed(1)},${Y(weibullReliability(r.shape, r.scale, t)).toFixed(1)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.6} />
      <Line x1={X(mission)} y1={base} x2={X(mission)} y2={Y(r.reliability)} stroke={c.danger} strokeWidth={2} strokeDasharray="4 3" />
      <Line x1={left} y1={Y(r.reliability)} x2={X(mission)} y2={Y(r.reliability)} stroke={c.danger} strokeWidth={2} strokeDasharray="4 3" />
      <Circle cx={X(mission)} cy={Y(r.reliability)} r={5} fill={c.danger} />
      <SvgText x={X(mission)} y={base + 15} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        {showWeibull(mission)}
      </SvgText>
      <SvgText x={right} y={base + 30} fontSize={11} textAnchor="end" fill={c.text}>
        time →
      </SvgText>
    </Svg>
  );
}

export default function WeibullLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState({ times: e0.times, mission: e0.mission, age: e0.age });
  const [width, setWidth] = useState(320);
  const parsed = parseWeibull(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WeibullResult>(() => solveWeibull(parseWeibull(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWeibull(parsed.values));
  const r = last;
  const s = showWeibull;

  return (
    <Screen title="Weibull life analysis" subtitle="From a few times to failure to the chance that the next part lasts." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={f.times === x.times && f.mission === x.mission && f.age === x.age} onPress={() => setF({ times: x.times, mission: x.mission, age: x.age })} testID={`wb-example-${i}`} />
              ))}
            </Row>
            <Input label="Times to failure of all the parts tested" value={f.times} onChangeText={(times) => setF({ ...f, times })} autoCorrect={false} testID="wb-times" />
            <Input label="Mission time" value={f.mission} onChangeText={(mission) => setF({ ...f, mission })} keyboardType="decimal-pad" testID="wb-mission" />
            <Input label="Age already survived (0 for a new part)" value={f.age} onChangeText={(age) => setF({ ...f, age })} keyboardType="decimal-pad" testID="wb-age" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Use one unit throughout: hours, cycles or kilometres.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong">Weibull paper: share failed against time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Weibull plot of ${r.points.length} failures with a fitted line of slope ${s(r.shape)} that reaches 63.2% failed at ${s(r.scale)}.`}
            >
              <Paper r={r} width={width} />
            </View>
            <T variant="smallStrong">Chance of still working</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Reliability curve. At ${s(r.input.mission)} it is ${s(r.reliability * 100)}%.`}>
              <Survival r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="●" label="Failure at its median rank" />
              <LegendItem color={c.accent} mark="∕" label="Fitted Weibull" />
              <LegendItem color={c.warning} mark="┄" label="63.2% failed, at η" />
              <LegendItem color={c.danger} mark="●" label="Mission time" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Median ranks and plotting positions"
              header={['i', 't', 'F = (i−0.3)/(n+0.4)', 'x = ln t', 'y']}
              rows={r.points.map((p, i) => [String(i + 1), s(p.t), p.rank.toFixed(4), p.x.toFixed(3).replace('-', '−'), p.y.toFixed(3).replace('-', '−')])}
              testID="wb-table"
            />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="wb-line">
                {line}
              </T>
            ))}
            <T variant="small" testID="wb-fit">
              {`The points lie on the line with r² = ${s(r.r2)}. Close to 1 means the Weibull shape suits the data.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'R(t) = e^−(t/η)^β\ny = ln(−ln(1 − F)) = β·ln t − β·ln η'}
            </T>
            <T variant="small">β tells the kind of failure. Below 1 the failure rate falls: weak parts go first, so running parts in before sale helps. At 1 it is the exponential distribution, and age does not matter. Above 1 parts wear out, and replacing old ones pays.</T>
            <T variant="small">These three make the bathtub curve of a product’s life. η is the time by which 63.2% have failed, whatever β is.</T>
            <T variant="caption" tone="faint">
              Every part must have failed: parts still running (censored data) need adjusted ranks. The line is fitted by least squares of y on x; fitting x on y, or maximum likelihood, gives slightly different values. β counts as constant from 0.95 to 1.05 here. With few parts, β is quite uncertain.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="weibull" />
      </Stack>
    </Screen>
  );
}
