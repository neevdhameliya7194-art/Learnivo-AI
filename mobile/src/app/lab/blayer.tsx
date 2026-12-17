import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseBlayer, showBlayer, solveBlayer, type BlayerFields, type BlayerResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; f: BlayerFields }[] = [
  { label: 'Air, 3 m/s, 1 m plate', f: { u: '3', length: '1', width: '1', nu: '15', rho: '1.2' } },
  { label: 'Water, 1 m/s, 2 m plate', f: { u: '1', length: '2', width: '0.5', nu: '1', rho: '1000' } },
  { label: 'Air, 30 m/s, 3 m plate', f: { u: '30', length: '3', width: '1', nu: '15', rho: '1.2' } },
  { label: 'Oil, 2 m/s', f: { u: '2', length: '1', width: '1', nu: '50', rho: '900' } },
];

const RE_CRIT = 5e5;

/** Boundary-layer thickness δ(x) above the plate, laminar then (after x_cr) turbulent. */
function ThicknessGraph({ r, width }: { r: BlayerResult; width: number }) {
  const { c } = useTheme();
  const { u, length, nu } = r.input;
  const height = 200;
  const left = 46;
  const right = width - 12;
  const top = 14;
  const bottom = height - 40;
  const N = 60;
  const delta = (x: number) => {
    const re = (u * x) / (nu * 1e-6);
    if (re <= 0) return 0;
    return re <= RE_CRIT ? (5 * x * 1000) / Math.sqrt(re) : (0.37 * x * 1000) / re ** 0.2;
  };
  const pts = Array.from({ length: N + 1 }, (_, k) => (length * k) / N);
  if (r.xCrit !== null) pts.push(r.xCrit, r.xCrit + length * 1e-6);
  pts.sort((a, b) => a - b);
  const maxD = Math.max(...pts.map(delta)) * 1.1 || 1;
  const X = (x: number) => left + (x / length) * (right - left);
  const Y = (d: number) => bottom - (d / maxD) * (bottom - top);
  const lam = pts.filter((x) => r.xCrit === null || x <= r.xCrit);
  const tur = r.xCrit === null ? [] : pts.filter((x) => x > r.xCrit!);
  const line = (xs: number[]) => xs.map((x) => `${X(x).toFixed(1)},${Y(delta(x)).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={height}>
      <Rect x={left} y={bottom} width={right - left} height={6} fill={c.text} fillOpacity={0.55} />
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.text} strokeOpacity={0.5} />
      <SvgText x={left - 6} y={top + 8} fontSize={10} textAnchor="end" fill={c.text}>
        {showBlayer(maxD)}
      </SvgText>
      <SvgText x={left - 6} y={bottom} fontSize={10} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      <Polyline points={line(lam)} fill="none" stroke={c.accent} strokeWidth={2.5} />
      {tur.length ? <Polyline points={line(tur)} fill="none" stroke={c.secondary} strokeWidth={2.5} strokeDasharray="6 3" /> : null}
      {r.xCrit !== null ? (
        <G>
          <Line x1={X(r.xCrit)} y1={top} x2={X(r.xCrit)} y2={bottom} stroke={c.text} strokeOpacity={0.6} strokeDasharray="3 3" />
          <SvgText x={X(r.xCrit) + 4} y={top + 10} fontSize={10} fill={c.text}>
            {`x_cr = ${showBlayer(r.xCrit)} m`}
          </SvgText>
        </G>
      ) : null}
      <SvgText x={left} y={bottom + 20} fontSize={10} textAnchor="start" fill={c.text}>
        leading edge
      </SvgText>
      <SvgText x={right} y={bottom + 20} fontSize={10} textAnchor="end" fill={c.text}>
        {`x = ${showBlayer(length)} m`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={bottom + 34} fontSize={10} textAnchor="middle" fill={c.text}>
        Thickness δ in mm along the plate (not to scale with x)
      </SvgText>
    </Svg>
  );
}

export default function BoundaryLayerLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<BlayerFields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseBlayer(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BlayerResult>(() => solveBlayer(parseBlayer(e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBlayer(parsed.values));
  const r = last;
  const field = (key: keyof BlayerFields, label: string) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: 140 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType="decimal-pad" testID={`bl-${key}`} />
    </View>
  );

  return (
    <Screen title="Flat-plate boundary layer" subtitle="Fluid slows to zero at a wall. See how thick that slow layer grows along a flat plate, where it turns turbulent and how much skin-friction drag it causes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`bl-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('u', 'Speed U (m/s)')}
              {field('length', 'Plate length L (m)')}
              {field('width', 'Plate width b (m)')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('nu', 'Kinematic viscosity ν (× 10⁻⁶ m²/s)')}
              {field('rho', 'Density ρ (kg/m³)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Air at 20 °C: ν ≈ 15, ρ ≈ 1.2. Water at 20 °C: ν ≈ 1, ρ ≈ 1000.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bl-summary">{`C_D = ${showBlayer(r.cd)}; ½ρU² = ${showBlayer(r.q)} Pa; at the trailing edge δ* = ${showBlayer(r.end.dstar)} mm, θ = ${showBlayer(r.end.theta)} mm, τ_w = ${showBlayer(r.end.tau)} Pa.`}</T>
            {r.regime === 'mixed' ? (
              <T variant="small" testID="bl-compare">{`Turbulent from the leading edge (a tripped plate) the drag would be ${showBlayer(r.dragAllTurbulent)} N.`}</T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Thickness along the plate</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Graph of boundary-layer thickness along the plate, growing to ${showBlayer(r.end.delta)} mm at the trailing edge${r.xCrit !== null ? `, with transition at ${showBlayer(r.xCrit)} m` : ''}.`}
            >
              <ThicknessGraph r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Laminar: δ = 5x/√Re_x" />
              <LegendItem color={c.secondary} mark="- -" label="Turbulent: δ = 0.37x/Re_x^0.2" />
            </Row>
            <MonoTable
              label="Boundary layer at six points"
              header={['x (m)', 'Re_x', 'Flow', 'δ (mm)', 'τ_w (Pa)']}
              rows={r.table.map((p) => [showBlayer(p.x), showBlayer(p.re), p.laminar ? 'laminar' : 'turbulent', showBlayer(p.delta), showBlayer(p.tau)])}
              testID="bl-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="bl-step">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Everything depends on the Reynolds number Re_x = Ux/ν. On a smooth plate the layer is laminar until about Re_x = 5 × 10⁵.'}</T>
            <T variant="small">{'Laminar thickness grows like √x, turbulent like x^0.8, so a turbulent layer is much thicker and rubs the wall harder: more drag.'}</T>
            <T variant="small">{'Displacement thickness δ* is how far the wall seems to push the flow out; momentum thickness θ measures the momentum lost, and the drag per unit width is ρU²θ.'}</T>
            <T variant="caption" tone="faint">
              {'Smooth plate, zero pressure gradient, steady incompressible flow, one side wetted, transition fixed at Re = 5 × 10⁵ and Re_L up to 10⁷. The turbulent profile uses the 1/7-power law measured from the leading edge, which is why the graph jumps at x_cr. Rough plates, curved bodies and separation are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="blayer" />
      </Stack>
    </Screen>
  );
}
