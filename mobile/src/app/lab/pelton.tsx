import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parsePelton, peltonHydraulic, showPelton, solvePelton, type PeltonResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const USUAL = { cv: '0.98', ku: '0.46', deflection: '165', k: '0.9', mech: '95' };
const EXAMPLES = [
  { label: 'One jet', head: '400', flow: '0.5', rpm: '600', jets: '1', ...USUAL },
  { label: 'Two jets', head: '400', flow: '1', rpm: '600', jets: '2', ...USUAL },
  { label: 'Too much water', head: '400', flow: '3', rpm: '600', jets: '1', ...USUAL },
  { label: 'Four jets, high head', head: '900', flow: '4', rpm: '750', jets: '4', ...USUAL },
  { label: 'Runs too slowly', head: '400', flow: '0.5', rpm: '600', jets: '1', ...USUAL, ku: '0.25' },
];

/** The wheel with one jet, both to the same scale. */
function Wheel({ r, width }: { r: PeltonResult; width: number }) {
  const { c } = useTheme();
  // The buckets reach about 0.6 jet diameters beyond the circle D.
  const outer = r.runner / 2 + 0.6 * r.jet;
  const scale = 78 / outer;
  const R = (r.runner / 2) * scale;
  const d = Math.max(1.5, r.jet * scale);
  const cx = width / 2 + 30;
  const cy = 92;
  const n = Math.min(60, r.buckets);
  const size = Math.max(2, 0.6 * d);
  return (
    <Svg width={width} height={190}>
      <Rect x={6} y={cy + R - d / 2} width={cx - 6} height={d} fill={c.secondary} fillOpacity={0.55} />
      <Circle cx={cx} cy={cy} r={R} fill={c.cardAlt} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="5,4" />
      {Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n + Math.PI / 2;
        return <Circle key={i} cx={cx + R * Math.cos(a)} cy={cy + R * Math.sin(a)} r={size} fill={c.accent} fillOpacity={0.55} stroke={c.accent} strokeWidth={1} />;
      })}
      <Circle cx={cx} cy={cy} r={5} fill={c.text} />
      <SvgText x={cx} y={cy - 10} fontSize={12} textAnchor="middle" fill={c.text}>
        {`D = ${showPelton(r.runner)} m`}
      </SvgText>
      <SvgText x={6} y={cy + R - d / 2 - 6} fontSize={12} fill={c.text}>
        {`d = ${showPelton(r.jet * 1000)} mm`}
      </SvgText>
    </Svg>
  );
}

/** Hydraulic efficiency against bucket speed ÷ jet speed. */
function Efficiency({ r, width }: { r: PeltonResult; width: number }) {
  const { c } = useTheme();
  const { k, deflection } = r.input;
  const left = 40;
  const right = width - 10;
  const x = (v: number) => left + v * (right - left);
  const y = (v: number) => 128 - v * 110;
  const now = r.u / r.v1;
  return (
    <Svg width={width} height={164}>
      {[0, 0.5, 1].map((v) => (
        <G key={v}>
          <Line x1={left} y1={y(v)} x2={right} y2={y(v)} stroke={c.border} strokeWidth={1} />
          <SvgText x={left - 5} y={y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {`${v * 100}%`}
          </SvgText>
          <SvgText x={x(v)} y={143} fontSize={11} textAnchor={v === 1 ? 'end' : 'middle'} fill={c.text}>
            {String(v)}
          </SvgText>
        </G>
      ))}
      <Polyline points={Array.from({ length: 51 }, (_, i) => `${x(i / 50)},${y(peltonHydraulic(i / 50, k, deflection))}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} />
      <Line x1={x(now)} y1={y(0)} x2={x(now)} y2={y(r.hydraulic)} stroke={c.warning} strokeWidth={2} strokeDasharray="5,4" />
      <Circle cx={x(now)} cy={y(r.hydraulic)} r={6} fill={c.warning} stroke={c.text} strokeWidth={1.5} />
      <SvgText x={(left + right) / 2} y={160} fontSize={11} textAnchor="middle" fill={c.text}>
        bucket speed ÷ jet speed →
      </SvgText>
    </Svg>
  );
}

export default function PeltonLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parsePelton(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solvePelton(parsePelton(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solvePelton(parsed.values));
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={`pw-${key}`} />
    </View>
  );

  return (
    <Screen title="Pelton wheel" subtitle="High head, little water: a jet hits the buckets of a wheel. How large must it be, and what does it give?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={(Object.keys(e) as (keyof typeof e)[]).every((k) => e[k] === f[k])} onPress={() => setF(e)} testID={`pw-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('head', 'Net head H (m)')}
              {field('flow', 'Flow Q (m³/s)')}
            </Row>
            <Row gap={space.sm}>
              {field('rpm', 'Speed N (rpm)')}
              {field('jets', 'Jets')}
            </Row>
            <Row gap={space.sm}>
              {field('cv', 'Nozzle Cv')}
              {field('ku', 'Speed ratio Ku')}
            </Row>
            <Row gap={space.sm}>
              {field('deflection', 'Jet turned (°)')}
              {field('k', 'Bucket k')}
              {field('mech', 'Mech. (%)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.warnings.map((w) => (
              <T key={w} variant="small" tone="danger" testID="pw-warning">
                {w}
              </T>
            ))}
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The wheel and one jet to the same scale. The wheel is ${showPelton(r.ratio)} times as wide as the jet.`}>
              <Wheel r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="→" label="jet" />
              <LegendItem color={c.accent} mark="●" label="buckets" />
            </Row>
            <T variant="small" testID="pw-hydraulic">
              {`Hydraulic efficiency ${(r.hydraulic * 100).toFixed(1)}%. With these buckets the most is ${(r.best * 100).toFixed(1)}%, when they run at half the speed of the jet; now it is ${showPelton(r.u / r.v1)} of it.`}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel="Hydraulic efficiency against bucket speed divided by jet speed: a hill with its top at one half.">
              <Efficiency r={r} width={width} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.working.map((w) => (
              <T key={w} variant="small" testID="pw-working">
                {w}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A Pelton wheel is an impulse turbine. All the pressure becomes speed in the nozzle, and the wheel turns in air. It suits high heads and small flows.</T>
            <T variant="small">The jet is turned by about 165°, not 180°. Otherwise the water would hit the back of the next bucket.</T>
            <T variant="small">Best at half the jet speed. In practice Ku is a little lower, 0.43 to 0.48, because of losses.</T>
            <T variant="small">Keep D/d near 10 to 14. More water needs more jets, not a thicker jet. The power is controlled with a needle in the nozzle, so the jet speed stays the same.</T>
            <T variant="caption" tone="faint">
              Water of 1000 kg/m³, g = 9.81 m/s². H is the net head at the nozzle: losses in the pipe are already taken away. The speed must also suit the generator (3000 ÷ pole pairs at 50 Hz); this is not checked. Bucket shape, strength and part load are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pelton" />
      </Stack>
    </Screen>
  );
}
