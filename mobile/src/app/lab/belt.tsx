import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseBelt, showBelt, solveBelt, type BeltKind, type BeltResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; kind: BeltKind; d1: string; d2: string; c: string; n1: string; slip: string; mu: string; tmax: string; m: string };
const EXAMPLES: Ex[] = [
  { label: 'Crossed 450 / 200', kind: 'cross', d1: '450', d2: '200', c: '1950', n1: '200', slip: '0', mu: '0.3', tmax: '2000', m: '0' },
  { label: 'Open, slip and mass', kind: 'open', d1: '200', d2: '600', c: '1200', n1: '1440', slip: '3', mu: '0.35', tmax: '2500', m: '0.8' },
  { label: 'Equal pulleys', kind: 'open', d1: '300', d2: '300', c: '1000', n1: '600', slip: '0', mu: '0.25', tmax: '1500', m: '0' },
];

/** Both pulleys to scale with the belt's straight spans and the arcs it wraps. */
function Drive({ r, width }: { r: BeltResult; width: number }) {
  const { c } = useTheme();
  const { kind, d1, d2 } = r.input;
  const r1 = d1 / 2;
  const r2 = d2 / 2;
  const x = r.input.c;
  const spanW = r1 + x + r2;
  const scale = Math.min((width - 24) / spanW, 70 / Math.max(r1, r2));
  const ox = (width - spanW * scale) / 2 + r1 * scale;
  const cy = 12 + Math.max(r1, r2) * scale;
  const h = cy + Math.max(r1, r2) * scale + 40;
  const R1 = r1 * scale;
  const R2 = r2 * scale;
  const X2 = ox + x * scale;
  const k = kind === 'open' ? r1 - r2 : r1 + r2;
  const a = Math.acos(k / x);
  const sgn = kind === 'open' ? 1 : -1;
  // Tangent points in screen coordinates (y down): upper span uses the normal (cos a, −sin a).
  const up1 = [ox + R1 * Math.cos(a), cy - R1 * Math.sin(a)];
  const lo1 = [ox + R1 * Math.cos(a), cy + R1 * Math.sin(a)];
  const up2 = [X2 + sgn * R2 * Math.cos(a), cy - sgn * R2 * Math.sin(a)];
  const lo2 = [X2 + sgn * R2 * Math.cos(a), cy + sgn * R2 * Math.sin(a)];
  const wrap1 = 2 * Math.PI - 2 * a;
  const wrap2 = kind === 'open' ? 2 * a : 2 * Math.PI - 2 * a;
  // Pulley 1: from the upper point round the left side to the lower point (anticlockwise on screen).
  const arc1 = `M${up1[0]},${up1[1]} A${R1},${R1} 0 ${wrap1 > Math.PI ? 1 : 0} 0 ${lo1[0]},${lo1[1]}`;
  const arc2 = kind === 'open' ? `M${up2[0]},${up2[1]} A${R2},${R2} 0 ${wrap2 > Math.PI ? 1 : 0} 1 ${lo2[0]},${lo2[1]}` : `M${lo2[0]},${lo2[1]} A${R2},${R2} 0 ${wrap2 > Math.PI ? 1 : 0} 1 ${up2[0]},${up2[1]}`;
  const belt = c.accent;
  // Labels stay inside the drawing even when a small pulley sits at the edge.
  const lx1 = Math.max(ox, 58);
  const lx2 = Math.min(X2, width - 58);
  return (
    <Svg width={width} height={h}>
      <Circle cx={ox} cy={cy} r={R1} fill={c.secondary} fillOpacity={0.12} stroke={c.text} strokeWidth={1} />
      <Circle cx={X2} cy={cy} r={R2} fill={c.secondary} fillOpacity={0.12} stroke={c.text} strokeWidth={1} />
      <Circle cx={ox} cy={cy} r={3} fill={c.text} />
      <Circle cx={X2} cy={cy} r={3} fill={c.text} />
      <G>
        <Line x1={up1[0]} y1={up1[1]} x2={up2[0]} y2={up2[1]} stroke={belt} strokeWidth={3} />
        <Line x1={lo1[0]} y1={lo1[1]} x2={lo2[0]} y2={lo2[1]} stroke={belt} strokeWidth={3} />
        <Path d={arc1} fill="none" stroke={belt} strokeWidth={3} />
        <Path d={arc2} fill="none" stroke={belt} strokeWidth={3} />
      </G>
      <SvgText x={lx1} y={h - 22} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`Driver ${showBelt(d1)} mm`}
      </SvgText>
      <SvgText x={lx1} y={h - 9} fontSize={10} textAnchor="middle" fill={c.text}>
        {`${showBelt(r.input.n1)} rpm, θ ${showBelt((wrap1 * 180) / Math.PI)}°`}
      </SvgText>
      <SvgText x={lx2} y={h - 22} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`Driven ${showBelt(d2)} mm`}
      </SvgText>
      <SvgText x={lx2} y={h - 9} fontSize={10} textAnchor="middle" fill={c.text}>
        {`${showBelt(r.n2)} rpm, θ ${showBelt((wrap2 * 180) / Math.PI)}°`}
      </SvgText>
    </Svg>
  );
}

export default function BeltLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseBelt(v.kind, v.d1, v.d2, v.c, v.n1, v.slip, v.mu, v.tmax, v.m);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BeltResult>(() => solveBelt(parseBelt(e0.kind, e0.d1, e0.d2, e0.c, e0.n1, e0.slip, e0.mu, e0.tmax, e0.m).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBelt(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Belt drives" subtitle="Open and crossed flat belts: driven speed with slip, belt length, angle of contact, tensions and the power transmitted." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`bt-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Open belt" selected={v.kind === 'open'} onPress={() => setV((o) => ({ ...o, kind: 'open' }))} testID="bt-kind-open" />
              <Chip label="Crossed belt" selected={v.kind === 'cross'} onPress={() => setV((o) => ({ ...o, kind: 'cross' }))} testID="bt-kind-cross" />
            </Row>
            <Row wrap gap={space.sm}>
              {field('Driver diameter d1 (mm)', 'd1', 'bt-d1')}
              {field('Driven diameter d2 (mm)', 'd2', 'bt-d2')}
              {field('Centre distance x (mm)', 'c', 'bt-c')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Driver speed N1 (rpm)', 'n1', 'bt-n1')}
              {field('Slip %', 'slip', 'bt-slip')}
              {field('Friction μ', 'mu', 'bt-mu')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Largest tension (N)', 'tmax', 'bt-tmax')}
              {field('Belt mass (kg/m), 0 to ignore', 'm', 'bt-m')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="bt-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The drive</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.kind === 'open' ? 'Open' : 'Crossed'} belt. Driver ${showBelt(r.input.d1)} millimetres at ${showBelt(r.input.n1)} rpm, driven ${showBelt(r.input.d2)} millimetres at ${showBelt(r.n2)} rpm. Belt length ${showBelt(r.length)} metres.`}
            >
              <Drive r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Belt and its arcs of contact" />
              <LegendItem color={c.secondary} mark="◯" label="Pulley (to scale)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Open belt: θ = 180° − 2φ on the smaller pulley, sin φ = (r1 − r2)/x. Crossed belt: θ = 180° + 2φ on both, sin φ = (r1 + r2)/x, and the length depends only on r1 + r2.'}</T>
            <T variant="small">{'T1/T2 = e^(μθ) with θ in radians on the pulley that slips first. P = (T1 − T2)v. With centrifugal tension Tc = mv², the most power is at Tc = Tmax/3.'}</T>
            <T variant="caption" tone="faint">
              {'Flat belts of negligible thickness on parallel shafts, the same μ on both pulleys and slip given as a total percentage. V-belts, belt creep and initial tension are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="belt" />
      </Stack>
    </Screen>
  );
}
