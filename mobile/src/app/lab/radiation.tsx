import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRadiation, RAD_GEOMETRY_NAMES, showRadiation, solveRadiation, type RadGeometry, type RadResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  geometry: RadGeometry;
  t1: string;
  t2: string;
  e1: string;
  e2: string;
  r1: string;
  r2: string;
  shields: string;
  es: string;
}

const EXAMPLES: Example[] = [
  { label: 'Parallel plates', geometry: 'plates', t1: '800', t2: '500', e1: '0.2', e2: '0.7', r1: '0.1', r2: '0.2', shields: '0', es: '0.1' },
  { label: 'One shield', geometry: 'plates', t1: '800', t2: '500', e1: '0.2', e2: '0.7', r1: '0.1', r2: '0.2', shields: '1', es: '0.1' },
  { label: 'Pipe in a duct', geometry: 'cylinders', t1: '600', t2: '300', e1: '0.6', e2: '0.4', r1: '0.1', r2: '0.2', shields: '0', es: '0.1' },
  { label: 'Ball in a room', geometry: 'enclosure', t1: '400', t2: '290', e1: '0.9', e2: '0.3', r1: '0.05', r2: '0.2', shields: '0', es: '0.1' },
];

const GEOMETRIES: { id: RadGeometry; label: string }[] = [
  { id: 'plates', label: 'Parallel plates' },
  { id: 'cylinders', label: 'Cylinders' },
  { id: 'spheres', label: 'Spheres' },
  { id: 'enclosure', label: 'Small body in a room' },
];

const k = (t: number) => `${showRadiation(t)} K`;

/** The two surfaces (and any shields) with their temperatures. */
function Picture({ r }: { r: RadResult }) {
  const { c } = useTheme();
  const { geometry, t1, t2 } = r.input;
  if (geometry === 'plates') {
    const n = r.shieldTemps.length;
    const xs = Array.from({ length: n + 2 }, (_, i) => 30 + (i * 260) / (n + 1));
    const temps = [t1, ...r.shieldTemps, t2];
    return (
      <Svg width={320} height={170}>
        <G>
          {xs.map((x, i) => {
            const edge = i === 0 || i === n + 1;
            const col = i === 0 ? c.danger : i === n + 1 ? c.secondary : c.warning;
            return (
              <G key={i}>
                <Rect x={x - (edge ? 6 : 2)} y={20} width={edge ? 12 : 4} height={110} fill={col} fillOpacity={edge ? 0.35 : 0.6} stroke={col} strokeWidth={2} />
                <SvgText x={x} y={150} fontSize={11} fontWeight={edge ? 'bold' : 'normal'} fill={c.text} textAnchor="middle">
                  {k(temps[i]!)}
                </SvgText>
              </G>
            );
          })}
          <SvgText x={160} y={14} fontSize={11} fill={c.text} textAnchor="middle">
            {`q = ${showRadiation(r.q)} W/m²`}
          </SvgText>
        </G>
      </Svg>
    );
  }
  const outer = 70;
  const inner = geometry === 'enclosure' ? 18 : Math.max(10, (r.input.r1 / r.input.r2) * outer);
  return (
    <Svg width={320} height={170}>
      <G>
        {geometry === 'enclosure' ? (
          <Rect x={70} y={10} width={180} height={150} rx={6} fill={c.secondary} fillOpacity={0.12} stroke={c.secondary} strokeWidth={3} />
        ) : (
          <Circle cx={160} cy={85} r={outer} fill={c.secondary} fillOpacity={0.12} stroke={c.secondary} strokeWidth={3} />
        )}
        <Circle cx={160} cy={85} r={inner} fill={c.danger} fillOpacity={0.35} stroke={c.danger} strokeWidth={2} />
        <SvgText x={160} y={89} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
          1
        </SvgText>
        <SvgText x={160} y={85 + inner + 16} fontSize={11} fill={c.text} textAnchor="middle">
          {k(t1)}
        </SvgText>
        <SvgText x={262} y={30} fontSize={11} fontWeight="bold" fill={c.text}>
          2
        </SvgText>
        <SvgText x={262} y={46} fontSize={11} fill={c.text}>
          {k(t2)}
        </SvgText>
      </G>
    </Svg>
  );
}

/** The radiation network: each resistance (× A1) as a box whose width is its share of the total. */
function Network({ r, width }: { r: RadResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const total = r.rTotal || 1;
  const usable = w - 20;
  const minW = 6;
  const raw = r.network.map((x) => Math.max(minW, (x.value / total) * usable));
  const scale = usable / raw.reduce((s, x) => s + x, 0);
  const widths = raw.map((b) => b * scale);
  const starts = widths.map((_, i) => 10 + widths.slice(0, i).reduce((s, b) => s + b, 0));
  return (
    <Svg width={w} height={60}>
      <G>
        <Line x1={10} y1={24} x2={w - 10} y2={24} stroke={c.text} strokeWidth={1} />
        {r.network.map((n, i) => {
          const bw = widths[i]!;
          const x0 = starts[i]!;
          const col = n.label.startsWith('Space') ? c.accent : n.label.startsWith('Shield') ? c.warning : c.secondary;
          return (
            <G key={i}>
              <Rect x={x0 + 1} y={14} width={Math.max(2, bw - 2)} height={20} fill={col} fillOpacity={0.3} stroke={col} strokeWidth={1.5} />
              {bw > 34 ? (
                <SvgText x={x0 + bw / 2} y={50} fontSize={10} fill={c.text} textAnchor="middle">
                  {showRadiation(n.value)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function RadiationLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [geometry, setGeometry] = useState<RadGeometry>(e0.geometry);
  const [t1, setT1] = useState(e0.t1);
  const [t2, setT2] = useState(e0.t2);
  const [e1, setE1] = useState(e0.e1);
  const [e2, setE2] = useState(e0.e2);
  const [r1, setR1] = useState(e0.r1);
  const [r2, setR2] = useState(e0.r2);
  const [shields, setShields] = useState(e0.shields);
  const [es, setEs] = useState(e0.es);
  const [width, setWidth] = useState(320);
  const parsed = parseRadiation(geometry, t1, t2, e1, e2, r1, r2, shields, es);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RadResult>(() => solveRadiation(parseRadiation(e0.geometry, e0.t1, e0.t2, e0.e1, e0.e2, e0.r1, e0.r2, e0.shields, e0.es).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRadiation(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 100 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Radiation between grey surfaces" subtitle="Net radiation exchange by the Stefan–Boltzmann law and the radiation network, for plates, cylinders, spheres and a small body, with radiation shields." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={geometry === e.geometry && t1 === e.t1 && t2 === e.t2 && e1 === e.e1 && e2 === e.e2 && r1 === e.r1 && r2 === e.r2 && shields === e.shields && es === e.es}
                  onPress={() => {
                    setGeometry(e.geometry);
                    setT1(e.t1);
                    setT2(e.t2);
                    setE1(e.e1);
                    setE2(e.e2);
                    setR1(e.r1);
                    setR2(e.r2);
                    setShields(e.shields);
                    setEs(e.es);
                  }}
                  testID={`rd-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {GEOMETRIES.map((g) => (
                <Chip key={g.id} label={g.label} selected={geometry === g.id} onPress={() => setGeometry(g.id)} testID={`rd-geo-${g.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('T1, surface 1 (K)', t1, setT1, 'rd-t1')}
              {field('T2, surface 2 (K)', t2, setT2, 'rd-t2')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Emissivity ε1', e1, setE1, 'rd-e1')}
              {geometry === 'enclosure' ? null : field('Emissivity ε2', e2, setE2, 'rd-e2')}
            </Row>
            {geometry === 'plates' ? (
              <Row wrap gap={space.sm}>
                {field('Shields between (0 to 5)', shields, setShields, 'rd-shields')}
                {field('Shield emissivity εs', es, setEs, 'rd-es')}
              </Row>
            ) : (
              <Row wrap gap={space.sm}>
                {field(geometry === 'enclosure' ? 'Radius of the small sphere (m)' : 'Inner radius r1 (m)', r1, setR1, 'rd-r1')}
                {geometry === 'enclosure' ? null : field('Outer radius r2 (m)', r2, setR2, 'rd-r2')}
              </Row>
            )}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="rd-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The surfaces: ${RAD_GEOMETRY_NAMES[r.input.geometry]}`}</T>
            <View
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Surface 1 at ${k(r.input.t1)}, surface 2 at ${k(r.input.t2)}${r.shieldTemps.length ? `, shields at ${r.shieldTemps.map(k).join(', ')}` : ''}.`}
            >
              <Picture r={r} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="■" label="Surface 1" />
              <LegendItem color={c.secondary} mark="■" label="Surface 2" />
              {r.shieldTemps.length ? <LegendItem color={c.warning} mark="┃" label="Shield" /> : null}
            </Row>
            <T variant="h3">Radiation network</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Resistances in series, each multiplied by A1: ${r.network.map((n) => `${n.label} ${showRadiation(n.value)}`).join('; ')}. Total ${showRadiation(r.rTotal)}.`}>
              <Network r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▭" label="Surface resistance" />
              <LegendItem color={c.accent} mark="▭" label="Space resistance" />
              {r.shieldTemps.length ? <LegendItem color={c.warning} mark="▭" label="Shield" /> : null}
            </Row>
            <T variant="caption" tone="faint" testID="rd-total">
              {`Box widths show each resistance's share of ΣR = ${showRadiation(r.rTotal)}; the biggest box limits the heat flow most.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Eb = σT⁴ with T in kelvin and σ = 5.67×10⁻⁸ W/m²K⁴. Q = (Eb1 − Eb2) ÷ ΣR, with surface resistances (1 − ε) ÷ εA and space resistance 1 ÷ A1F12.'}</T>
            <T variant="small">{'Parallel plates: q = σ(T1⁴ − T2⁴) ÷ (1/ε1 + 1/ε2 − 1). Enclosed surface: divide by 1/ε1 + (A1/A2)(1/ε2 − 1). A small body in a large room: Q = ε1σA1(T1⁴ − T2⁴).'}</T>
            <T variant="small">{'A shield adds two surface resistances and one space resistance; a shiny (low-ε) shield cuts the heat flow sharply. With all emissivities equal, N shields divide q by N + 1.'}</T>
            <T variant="caption" tone="faint">
              {'Grey, diffuse, opaque surfaces at uniform temperatures, seeing only each other (view factor 1 from surface 1) with no gas absorbing in between. Plates are infinite and cylinders long; ends are ignored.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="radiation" />
      </Stack>
    </Screen>
  );
}
