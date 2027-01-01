import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseVortex, showPlate, solveVortex, vortexSurface, type VortexResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Gentle spin', radius: '15', height: '100', depth: '50', rpm: '200', rho: '1000' },
  { label: 'Over the rim', radius: '15', height: '100', depth: '80', rpm: '220', rho: '1000' },
  { label: 'Dry in the middle', radius: '15', height: '100', depth: '20', rpm: '230', rho: '1000' },
  { label: 'Both', radius: '15', height: '100', depth: '60', rpm: '400', rho: '1000' },
];

/** The cylinder cut through its axis. */
function Drawing({ r, width }: { r: VortexResult; width: number }) {
  const { c } = useTheme();
  const { radius, height, depth } = r.input;
  const [top, tall] = [14, 210];
  const scale = Math.min(tall / height, (width - 150) / (2 * radius));
  const [w, h] = [2 * radius * scale, height * scale];
  const cx = width / 2;
  const floor = top + tall;
  const X = (x: number) => cx + x * scale;
  const Y = (z: number) => floor - z * scale;
  const surface = Array.from({ length: 121 }, (_, i) => -radius + (i / 120) * 2 * radius).map((x) => `L${X(x).toFixed(1)},${Y(vortexSurface(r, x)).toFixed(1)}`);
  const centre = Math.max(0, r.bottom);
  const cm = (m: number) => `${showPlate(m * 100)} cm`;
  return (
    <Svg width={width} height={floor + 26}>
      <Path d={`M${X(-radius)},${floor}${surface.join('')}L${X(radius)},${floor}Z`} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={2} />
      <Line x1={X(-radius)} y1={Y(depth)} x2={X(radius)} y2={Y(depth)} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
      <Path d={`M${X(-radius)},${floor - h}V${floor}H${X(radius)}V${floor - h}`} stroke={c.text} strokeWidth={4} fill="none" />
      <Line x1={cx} y1={floor - h - 8} x2={cx} y2={floor + 8} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="9 3 2 3" />
      <Rect x={cx - 12} y={floor + 6} width={24} height={5} fill={c.textMuted} />
      {r.dry ? [-r.dry, r.dry].map((x) => <Circle key={x} cx={X(x)} cy={floor} r={5} fill={c.danger} />) : null}
      <SvgText x={cx + w / 2 + 8} y={Math.max(top + 4, Y(r.wall) + 4)} fontSize={12} fill={c.text}>
        {cm(r.wall)}
      </SvgText>
      <SvgText x={cx - w / 2 - 8} y={Y(centre) + (r.dry ? -6 : 4)} fontSize={12} textAnchor="end" fill={c.text}>
        {r.dry ? 'centre dry' : cm(centre)}
      </SvgText>
      {r.dry ? null : <Line x1={cx - w / 2 - 4} y1={Y(centre)} x2={cx} y2={Y(centre)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="2 3" />}
    </Svg>
  );
}

export default function VortexLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseVortex(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VortexResult>(() => solveVortex(parseVortex(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveVortex(parsed.values));
  const r = last;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`fv-${key}`} />
    </View>
  );

  return (
    <Screen title="Spinning tank: forced vortex" subtitle="Turn a cylinder of liquid and its surface becomes a bowl." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`fv-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('radius', 'Radius (cm)')}
              {field('height', 'Height (cm)')}
            </Row>
            <Row gap={space.sm}>
              {field('depth', 'Depth at rest (cm)')}
              {field('rpm', 'Speed (rev/min)')}
            </Row>
            <Row gap={space.sm}>
              {field('rho', 'Density (kg/m³)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The cylinder cut through its axis. ${r.answer} At rest the liquid was ${showPlate(r.input.depth * 100)} cm deep.`}
            >
              <Drawing r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="■" label="liquid" />
              <LegendItem color={c.warning} mark="┄" label="surface at rest" />
              <LegendItem color={c.danger} mark="●" label="edge of the dry floor" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="fv-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'z = ω²r² / 2g\npressure on the floor = ρ g × height above it'}
            </T>
            <T variant="small">While nothing spills and the floor stays covered, the edge rises exactly as much as the centre sinks, because a paraboloid fills half of the cylinder around it.</T>
            <T variant="small">The shape does not depend on the liquid. Mercury and water make the same bowl at the same speed; only the pressures differ.</T>
            <T variant="small">In a free vortex, such as water leaving a sink, nothing drives the liquid round, and it turns faster towards the centre. This lab shows the forced vortex, where all of it turns like one solid body.</T>
            <T variant="caption" tone="faint">
              The liquid has had time to turn as fast as the cylinder. Surface tension and the splashing while it speeds up are left out, and g = 9.81 m/s². If liquid spills, the numbers are for this speed reached from rest.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="vortex" />
      </Stack>
    </Screen>
  );
}
