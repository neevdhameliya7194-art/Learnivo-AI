import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseVenturi, showVenturi, solveVenturi, type MeterKind, type VenturiResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: MeterKind; d1: string; d2: string; cd: string; x: string; sm: string; s: string }[] = [
  { label: 'Venturi 200 × 100, water', kind: 'venturi', d1: '200', d2: '100', cd: '0.98', x: '20', sm: '13.6', s: '1' },
  { label: 'Venturi 300 × 150, oil', kind: 'venturi', d1: '300', d2: '150', cd: '0.98', x: '20', sm: '13.6', s: '0.9' },
  { label: 'Orifice 150 × 75', kind: 'orifice', d1: '150', d2: '75', cd: '0.62', x: '30', sm: '13.6', s: '1' },
  { label: 'Inverted U-tube, oil 0.8', kind: 'venturi', d1: '100', d2: '50', cd: '0.97', x: '25', sm: '0.8', s: '1' },
];

/** Side view of the meter with the two pressure tappings and the manometer reading. */
function Meter({ r, width }: { r: VenturiResult; width: number }) {
  const { c } = useTheme();
  const { kind, x } = r.input;
  const cy = 56;
  const R = 34;
  const rr = R * r.beta;
  const L = 12;
  const W = width - 12;
  const t1 = L + W * 0.18;
  const t2 = L + W * (kind === 'venturi' ? 0.42 : 0.5);
  const venturi = `M${L},${cy - R} L${L + W * 0.25},${cy - R} L${L + W * 0.38},${cy - rr} L${L + W * 0.46},${cy - rr} L${L + W * 0.82},${cy - R} L${L + W},${cy - R}`;
  const mirror = venturi.replace(/,([\d.]+)/g, (_, y: string) => `,${(2 * cy - Number(y)).toFixed(2)}`);
  const plateX = L + W * 0.47;
  const tubeTop = cy + R;
  const bottom = 190;
  const gap = Math.max(18, t2 - t1);
  // Reading drawn to a fixed scale, capped so it fits.
  const shown = Math.min(60, Math.max(4, x * 1.5));
  const heavy = r.input.sm > r.input.s;
  const leftLevel = heavy ? bottom - 30 - shown / 2 : bottom - 30 + shown / 2;
  const rightLevel = heavy ? bottom - 30 + shown / 2 : bottom - 30 - shown / 2;
  return (
    <Svg width={width} height={bottom + 22}>
      {kind === 'venturi' ? (
        <G>
          <Path d={venturi} fill="none" stroke={c.text} strokeWidth={2} />
          <Path d={mirror} fill="none" stroke={c.text} strokeWidth={2} />
        </G>
      ) : (
        <G>
          <Line x1={L} y1={cy - R} x2={L + W} y2={cy - R} stroke={c.text} strokeWidth={2} />
          <Line x1={L} y1={cy + R} x2={L + W} y2={cy + R} stroke={c.text} strokeWidth={2} />
          <Rect x={plateX - 3} y={cy - R} width={6} height={R - rr} fill={c.text} />
          <Rect x={plateX - 3} y={cy + rr} width={6} height={R - rr} fill={c.text} />
        </G>
      )}
      <Line x1={L + 4} y1={cy} x2={L + W - 4} y2={cy} stroke={c.accent} strokeWidth={2} strokeDasharray="6 4" />
      <SvgText x={t1} y={cy - R - 6} fontSize={10} textAnchor="middle" fill={c.text}>
        {`V₁ ${showVenturi(r.v1)} m/s`}
      </SvgText>
      <SvgText x={t2 + 4} y={cy - R - 6} fontSize={10} textAnchor="start" fill={c.text}>
        {`V₂ ${showVenturi(r.v2)} m/s`}
      </SvgText>
      {/* Manometer: two limbs joined at the bottom. */}
      <Line x1={t1} y1={tubeTop} x2={t1} y2={bottom} stroke={c.text} strokeWidth={1.5} />
      <Line x1={t1 + gap} y1={kind === 'venturi' ? cy + rr : tubeTop} x2={t1 + gap} y2={bottom} stroke={c.text} strokeWidth={1.5} />
      <Line x1={t1} y1={bottom} x2={t1 + gap} y2={bottom} stroke={c.text} strokeWidth={1.5} />
      <Rect x={t1 - 3} y={leftLevel} width={6} height={bottom - leftLevel} fill={c.secondary} fillOpacity={0.6} />
      <Rect x={t1 + gap - 3} y={rightLevel} width={6} height={bottom - rightLevel} fill={c.secondary} fillOpacity={0.6} />
      <Line x1={t1 + gap + 10} y1={leftLevel} x2={t1 + gap + 10} y2={rightLevel} stroke={c.warning} strokeWidth={2} />
      <SvgText x={t1 + gap + 16} y={(leftLevel + rightLevel) / 2 + 4} fontSize={10} fontWeight="700" fill={c.text}>
        {`x = ${showVenturi(x)} cm`}
      </SvgText>
      <SvgText x={width / 2} y={bottom + 16} fontSize={10} textAnchor="middle" fill={c.text}>
        {`Q = ${showVenturi(r.q * 1000)} L/s   h = ${showVenturi(r.h)} m   Δp = ${showVenturi(r.dp)} kPa`}
      </SvgText>
    </Svg>
  );
}

export default function VenturiLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<MeterKind>(e0.kind);
  const [d1, setD1] = useState(e0.d1);
  const [d2, setD2] = useState(e0.d2);
  const [cd, setCd] = useState(e0.cd);
  const [x, setX] = useState(e0.x);
  const [sm, setSm] = useState(e0.sm);
  const [s, setS] = useState(e0.s);
  const [width, setWidth] = useState(320);
  const parsed = parseVenturi(kind, d1, d2, cd, x, sm, s);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VenturiResult>(() => solveVenturi(parseVenturi(e0.kind, e0.d1, e0.d2, e0.cd, e0.x, e0.sm, e0.s).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveVenturi(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Venturi and orifice meters" subtitle="Discharge from a differential manometer reading: head difference, theoretical and actual flow, and the velocities." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && d1 === e.d1 && d2 === e.d2 && cd === e.cd && x === e.x && sm === e.sm && s === e.s}
                  onPress={() => {
                    setKind(e.kind);
                    setD1(e.d1);
                    setD2(e.d2);
                    setCd(e.cd);
                    setX(e.x);
                    setSm(e.sm);
                    setS(e.s);
                  }}
                  testID={`vm-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Venturi meter" selected={kind === 'venturi'} onPress={() => setKind('venturi')} testID="vm-kind-venturi" />
              <Chip label="Orifice meter" selected={kind === 'orifice'} onPress={() => setKind('orifice')} testID="vm-kind-orifice" />
            </Row>
            <Row wrap gap={space.sm}>
              {field('Pipe diameter D (mm)', d1, setD1, 'vm-d1')}
              {field(kind === 'venturi' ? 'Throat diameter d (mm)' : 'Orifice diameter d (mm)', d2, setD2, 'vm-d2')}
              {field('Coefficient of discharge C_d', cd, setCd, 'vm-cd')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Manometer reading x (cm)', x, setX, 'vm-x')}
              {field('Manometer liquid S_m', sm, setSm, 'vm-sm')}
              {field('Flowing liquid S', s, setS, 'vm-s')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="vm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="vm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="vm-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The meter</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.kind === 'venturi' ? 'Venturi' : 'Orifice'} meter, diameter ratio ${showVenturi(r.beta)}. Manometer reading ${showVenturi(r.input.x)} centimetres. Velocity ${showVenturi(r.v1)} metres per second in the pipe and ${showVenturi(r.v2)} at the ${r.input.kind === 'venturi' ? 'throat' : 'orifice'}.`}
            >
              <Meter r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="┄" label="Flow" />
              <LegendItem color={c.secondary} mark="▮" label="Manometer liquid" />
              <LegendItem color={c.warning} mark="┃" label="Reading x" />
            </Row>
            <T variant="caption" tone="faint">
              The manometer is drawn to show which limb is higher, not to scale.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'h = x (S_m ÷ S − 1) for a heavier manometer liquid, h = x (1 − S_m ÷ S) for a lighter one in an inverted U-tube. The reading does not depend on how high the manometer sits.'}</T>
            <T variant="small">{'Q = C_d a₁ a₂ √(2gh) ÷ √(a₁² − a₂²). A venturi loses little energy (C_d ≈ 0.96–0.99); an orifice plate is cheap but loses much more (C_d ≈ 0.6–0.65).'}</T>
            <T variant="caption" tone="faint">
              {'Steady incompressible flow in a horizontal or inclined meter with the manometer across the two tappings, g = 9.81 m/s², water density 1000 kg/m³. C_d is given, not predicted from the Reynolds number.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="venturi" />
      </Stack>
    </Screen>
  );
}
