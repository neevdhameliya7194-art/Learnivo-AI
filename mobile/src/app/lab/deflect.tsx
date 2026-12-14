import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { parseDeflection, showDeflect, showMm, solveDeflection, type BeamKind, type DeflectResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  kind: BeamKind;
  length: string;
  a: string;
  b: string;
  loads: string;
  e: string;
  i: string;
  at: string;
}

const EXAMPLES: Example[] = [
  { label: 'Central point load', kind: 'simple', length: '6', a: '0', b: '6', loads: 'P 10 at 3', e: '200', i: '100', at: '3' },
  { label: 'Off-centre load', kind: 'simple', length: '6', a: '0', b: '6', loads: 'P 10 at 4', e: '200', i: '100', at: '4' },
  { label: 'Cantilever, end load and UDL', kind: 'fixed-left', length: '3', a: '0', b: '3', loads: 'P 10 at 3\nUDL 4', e: '200', i: '100', at: '3' },
  { label: 'Overhang lifts the span', kind: 'simple', length: '8', a: '0', b: '6', loads: 'P 10 at 8', e: '200', i: '100', at: '3' },
  { label: 'Timber joist', kind: 'simple', length: '4', a: '0', b: '4', loads: 'UDL 2', e: '11', i: '40', at: '2' },
];

const KINDS: { id: BeamKind; label: string }[] = [
  { id: 'simple', label: 'Simply supported / overhanging' },
  { id: 'fixed-left', label: 'Cantilever, fixed at the left' },
  { id: 'fixed-right', label: 'Cantilever, fixed at the right' },
];

/** The beam, its supports and the elastic curve drawn to an exaggerated vertical scale. */
function Curve({ r, width }: { r: DeflectResult; width: number }) {
  const { c } = useTheme();
  const { beam } = r.input;
  const L = beam.length;
  const w = Math.max(260, Math.min(width, 560));
  const pad = 18;
  const h = 170;
  const base = 70;
  const X = (x: number) => pad + (x / L) * (w - 2 * pad);
  const big = Math.max(r.maxDown?.value ?? 0, r.maxUp?.value ?? 0, 1e-12);
  const Y = (y: number) => base - (y / big) * 55;
  const step = Math.max(1, Math.floor(r.samples.length / 300));
  const pts = r.samples.filter((_, k) => k % step === 0 || k === r.samples.length - 1).map((s) => `${X(s.x)},${Y(s.y)}`).join(' ');
  const tri = (x: number) => `${X(x)},${base + 2} ${X(x) - 8},${base + 16} ${X(x) + 8},${base + 16}`;
  const wallX = beam.kind === 'fixed-left' ? X(0) : X(L);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={X(0)} y1={base} x2={X(L)} y2={base} stroke={c.textFaint} strokeWidth={3} strokeDasharray="5 4" />
        {beam.kind === 'simple' ? (
          <G>
            <Polygon points={tri(beam.a)} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1.5} />
            <Polygon points={tri(beam.b)} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1.5} />
          </G>
        ) : (
          <Line x1={wallX} y1={base - 40} x2={wallX} y2={base + 40} stroke={c.secondary} strokeWidth={5} />
        )}
        <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={3} />
        {r.maxDown ? <Circle cx={X(r.maxDown.x)} cy={Y(-r.maxDown.value)} r={5} fill={c.danger} /> : null}
        {r.maxUp ? <Circle cx={X(r.maxUp.x)} cy={Y(r.maxUp.value)} r={5} fill={c.warning} /> : null}
        <SvgText x={X(0)} y={h - 10} fontSize={11} fill={c.text} textAnchor="start">
          0
        </SvgText>
        <SvgText x={X(L)} y={h - 10} fontSize={11} fill={c.text} textAnchor="end">
          {`${showDeflect(L)} m`}
        </SvgText>
        {r.maxDown ? (
          <SvgText x={w / 2} y={h - 10} fontSize={11} fill={c.text} textAnchor="middle">
            {`max ${showMm(r.maxDown.value)} mm at x = ${showDeflect(r.maxDown.x)} m`}
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );
}

export default function DeflectionLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<BeamKind>(e0.kind);
  const [length, setLength] = useState(e0.length);
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [loads, setLoads] = useState(e0.loads);
  const [e, setE] = useState(e0.e);
  const [i, setI] = useState(e0.i);
  const [at, setAt] = useState(e0.at);
  const [width, setWidth] = useState(320);
  const parsed = parseDeflection(kind, length, a, b, loads, e, i, at);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DeflectResult>(() => solveDeflection(parseDeflection(e0.kind, e0.length, e0.a, e0.b, e0.loads, e0.e, e0.i, e0.at).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDeflection(parsed.values));
  const r = last;

  return (
    <Screen title="Deflection of beams" subtitle="Integrate EI·y″ = M(x) twice with the support conditions: the elastic curve, the largest deflection and the slopes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, k) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={kind === x.kind && length === x.length && loads === x.loads && e === x.e && i === x.i && at === x.at && (x.kind !== 'simple' || (a === x.a && b === x.b))}
                  onPress={() => {
                    setKind(x.kind);
                    setLength(x.length);
                    setA(x.a);
                    setB(x.b);
                    setLoads(x.loads);
                    setE(x.e);
                    setI(x.i);
                    setAt(x.at);
                  }}
                  testID={`df-example-${k}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => setKind(k.id)} testID={`df-kind-${k.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="Length (m)" value={length} onChangeText={setLength} keyboardType="numbers-and-punctuation" testID="df-length" />
              </View>
              {kind === 'simple' ? (
                <>
                  <View style={{ flex: 1, minWidth: 100 }}>
                    <Input label="Support A at x (m)" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="df-a" />
                  </View>
                  <View style={{ flex: 1, minWidth: 100 }}>
                    <Input label="Support B at x (m)" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="df-b" />
                  </View>
                </>
              ) : null}
            </Row>
            <Input label="Loads, one per line: P 10 at 2, UDL 5 (from 0 to 4), UVL 0 to 6 from 0 to 3, M 8 at 3 (kN, kN/m, kN·m)" value={loads} onChangeText={setLoads} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 90 }} testID="df-loads" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="E (GPa)" value={e} onChangeText={setE} keyboardType="numbers-and-punctuation" testID="df-e" />
              </View>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="I (10⁶ mm⁴)" value={i} onChangeText={setI} keyboardType="numbers-and-punctuation" testID="df-i" />
              </View>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="Deflection at x (m)" value={at} onChangeText={setAt} keyboardType="numbers-and-punctuation" testID="df-at" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="df-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="df-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, k) => (
                <T key={k} variant="small" testID="df-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Elastic curve</T>
            <T variant="small">{'Vertical scale exaggerated: the real deflection is far smaller than the beam.'}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Elastic curve of a ${showDeflect(r.input.beam.length)} m beam. ${r.answer}`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.textFaint} mark="┅" label="Unloaded beam" />
              <LegendItem color={c.accent} mark="━" label="Deflected shape" />
              <LegendItem color={c.danger} mark="●" label="Largest deflection" />
              {r.maxUp ? <LegendItem color={c.warning} mark="●" label="Largest rise" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'EI·y″ = M(x). Integrating once gives the slope, twice the deflection; the two constants come from the supports (y = 0 at each support; y = 0 and y′ = 0 at a fixed end).'}</T>
            <T variant="small">{'Standard results: simply supported, central load PL³/48EI, uniform load 5wL⁴/384EI; cantilever, end load PL³/3EI, uniform load wL⁴/8EI. Loads add (superposition).'}</T>
            <T variant="small">{'Deflection grows with L³ or L⁴, so a longer span or a shallower section (smaller I) deflects much more.'}</T>
            <T variant="caption" tone="faint">
              {'Small deflections of a straight, uniform, linearly elastic beam (Euler–Bernoulli); shear deformation is ignored and EI is the same along the beam. Only statically determinate beams.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="deflect" />
      </Stack>
    </Screen>
  );
}
