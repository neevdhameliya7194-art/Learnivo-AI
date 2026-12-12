import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { HYDRO_SHAPES, parseHydrostatic, showHydro, solveHydrostatic, type HydroResult, type HydroShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; shape: HydroShape; b: string; d: string; top: string; theta: string; s: string }[] = [
  { label: 'Vertical rectangle 2 × 3 m', shape: 'rect', b: '2', d: '3', top: '0', theta: '90', s: '1' },
  { label: 'Circle 3 m, top 2 m down', shape: 'circle', b: '3', d: '3', top: '2', theta: '90', s: '1' },
  { label: 'Triangle, base up', shape: 'tridown', b: '4', d: '3', top: '1', theta: '90', s: '1' },
  { label: 'Gate at 45°, oil', shape: 'rect', b: '1.5', d: '2', top: '1', theta: '45', s: '0.9' },
  { label: 'Horizontal plate', shape: 'rect', b: '2', d: '2', top: '2', theta: '0', s: '1' },
];

const ARROW = 40;

function Arrow({ x1, y1, x2, y2, color, width }: { x1: number; y1: number; x2: number; y2: number; color: string; width: number }) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1) return null;
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const h = Math.min(7, len * 0.6);
  const head = `M${x2 - ux * h - uy * h * 0.5},${y2 - uy * h + ux * h * 0.5} L${x2},${y2} L${x2 - ux * h + uy * h * 0.5},${y2 - uy * h - ux * h * 0.5}`;
  return (
    <G>
      <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} />
      <Path d={head} fill="none" stroke={color} strokeWidth={width} />
    </G>
  );
}

/** Edge-on view of the plate under the free surface with the pressure on it and the resultant. */
function Plate({ r, width }: { r: HydroResult; width: number }) {
  const { c } = useTheme();
  const { d, top, theta } = r.input;
  const rad = (theta * Math.PI) / 180;
  const sin = theta === 90 ? 1 : Math.sin(rad);
  const cos = theta === 90 ? 0 : Math.cos(rad);
  const surfY = 24;
  const H = 170;
  const scale = Math.min(H / Math.max(r.bottom, 0.01), (width - 134 - ARROW) / Math.max(d * cos, 0.01), 400);
  // The plate runs down and to the left from its top edge; the water presses on it from the upper left.
  const xs = 14 + ARROW + d * cos * scale;
  const at = (y: number) => ({ x: xs - y * scale * cos, y: surfY + (top + y * sin) * scale });
  // Unit normal pointing from the plate into the water: perpendicular to (−cos θ, sin θ).
  const nx = -sin;
  const ny = -cos;
  const p0 = at(0);
  const p1 = at(d);
  const g = at(r.gLocal);
  const cp = at(r.gLocal + r.below);
  const arrows = Array.from({ length: 7 }, (_, i) => (i * d) / 6);
  const labelX = xs + 14;
  const close = Math.abs(cp.y - g.y) < 14;
  const bottomY = surfY + H + 14;
  return (
    <Svg width={width} height={bottomY + 8}>
      <Rect x={0} y={surfY} width={width} height={bottomY - surfY} fill={c.accent} fillOpacity={0.08} />
      <Line x1={0} y1={surfY} x2={width} y2={surfY} stroke={c.accent} strokeWidth={2} />
      <Path d={`M${width - 30},${surfY - 10} L${width - 20},${surfY - 10} L${width - 25},${surfY - 2} Z`} fill={c.accent} />
      <SvgText x={6} y={surfY - 6} fontSize={10} fill={c.text}>
        Free surface
      </SvgText>
      {arrows.map((y) => {
        const p = at(y);
        const len = (ARROW * (top + y * sin)) / Math.max(r.bottom, 1e-9);
        return <Arrow key={y} x1={p.x + nx * len} y1={p.y + ny * len} x2={p.x} y2={p.y} color={c.secondary} width={1.5} />;
      })}
      <Line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={c.text} strokeWidth={5} strokeLinecap="round" />
      <Arrow x1={cp.x + nx * (ARROW + 16)} y1={cp.y + ny * (ARROW + 16)} x2={cp.x} y2={cp.y} color={c.warning} width={3} />
      <Line x1={g.x} y1={g.y} x2={labelX} y2={g.y} stroke={c.text} strokeWidth={1} strokeDasharray="3 3" />
      <Line x1={cp.x} y1={cp.y} x2={labelX} y2={cp.y} stroke={c.warning} strokeWidth={1} strokeDasharray="3 3" />
      <Circle cx={g.x} cy={g.y} r={4} fill={c.bg} stroke={c.text} strokeWidth={2} />
      <Circle cx={cp.x} cy={cp.y} r={4} fill={c.warning} />
      <SvgText x={labelX + 2} y={g.y + (close ? -4 : 4)} fontSize={10} fill={c.text}>
        {`G: h̄ = ${showHydro(r.hbar)} m`}
      </SvgText>
      <SvgText x={labelX + 2} y={cp.y + (close ? 12 : 4)} fontSize={10} fontWeight="700" fill={c.text}>
        {`P: h_cp = ${showHydro(r.hcp)} m`}
      </SvgText>
      <SvgText x={width / 2} y={bottomY} fontSize={10} textAnchor="middle" fill={c.text}>
        {`F = ${showHydro(r.force)} kN   θ = ${showHydro(theta)}°`}
      </SvgText>
    </Svg>
  );
}

export default function HydrostaticLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [shape, setShape] = useState<HydroShape>(e0.shape);
  const [b, setB] = useState(e0.b);
  const [d, setD] = useState(e0.d);
  const [top, setTop] = useState(e0.top);
  const [theta, setTheta] = useState(e0.theta);
  const [s, setS] = useState(e0.s);
  const [width, setWidth] = useState(320);
  const parsed = parseHydrostatic(shape, b, d, top, theta, s);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HydroResult>(() => solveHydrostatic(parseHydrostatic(e0.shape, e0.b, e0.d, e0.top, e0.theta, e0.s).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHydrostatic(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Hydrostatic force on a submerged plane" subtitle="Total pressure force on a plate under a liquid at rest and where it acts: the centre of pressure." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={shape === e.shape && b === e.b && d === e.d && top === e.top && theta === e.theta && s === e.s}
                  onPress={() => {
                    setShape(e.shape);
                    setB(e.b);
                    setD(e.d);
                    setTop(e.top);
                    setTheta(e.theta);
                    setS(e.s);
                  }}
                  testID={`hs-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {HYDRO_SHAPES.map((x) => (
                <Chip key={x.id} label={x.label} selected={shape === x.id} onPress={() => setShape(x.id)} testID={`hs-shape-${x.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {shape === 'circle' ? null : field('Width b (m)', b, setB, 'hs-b')}
              {field(shape === 'circle' ? 'Diameter d (m)' : 'Length d down the plate (m)', d, setD, 'hs-d')}
              {field('Depth of top edge (m)', top, setTop, 'hs-top')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Angle θ to the surface (°)', theta, setTheta, 'hs-theta')}
              {field('Specific gravity of liquid', s, setS, 'hs-s')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="hs-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The plate, seen edge-on</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Plate at ${showHydro(r.input.theta)} degrees to the surface, from ${showHydro(r.input.top)} to ${showHydro(r.bottom)} metres deep. Pressure grows with depth. Resultant ${showHydro(r.force)} kilonewtons at ${showHydro(r.hcp)} metres deep; centroid at ${showHydro(r.hbar)} metres.`}
            >
              <Plate r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="→" label="Pressure, grows with depth" />
              <LegendItem color={c.text} mark="○" label="Centroid G" />
              <LegendItem color={c.warning} mark="●" label="Centre of pressure P and F" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'F = ρ g A h̄: the force equals the pressure at the centroid times the area, whatever the angle of the plate.'}</T>
            <T variant="small">{'h_cp = h̄ + I_G sin²θ ÷ (A h̄). The centre of pressure is below the centroid because pressure grows with depth; the deeper the plate, the closer the two get. On a horizontal plate they coincide.'}</T>
            <T variant="caption" tone="faint">
              {'Liquid at rest, open to the air (atmospheric pressure ignored, gauge pressure only), plate symmetric about its centre line, g = 9.81 m/s², water 1000 kg/m³. One face only; curved surfaces are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hydro" />
      </Stack>
    </Screen>
  );
}
