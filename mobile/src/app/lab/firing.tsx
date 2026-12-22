import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { FIRING_CIRCUITS, firingWave, parseFiring, showFiring, solveFiring, type FiringCircuit, type FiringLoad, type FiringResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; circuit: FiringCircuit; load: FiringLoad; vrms: string; alpha: string; r: string }[] = [
  { label: 'Full bridge, 60°', circuit: 'full', load: 'l', vrms: '230', alpha: '60', r: '10' },
  { label: 'Resistor, 60°', circuit: 'full', load: 'r', vrms: '230', alpha: '60', r: '10' },
  { label: 'Inverting, 120°', circuit: 'full', load: 'l', vrms: '230', alpha: '120', r: '10' },
  { label: 'One thyristor, 45°', circuit: 'half', load: 'r', vrms: '120', alpha: '45', r: '20' },
];

/** The supply and the output over one cycle, with the average as a dashed line. */
function Waves({ r, width }: { r: FiringResult; width: number }) {
  const { c } = useTheme();
  const [left, right, mid, amp] = [6, width - 6, 104, 78];
  const X = (deg: number) => left + (deg / 360) * (right - left);
  const Y = (v: number) => mid - (v / r.vm) * amp;
  const sine = Array.from({ length: 121 }, (_, i) => `${X(i * 3)},${Y(r.vm * Math.sin((i * Math.PI) / 60))}`).join(' ');
  const firings = r.input.circuit === 'half' ? [r.input.alpha] : [r.input.alpha, r.input.alpha + 180];
  return (
    <Svg width={width} height={226}>
      <Polyline points={sine} fill="none" stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4 4" />
      {r.pieces
        .filter(([a, b]) => b > a)
        .map(([a, b]) => {
          const n = Math.max(2, Math.ceil((b - a) / 3));
          const pts = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n).map((d, i) => `${X(d)},${Y(i === n ? firingWave(r, d - 1e-6) : firingWave(r, d))}`);
          return (
            <G key={a}>
              <Polygon points={[`${X(a)},${mid}`, ...pts, `${X(b)},${mid}`].join(' ')} fill={c.accent} fillOpacity={0.2} />
              <Polyline points={pts.join(' ')} fill="none" stroke={c.accent} strokeWidth={3} />
            </G>
          );
        })}
      <Line x1={left} y1={mid} x2={right} y2={mid} stroke={c.text} strokeWidth={1} />
      <Line x1={left} y1={Y(r.vdc)} x2={right} y2={Y(r.vdc)} stroke={c.warning} strokeWidth={2.5} strokeDasharray="8 4" />
      {firings.map((d) => (
        <G key={d}>
          <Line x1={X(d)} y1={mid - 7} x2={X(d)} y2={196} stroke={c.danger} strokeWidth={2} />
          <SvgText x={X(d)} y={222} fontSize={12} fontWeight="700" fill={c.text} textAnchor={d < 20 ? 'start' : d > 340 ? 'end' : 'middle'}>
            {`${showFiring(d)}°`}
          </SvgText>
        </G>
      ))}
      <SvgText x={right} y={13} fontSize={12} fontWeight="700" fill={c.text} textAnchor="end">
        {`average ${showFiring(r.vdc)} V`}
      </SvgText>
      <SvgText x={left} y={13} fontSize={12} fill={c.text}>
        {`peak ${showFiring(r.vm)} V`}
      </SvgText>
    </Svg>
  );
}

export default function FiringLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseFiring(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FiringResult>(() => solveFiring(parseFiring(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFiring(parsed.values));
  const r = last;

  return (
    <Screen title="Controlled rectifiers" subtitle="Delay the firing of a thyristor and the DC voltage falls. See by how much." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`fa-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Circuit</T>
            <Row wrap gap={space.xs}>
              {FIRING_CIRCUITS.map((x) => (
                <Chip key={x.id} label={x.name} selected={f.circuit === x.id} onPress={() => setF({ ...f, circuit: x.id, load: x.id === 'half' ? 'r' : f.load })} testID={`fa-circuit-${x.id}`} />
              ))}
            </Row>
            <T variant="smallStrong">Load</T>
            <Row wrap gap={space.xs}>
              <Chip label="Resistor" selected={f.load === 'r'} onPress={() => setF({ ...f, load: 'r' })} testID="fa-load-r" />
              <Chip label="Large inductor, steady current" selected={f.load === 'l'} onPress={() => setF({ ...f, load: 'l' })} testID="fa-load-l" />
            </Row>
            <Input label="Firing angle α (degrees)" value={f.alpha} onChangeText={(alpha) => setF({ ...f, alpha })} keyboardType="decimal-pad" testID="fa-alpha" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Supply (V RMS)" value={f.vrms} onChangeText={(vrms) => setF({ ...f, vrms })} keyboardType="decimal-pad" testID="fa-vrms" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Load R (Ω)" value={f.r} onChangeText={(x) => setF({ ...f, r: x })} keyboardType="decimal-pad" testID="fa-r" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fa-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fa-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`One cycle of the supply, peak ${showFiring(r.vm)} V, and the output, which follows it ${r.pieces.filter(([a, b]) => b > a).map(([a, b, sign]) => `from ${showFiring(a)} to ${showFiring(b)} degrees${sign < 0 ? ' turned over' : ''}`).join(', ')}. Average ${showFiring(r.vdc)} V.`}
            >
              <Waves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="∿" label="output voltage" />
              <LegendItem color={c.warning} mark="┅" label="its average" />
              <LegendItem color={c.danger} mark="|" label="thyristors fired" />
            </Row>
            <T variant="small">The thin dashed curve is the supply.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="fa-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'half-wave, R:   Vm(1 + cos α)/2π\nsemi, or full with R:\n                Vm(1 + cos α)/π\nfull, steady I: 2Vm·cos α/π'}
            </T>
            <T variant="small">A thyristor starts to conduct when it is fired while forward biased. It stops only when its current falls to zero. With a resistor that happens at 180°; a large inductor keeps the current going, so the output turns negative until the other pair is fired.</T>
            <T variant="small">Diodes in the semi-converter let the current circle through the bridge instead, so its output never goes below zero.</T>
            <T variant="caption" tone="faint">
              Ideal devices, no supply inductance, so no overlap angle. In practice α stays below about 165° when inverting, to leave time for the thyristors to turn off. Loads with some inductance, where the current stops part of the time, are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="firing" />
      </Stack>
    </Screen>
  );
}
