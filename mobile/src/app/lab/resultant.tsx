import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseResultant, sig4, solveResultant, type ResultantResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three pulls', forces: '100 0; 150 60; 80 200' },
  { label: '3-4-5 at right angles', forces: '30 0; 40 90' },
  { label: 'Hanging weight (balanced)', forces: '100 270; 100 30; 100 150' },
  { label: 'Four forces', forces: '50 0; 80 120; 60 225; 40 300' },
  { label: 'Equal, 120° apart', forces: '60 0; 60 120' },
];

interface Vec {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  label: string;
  dashed?: boolean;
}

/** Arrows in maths axes, scaled together to fit a box with the origin marked. */
function VectorPlot({ vecs, width, height }: { vecs: Vec[]; width: number; height: number }) {
  const { c } = useTheme();
  const xs = [0, ...vecs.flatMap((v) => [v.x1, v.x2])];
  const ys = [0, ...vecs.flatMap((v) => [v.y1, v.y2])];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = 26;
  const k = Math.min((width - 2 * pad) / (maxX - minX || 1), (height - 2 * pad) / (maxY - minY || 1));
  const ox = (width - k * (maxX - minX)) / 2;
  const oy = (height - k * (maxY - minY)) / 2;
  const sx = (x: number) => ox + (x - minX) * k;
  const sy = (y: number) => height - oy - (y - minY) * k;
  return (
    <Svg width={width} height={height}>
      <Line x1={4} y1={sy(0)} x2={width - 4} y2={sy(0)} stroke={c.text} strokeOpacity={0.2} strokeDasharray="3 3" />
      <Line x1={sx(0)} y1={4} x2={sx(0)} y2={height - 4} stroke={c.text} strokeOpacity={0.2} strokeDasharray="3 3" />
      {vecs.map((v, i) => {
        const ax = sx(v.x1);
        const ay = sy(v.y1);
        const bx = sx(v.x2);
        const by = sy(v.y2);
        const len = Math.hypot(bx - ax, by - ay);
        if (len < 1) return null;
        const ux = (bx - ax) / len;
        const uy = (by - ay) / len;
        const head = Math.min(9, len / 2);
        const hx = bx - ux * head;
        const hy = by - uy * head;
        return (
          <G key={i}>
            <Line x1={ax} y1={ay} x2={hx} y2={hy} stroke={v.color} strokeWidth={v.dashed ? 2.5 : 3} {...(v.dashed ? { strokeDasharray: '6 4' } : {})} />
            <Polygon points={`${bx},${by} ${hx - uy * 4.5},${hy + ux * 4.5} ${hx + uy * 4.5},${hy - ux * 4.5}`} fill={v.color} />
            <SvgText x={(ax + bx) / 2 - uy * 12} y={(ay + by) / 2 + ux * 12 + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {v.label}
            </SvgText>
          </G>
        );
      })}
      <Circle cx={sx(0)} cy={sy(0)} r={4} fill={c.text} />
    </Svg>
  );
}

export default function ResultantLab() {
  const { c } = useTheme();
  const [forces, setForces] = useState(EXAMPLES[0]!.forces);
  const [width, setWidth] = useState(320);
  const parsed = parseResultant(forces);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ResultantResult>(() => solveResultant(parseResultant(EXAMPLES[0]!.forces).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveResultant(parsed.values));
  const r = last;
  const w = Math.min(width, 360);
  const tints = [c.accent, c.secondary, c.warning];
  const space1: Vec[] = r.rows.map((q, i) => ({ x1: 0, y1: 0, x2: q.fx, y2: q.fy, color: tints[i % 3]!, label: q.name }));
  const polygon: Vec[] = r.rows.map((q, i) => ({ x1: q.from[0], y1: q.from[1], x2: q.to[0], y2: q.to[1], color: tints[i % 3]!, label: q.name }));
  if (!r.balanced) {
    space1.push({ x1: 0, y1: 0, x2: r.sumX, y2: r.sumY, color: c.danger, label: 'R', dashed: true });
    polygon.push({ x1: 0, y1: 0, x2: r.sumX, y2: r.sumY, color: c.danger, label: 'R', dashed: true });
  }
  const said = r.balanced ? 'The polygon closes, so there is no resultant.' : `The resultant is ${sig4(r.r)} newtons at ${sig4(r.alpha!)} degrees.`;

  return (
    <Screen title="Resultant of forces" subtitle="Several forces pull on one point. Which single force does the same job?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={forces === e.forces} onPress={() => setForces(e.forces)} testID={`rf-example-${i}`} />
              ))}
            </Row>
            <Input label="Forces: size in N, then angle in degrees from +x; a semicolon between forces (2 to 6)" value={forces} onChangeText={setForces} autoCapitalize="none" autoCorrect={false} testID="rf-forces" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rf-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Force polygon</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Force polygon: ${r.rows.length} forces drawn tip to tail from the starting point. ${said}`}>
              <VectorPlot vecs={polygon} width={w} height={230} />
            </View>
            <T variant="caption" tone="muted">
              {r.balanced ? 'Each force starts where the last one ended, and the last one lands back on the starting dot: a closed polygon means equilibrium.' : 'Each force starts where the last one ended. The dashed arrow from the starting dot to the last tip is the resultant; drawn the other way it is the equilibrant, which would close the polygon.'}
            </T>
            <T variant="h3">Space diagram</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Space diagram: all ${r.rows.length} forces drawn from the one point they act on. ${said}`}>
              <VectorPlot vecs={space1} width={w} height={230} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="F1, F4" />
              <LegendItem color={c.secondary} mark="→" label="F2, F5" />
              <LegendItem color={c.warning} mark="→" label="F3, F6" />
              {r.balanced ? null : <LegendItem color={c.danger} mark="⇢" label="Resultant R (dashed)" />}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Resolve every force</T>
            <MonoTable label="Components of each force" header={['Force', 'N', 'θ°', 'Fx = F cos θ', 'Fy = F sin θ']} rows={[...r.rows.map((q) => [q.name, sig4(q.size), sig4(q.angle), sig4(q.fx), sig4(q.fy)]), ['Sum', '', '', sig4(r.sumX), sig4(r.sumY)]]} testID="rf-table" />
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`rf-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'ΣFx = Σ F cos θ    ΣFy = Σ F sin θ\nR = √(ΣFx² + ΣFy²)   tan α = ΣFy / ΣFx'}
            </T>
            <T variant="small">{'A calculator’s tan⁻¹ only answers between −90° and 90°. Look at the signs of ΣFx and ΣFy to place R in the right quadrant: both negative means the third quadrant, so add 180°.'}</T>
            <T variant="small">{'For two forces P and Q at angle φ, R² = P² + Q² + 2PQ cos φ. Three forces in equilibrium obey Lami’s theorem: each force divided by the sine of the angle between the other two gives the same number.'}</T>
            <T variant="caption" tone="faint">
              {'This lab is for forces in one plane that all act through one point, so they cannot turn the body. Forces with different lines of action also need moments (Varignon’s theorem), and forces in three dimensions need a z part. Values typed to a few figures may leave a tiny resultant instead of exactly zero.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="resultant" />
      </Stack>
    </Screen>
  );
}
