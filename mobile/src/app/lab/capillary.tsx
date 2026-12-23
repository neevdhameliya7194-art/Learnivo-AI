import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseCapillary, showPlate, solveCapillary, type CapillaryResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const WATER = { sigma: '0.0728', angle: '0', rho: '998' };
const EXAMPLES = [
  { label: 'Water in glass', shape: 'tube', size: '1', rod: '0.5', ...WATER },
  { label: 'Mercury', shape: 'tube', size: '4', rod: '0.5', sigma: '0.514', angle: '140', rho: '13600' },
  { label: 'Two plates', shape: 'plates', size: '0.5', rod: '0.5', ...WATER },
  { label: 'Rod in a tube', shape: 'ring', size: '4', rod: '3', ...WATER },
  { label: 'Too wide', shape: 'tube', size: '10', rod: '0.5', ...WATER },
];
const SHAPES = [
  { id: 'tube', label: 'Tube' },
  { id: 'plates', label: 'Plates' },
  { id: 'ring', label: 'Rod in tube' },
];

/** A cut through the dish and the opening. The rise is stretched to fit; the width is not to scale. */
function Cut({ r, width }: { r: CapillaryResult; width: number }) {
  const { c } = useTheme();
  const { shape, angle } = r.input;
  const [top, level, bottom] = [30, 150, 250];
  const rise = r.h === 0 ? 0 : r.h > 0 ? 84 : -56;
  const mid = width * 0.4;
  const open = shape === 'ring' ? 74 : 44;
  const wall = 7;
  const [xl, xr] = [mid - open / 2, mid + open / 2];
  const y = level - rise;
  // The surface is an arc that meets the wall at the contact angle.
  const arc = (a: number, b: number) => {
    const w = b - a;
    const phi = ((90 - angle) * Math.PI) / 180;
    if (Math.abs(phi) < 0.02) return `L${b},${y}`;
    const radius = w / 2 / Math.abs(Math.sin(phi));
    return `A${radius},${radius} 0 0 ${phi > 0 ? 0 : 1} ${b},${y}`;
  };
  const column = (a: number, b: number) => `M${a},${bottom - 34}L${a},${y}${arc(a, b)}L${b},${bottom - 34}Z`;
  const rod = 26;
  const parts = shape === 'ring' ? [[xl, mid - rod / 2], [mid + rod / 2, xr]] : [[xl, xr]];
  return (
    <Svg width={width} height={bottom + 6}>
      <Rect x={4} y={level} width={xl - wall - 4} height={bottom - level} fill={c.secondary} fillOpacity={0.28} />
      <Rect x={xr + wall} y={level} width={width - 4 - xr - wall} height={bottom - level} fill={c.secondary} fillOpacity={0.28} />
      <Rect x={xl - wall} y={bottom - 34} width={open + 2 * wall} height={34} fill={c.secondary} fillOpacity={0.28} />
      {parts.map(([a, b], i) => (
        <Path key={i} d={column(a!, b!)} fill={c.secondary} fillOpacity={0.28} stroke="none" />
      ))}
      {parts.map(([a, b], i) => (
        <Path key={`s${i}`} d={`M${a},${y}${arc(a!, b!)}`} fill="none" stroke={c.accent} strokeWidth={3} />
      ))}
      <Rect x={xl - wall} y={top} width={wall} height={bottom - 34 - top} fill={c.textMuted} fillOpacity={0.55} />
      <Rect x={xr} y={top} width={wall} height={bottom - 34 - top} fill={c.textMuted} fillOpacity={0.55} />
      {shape === 'ring' ? <Rect x={mid - rod / 2} y={top - 14} width={rod} height={bottom - 34 - top + 14} fill={c.textMuted} fillOpacity={0.55} /> : null}
      <Path d={`M4,${top + 60}L4,${bottom}L${width - 4},${bottom}L${width - 4},${top + 60}`} fill="none" stroke={c.textMuted} strokeWidth={3} />
      <Line x1={4} y1={level} x2={width - 4} y2={level} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="6 4" />
      {rise ? (
        <Line x1={xr + wall + 16} y1={level} x2={xr + wall + 16} y2={y} stroke={c.warning} strokeWidth={3} />
      ) : null}
      {rise ? <Line x1={xr + wall + 4} y1={y} x2={xr + wall + 28} y2={y} stroke={c.warning} strokeWidth={2} /> : null}
      <SvgText x={xr + wall + 26} y={rise ? (level + y) / 2 + 5 : level - 12} fontSize={13} fontWeight="700" fill={c.text}>
        {`h = ${showPlate(r.h * 1000)} mm`}
      </SvgText>
      <SvgText x={mid} y={shape === 'ring' ? 11 : 20} fontSize={12} textAnchor="middle" fill={c.text}>
        {shape === 'plates' ? `gap ${showPlate(r.input.size * 1000)} mm` : shape === 'tube' ? `bore ${showPlate(r.input.size * 1000)} mm` : `bore ${showPlate(r.input.size * 1000)} mm, rod ${showPlate(r.input.rod * 1000)} mm`}
      </SvgText>
    </Svg>
  );
}

export default function CapillaryLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseCapillary(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CapillaryResult>(() => solveCapillary(parseCapillary(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCapillary(parsed.values));
  const r = last;
  const field = (key: 'size' | 'rod' | 'sigma' | 'angle' | 'rho', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`cp-${key}`} />
    </View>
  );

  return (
    <Screen title="Capillary rise" subtitle="Why water climbs in a thin tube and mercury sinks." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`cp-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SHAPES.map((x) => (
                <Chip key={x.id} label={x.label} selected={f.shape === x.id} onPress={() => setF({ ...f, shape: x.id })} testID={`cp-shape-${x.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('size', f.shape === 'plates' ? 'Gap (mm)' : 'Inside diameter (mm)')}
              {f.shape === 'ring' ? field('rod', 'Rod (mm)') : field('angle', 'Contact angle (°)')}
            </Row>
            <Row gap={space.sm}>
              {field('sigma', 'Surface tension (N/m)')}
              {field('rho', 'Density (kg/m³)')}
            </Row>
            {f.shape === 'ring' ? field('angle', 'Contact angle (°)') : null}
            <T variant="caption" tone="faint">
              The contact angle is measured inside the liquid, between the wall and the surface. Water on clean glass has about 0°, mercury on glass about 140°.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The liquid ${r.h > 0 ? 'stands higher' : r.h < 0 ? 'stands lower' : 'stands level'} in the opening than in the dish${r.h ? `, by ${showPlate(Math.abs(r.h) * 1000)} mm` : ''}. Its surface is ${r.h > 0 ? 'hollow' : r.h < 0 ? 'domed' : 'flat'}.`}
            >
              <Cut r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="⌣" label="curved surface" />
              <LegendItem color={c.warning} mark="|" label="rise or fall, stretched to fit" />
              <LegendItem color={c.secondary} mark="≈" label="liquid" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cp-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'tube:   h = 4σ cos θ / ρgd\nplates: h = 2σ cos θ / ρgt\nring:   h = 4σ cos θ / ρg(D − d)'}
            </T>
            <T variant="small">The liquid hangs from its edge. A narrower opening has more edge for its area, so half the bore means twice the rise.</T>
            <T variant="small">Below 90° the liquid wets the wall and climbs. Above 90° it does not, and it is pushed down.</T>
            <T variant="small">This is how paper towels, wicks and soil draw up water. It also makes thin glass tubes read wrong in a manometer, so those are made wide.</T>
            <T variant="caption" tone="faint">
              A clean, upright opening and a liquid at rest. The small amount of liquid held above the lowest point of the curved surface is left out. Dirt changes the contact angle a great deal, so real values are often smaller than the ideal ones. In the drawing only the heights carry meaning, not the widths.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="capillary" />
      </Stack>
    </Screen>
  );
}
