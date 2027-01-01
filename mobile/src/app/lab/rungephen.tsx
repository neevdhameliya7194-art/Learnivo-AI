import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { RUNGEPHEN_EXAMPLES, RUNGEPHEN_CURVES, fmtRungePhen, parseRungePhen, solveRungePhen, type RungePhenNodes, type RungePhenFields, type RungePhenResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const H = 230;

/** The curve, the polynomial and its points. What leaves the frame is not drawn. */
function Plot({ r, kind }: { r: RungePhenResult; kind: RungePhenNodes }) {
  const { c } = useTheme();
  const { f } = RUNGEPHEN_CURVES.find((q) => q.id === r.input.curve)!;
  const fit = r[kind];
  const xs = Array.from({ length: 201 }, (_, i) => -1 + i / 100);
  const ys = xs.map(f);
  const span = Math.max(...ys) - Math.min(...ys);
  const lo = Math.min(...ys) - 0.45 * span;
  const hi = Math.max(...ys) + 0.45 * span;
  const X = (x: number) => 34 + ((x + 1) / 2) * (W - 44);
  const Y = (y: number) => 8 + ((hi - y) / (hi - lo)) * (H - 34);
  const inside = (y: number | undefined) => y !== undefined && y >= lo && y <= hi;
  // Start a new stroke whenever the point before was outside the frame.
  const d = fit.plot.map((q, i) => (inside(q.y) ? `${inside(fit.plot[i - 1]?.y) ? 'L' : 'M'} ${X(q.x).toFixed(1)} ${Y(q.y).toFixed(1)}` : '')).join(' ');
  return (
    <Svg width={W} height={H}>
      <G>
        <Rect x={34} y={8} width={W - 44} height={H - 34} fill={c.textMuted} fillOpacity={0.06} stroke={c.textMuted} strokeWidth={1} />
        {lo < 0 && hi > 0 ? <Line x1={34} y1={Y(0)} x2={W - 10} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} /> : null}
        {[0, 1].filter((v) => v > lo && v < hi).map((v) => (
          <SvgText key={v} x={28} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {v}
          </SvgText>
        ))}
        {[-1, 0, 1].map((v) => (
          <SvgText key={v} x={X(v)} y={H - 10} fontSize={11} textAnchor="middle" fill={c.text}>
            {fmtRungePhen(v)}
          </SvgText>
        ))}
        <Path d={xs.map((x, i) => `${i ? 'L' : 'M'} ${X(x).toFixed(1)} ${Y(ys[i]!).toFixed(1)}`).join(' ')} stroke={c.textMuted} strokeWidth={5} strokeOpacity={0.45} fill="none" />
        <Path d={d} stroke={c.accent} strokeWidth={2.5} fill="none" />
        {fit.nodes.map((q) => (
          <Circle key={q.x} cx={X(q.x)} cy={Y(q.y)} r={4.5} fill={c.warning} stroke={c.card} strokeWidth={1} />
        ))}
      </G>
    </Svg>
  );
}

const START = RUNGEPHEN_EXAMPLES[0]!.fields;

export default function RungePhenLab() {
  const { c } = useTheme();
  const [t, setT] = useState<RungePhenFields>(START);
  const parsed = parseRungePhen(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RungePhenResult>(() => solveRungePhen(parseRungePhen(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRungePhen(parsed.values));
  const r = last;
  const [kind, setKind] = useState<RungePhenNodes>('equal');
  const fit = r[kind];

  return (
    <Screen title="Runge’s phenomenon" subtitle="More points, a worse curve. The cure is to choose where the points go." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RUNGEPHEN_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`rgp-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {RUNGEPHEN_CURVES.map((q) => (
                <Chip key={q.id} label={q.label} selected={t.curve === q.id} onPress={() => setT({ ...t, curve: q.id })} testID={`rgp-curve-${q.id}`} />
              ))}
            </Row>
            <Input label="Number of points (3 to 21)" value={t.n} onChangeText={(n) => setT({ ...t, n })} keyboardType="number-pad" testID="rgp-n" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rgp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rgp-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The polynomial through the points</T>
            <Row wrap gap={space.xs}>
              <Chip label="Equal spacing" selected={kind === 'equal'} onPress={() => setKind('equal')} testID="rgp-kind-equal" />
              <Chip label="Chebyshev points" selected={kind === 'cheb'} onPress={() => setKind('cheb')} testID="rgp-kind-cheb" />
            </Row>
            <View accessible accessibilityRole="image" accessibilityLabel={`Polynomial of degree ${r.input.n - 1} through ${r.input.n} points. Largest error ${fmtRungePhen(fit.error)} near x = ${fmtRungePhen(fit.at)}.`} style={{ alignItems: 'center' }}>
              <Plot r={r} kind={kind} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="━" label="the curve" />
              <LegendItem color={c.accent} mark="━" label="polynomial" />
              <LegendItem color={c.warning} mark="●" label="points" />
            </Row>
            <T variant="small" testID="rgp-where">{`Degree ${r.input.n - 1}. Largest error ${fmtRungePhen(fit.error)}, near x = ${fmtRungePhen(fit.at)}. A mistake in the values can grow up to ${fmtRungePhen(fit.lebesgue)} times.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Do more points help?</T>
            <MonoTable label="Largest error for growing numbers of points" header={['points', 'equal spacing', 'Chebyshev']} rows={r.table.map((q) => [String(q.n), fmtRungePhen(q.equal), fmtRungePhen(q.cheb)])} testID="rgp-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"equal:     x = −1 + 2j/(n − 1)\nChebyshev: x = cos((2j + 1)π/(2n))\nerror ≤ M/(n!·2ⁿ⁻¹) with Chebyshev points"}
            </T>
            <T variant="small">{"The polynomial passes through every point and can still be useless between them. The trouble starts near the ends."}</T>
            <T variant="small">{"Chebyshev points are close together near the ends and wide apart in the middle. That keeps the swings from growing near the ends."}</T>
            <T variant="small">{"For a very smooth curve such as eˣ both kinds work. For a corner, no choice of points makes one polynomial converge fast."}</T>
            <T variant="caption" tone="faint">
              {"If the points are already fixed, as in a table of measurements, use a cubic spline or a least-squares fit of low degree instead. The largest error is searched on 4001 places. M is the largest size of the n-th derivative on [−1, 1]."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rungephen" />
      </Stack>
    </Screen>
  );
}
