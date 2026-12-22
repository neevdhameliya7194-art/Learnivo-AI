import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parsePlate, showPlate, solvePlate, type PlateResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Moving plate only', h: '2', U: '1', G: '0', mu: '0.1', rho: '900' },
  { label: 'Pressure only', h: '2', U: '0', G: '6000', mu: '0.1', rho: '900' },
  { label: 'Both together', h: '2', U: '1', G: '150000', mu: '0.1', rho: '900' },
  { label: 'Back flow', h: '2', U: '1', G: '-150000', mu: '0.1', rho: '900' },
  { label: 'Water, too fast', h: '10', U: '1', G: '0', mu: '0.001', rho: '1000' },
];

/** The two plates with arrows for the speed at each height, to scale. */
function Profile({ r, width }: { r: PlateResult; width: number }) {
  const { c } = useTheme();
  const { h, U } = r.input;
  const [top, bottom] = [34, 210];
  const [lo, hi] = [r.min.u, r.max.u];
  const [a, b] = [40, width - 66];
  const X = (u: number) => a + ((u - lo) / (hi - lo)) * (b - a);
  const Y = (y: number) => bottom - (y / h) * (bottom - top);
  const zero = X(0);
  const curve = r.profile.map((p, i) => `${i ? 'L' : 'M'}${X(p.u).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const arrows = r.profile.filter((_, i) => i % 4 === 0 && i > 0 && (i < 40 || U > 0));
  return (
    <Svg width={width} height={256}>
      <Rect x={0} y={top - 12} width={width} height={12} fill={U ? c.warning : c.textMuted} />
      <Rect x={0} y={bottom} width={width} height={12} fill={c.textMuted} />
      <SvgText x={4} y={14} fontSize={13} fontWeight="700" fill={c.text}>
        {U ? `moving plate, ${showPlate(U)} m/s →` : 'fixed plate'}
      </SvgText>
      <SvgText x={4} y={bottom + 28} fontSize={13} fontWeight="700" fill={c.text}>
        fixed plate
      </SvgText>
      <Path d={`${curve}L${zero},${top}L${zero},${bottom}Z`} fill={c.accent} fillOpacity={0.14} />
      <Line x1={zero} y1={top} x2={zero} y2={bottom} stroke={c.text} strokeWidth={1.2} strokeDasharray="4 4" />
      {arrows.map((p) => {
        const x = X(p.u);
        const y = Y(p.y);
        const back = p.u < 0;
        const len = Math.abs(x - zero);
        if (len < 3) return null;
        const dir = back ? -1 : 1;
        const head = Math.min(9, len);
        const col = back ? c.danger : c.accent;
        return (
          <G key={p.y}>
            <Line x1={zero} y1={y} x2={x - dir * head} y2={y} stroke={col} strokeWidth={2} />
            <Polygon points={`${x},${y} ${x - dir * head},${y - 4} ${x - dir * head},${y + 4}`} fill={col} />
          </G>
        );
      })}
      <Path d={curve} stroke={c.secondary} strokeWidth={3} fill="none" />
      <SvgText x={Math.min(X(hi) + 6, width - 62)} y={Math.max(top + 16, Y(r.max.y) + 4)} fontSize={12} fontWeight="700" fill={c.text}>
        {`${showPlate(hi)} m/s`}
      </SvgText>
      <SvgText x={width - 4} y={bottom + 28} fontSize={12} textAnchor="end" fill={c.text}>
        {`gap ${showPlate(h * 1000)} mm`}
      </SvgText>
      <SvgText x={zero} y={bottom + 42} fontSize={12} textAnchor={zero < 60 ? 'start' : 'middle'} fill={c.text}>
        speed 0
      </SvgText>
    </Svg>
  );
}

export default function PlateFlowLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parsePlate(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PlateResult>(() => solvePlate(parsePlate(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePlate(parsed.values));
  const r = last;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`pf-${key}`} />
    </View>
  );

  return (
    <Screen title="Flow between parallel plates" subtitle="Oil in a narrow gap, dragged by a moving plate, pushed by pressure, or both." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`pf-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('h', 'Gap (mm)')}
              {field('U', 'Plate speed (m/s)')}
            </Row>
            {field('G', 'Pressure drop along the flow (Pa per metre)')}
            <Row gap={space.sm}>
              {field('mu', 'Viscosity (Pa·s)')}
              {field('rho', 'Density (kg/m³)')}
            </Row>
            <T variant="caption" tone="faint">
              A negative pressure drop means that the pressure rises in the direction of the plate.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Speed across the gap: 0 at the fixed plate, ${showPlate(r.input.U)} m/s at the upper plate, fastest ${showPlate(r.max.u)} m/s at ${showPlate(r.max.y * 1000)} mm${r.backTo === null ? '' : `, running backwards below ${showPlate(r.backTo * 1000)} mm`}.`}
            >
              <Profile r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="∿" label="velocity profile" />
              <LegendItem color={c.accent} mark="→" label="forward" />
              {r.backTo === null ? null : <LegendItem color={c.danger} mark="←" label="back flow" />}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="pf-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'moving plate: V = U/2\npressure:     V = (−dp/dx)·h²/12μ\n              u(max) = 1.5 V'}
            </T>
            <T variant="small">The equation is linear, so the two flows simply add. The fluid sticks to both plates: its speed is 0 at the fixed one and U at the moving one.</T>
            <T variant="small">Discharge from pressure grows with the cube of the gap. Doubling a clearance lets eight times as much oil leak through, which is why seals and bearings need tight gaps.</T>
            <T variant="caption" tone="faint">
              Steady, fully developed laminar flow of a Newtonian fluid with constant viscosity, between plates much wider than the gap. Entrance effects and heating by friction are left out. The Reynolds limit of about 1400, with the mean speed and the gap, is a rough guide.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="plateflow" />
      </Stack>
    </Screen>
  );
}
