import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseBalancing, showBalancing, solveBalancing, type BalancingResult, type BalVector } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Mode = 'one' | 'two';
const EXAMPLES: { label: string; mode: Mode; masses: string; radii: string; planes: string; rpm: string }[] = [
  { label: 'Four masses, one plane', mode: 'one', masses: '200 200 0\n300 150 45\n240 250 120\n260 300 255', radii: '200', planes: '', rpm: '300' },
  { label: 'Two masses, two planes', mode: 'two', masses: '10 100 0 200\n8 120 90 400', radii: '100 100', planes: '0 600', rpm: '600' },
  { label: 'Three masses, two planes', mode: 'two', masses: '5 150 0 100\n4 180 120 300\n6 120 240 500', radii: '150 150', planes: '0 600', rpm: '' },
  { label: 'Already balanced', mode: 'one', masses: '5 100 0\n5 100 120\n5 100 240', radii: '100', planes: '', rpm: '' },
];

/** Vectors drawn head to tail; the closing vector (accent, dashed) returns to the start. */
function Polygon({ vectors, closing, closingLabel, width, title }: { vectors: { v: BalVector; label: string }[]; closing: BalVector; closingLabel: string; width: number; title: string }) {
  const { c } = useTheme();
  const pts: BalVector[] = [{ x: 0, y: 0 }];
  for (const { v } of vectors) pts.push({ x: pts.at(-1)!.x + v.x, y: pts.at(-1)!.y + v.y });
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const size = Math.min(width, 320);
  const span = Math.max(1e-9, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const k = (size - 60) / span;
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const X = (p: BalVector) => size / 2 + (p.x - cx) * k;
  const Y = (p: BalVector) => size / 2 + 8 - (p.y - cy) * k;
  const end = pts.at(-1)!;
  const closed = Math.hypot(closing.x, closing.y) > 1e-9;
  return (
    <Svg width={size} height={size + 16}>
      <SvgText x={4} y={14} fontSize={12} fill={c.text} fontWeight="bold">
        {title}
      </SvgText>
      {vectors.map(({ label }, i) => {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        return (
          <G key={i}>
            <Line x1={X(a)} y1={Y(a)} x2={X(b)} y2={Y(b)} stroke={c.secondary} strokeWidth={2.5} />
            <Circle cx={X(b)} cy={Y(b)} r={3.5} fill={c.secondary} />
            <SvgText x={(X(a) + X(b)) / 2 + 6} y={(Y(a) + Y(b)) / 2 - 4} fontSize={12} fill={c.text} fontWeight="bold">
              {label}
            </SvgText>
          </G>
        );
      })}
      {closed ? (
        <G>
          <Line x1={X(end)} y1={Y(end)} x2={X({ x: 0, y: 0 })} y2={Y({ x: 0, y: 0 })} stroke={c.accent} strokeWidth={3} strokeDasharray="6,3" />
          <SvgText x={(X(end) + X({ x: 0, y: 0 })) / 2 - 14} y={(Y(end) + Y({ x: 0, y: 0 })) / 2 + 14} fontSize={12} fill={c.text} fontWeight="bold">
            {closingLabel}
          </SvgText>
        </G>
      ) : null}
      <Circle cx={X({ x: 0, y: 0 })} cy={Y({ x: 0, y: 0 })} r={4} fill={c.accent} />
    </Svg>
  );
}

export default function BalancingLab() {
  const { c } = useTheme();
  const [mode, setMode] = useState<Mode>(EXAMPLES[0]!.mode);
  const [masses, setMasses] = useState(EXAMPLES[0]!.masses);
  const [radii, setRadii] = useState(EXAMPLES[0]!.radii);
  const [planes, setPlanes] = useState('0 600');
  const [rpm, setRpm] = useState(EXAMPLES[0]!.rpm);
  const [width, setWidth] = useState(300);
  const parsed = parseBalancing(mode, masses, radii, planes, rpm);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BalancingResult>(() => {
    const e = EXAMPLES[0]!;
    return solveBalancing(parseBalancing(e.mode, e.masses, e.radii, e.planes, e.rpm).values!);
  });
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBalancing(parsed.values));
  const r = last;
  const two = r.input.mode === 'two';
  const toVec = (b: { mr: number; angle: number }) => ({ x: b.mr * Math.cos((b.angle * Math.PI) / 180), y: b.mr * Math.sin((b.angle * Math.PI) / 180) });
  const forceVectors = r.forces.map((v, i) => ({ v, label: String(i + 1) }));
  if (two && r.balance[1]) forceVectors.push({ v: toVec(r.balance[1]), label: 'B' });
  const closing = toVec(r.balance[0]!);

  return (
    <Screen title="Balancing rotating masses" subtitle="Find the balancing masses for a shaft, in one plane or two, with the force and couple polygons." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && masses === e.masses && radii === e.radii && rpm === e.rpm}
                  onPress={() => {
                    setMode(e.mode);
                    setMasses(e.masses);
                    setRadii(e.radii);
                    if (e.planes) setPlanes(e.planes);
                    setRpm(e.rpm);
                  }}
                  testID={`bl-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.xs}>
              <Chip label="One plane" selected={mode === 'one'} onPress={() => setMode('one')} testID="bl-mode-one" />
              <Chip label="Two planes" selected={mode === 'two'} onPress={() => setMode('two')} testID="bl-mode-two" />
            </Row>
            <Input
              label={mode === 'one' ? 'Masses, one per line: m (kg) r (mm) θ (degrees)' : 'Masses, one per line: m (kg) r (mm) θ (degrees) l (mm along the shaft)'}
              value={masses}
              onChangeText={setMasses}
              multiline
              autoCorrect={false}
              testID="bl-masses"
            />
            <Input label={mode === 'one' ? 'Radius of the balancing mass (mm)' : 'Radii of the balancing masses in A and B (mm)'} value={radii} onChangeText={setRadii} keyboardType="numbers-and-punctuation" testID="bl-radii" />
            {mode === 'two' ? <Input label="Positions of planes A and B along the shaft (mm)" value={planes} onChangeText={setPlanes} keyboardType="numbers-and-punctuation" testID="bl-planes" /> : null}
            <Input label="Speed in rpm, for the unbalanced force (optional)" value={rpm} onChangeText={setRpm} keyboardType="decimal-pad" testID="bl-rpm" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="bl-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{two ? 'Couple and force polygons' : 'Force polygon'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center', gap: space.sm }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The m·r vectors of the masses drawn head to tail; the dashed closing vector is the balancing ${two ? 'mass in plane A, after the couple polygon gives plane B' : 'mass'}: ${r.balance.map((b) => `${b.name} ${showBalancing(b.mr)} kg·mm at ${showBalancing(b.angle)}°`).join(', ')}.`}
            >
              {two ? <Polygon vectors={r.couples.map((v, i) => ({ v, label: String(i + 1) }))} closing={{ x: -r.couples.reduce((s, v) => s + v.x, 0), y: -r.couples.reduce((s, v) => s + v.y, 0) }} closingLabel="B" width={width} title="Couples m·r·(l − l_A) about A" /> : null}
              <Polygon vectors={forceVectors} closing={closing} closingLabel={two ? 'A' : 'B'} width={width} title="Forces m·r" />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="→" label="m·r of each mass, head to tail" />
              <LegendItem color={c.accent} mark="⇢" label="closing side: the balancing mass" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`bl-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each mass pulls outward with m·r·ω², so only the vectors m·r matter: in one plane the balancing mass gives m_b·r_b equal and opposite to Σ m·r (the closing side of the force polygon).'}</T>
            <T variant="small">{'Masses in different planes also make a couple. Take moments about plane A, so its unknown drops out: the couple polygon of m·r·(l − l_A) gives plane B, then the force polygon gives plane A.'}</T>
            <T variant="caption" tone="faint">
              {'Masses in kg, radii and positions in mm, angles in degrees anticlockwise from the first reference. A rigid shaft and point masses are assumed; reciprocating masses (engines) are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="balancing" />
      </Stack>
    </Screen>
  );
}
