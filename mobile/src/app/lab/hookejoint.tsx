import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { hookePoint, parseHooke, showPlate, solveHooke, type HookeResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Car shaft, 20°', rpm: '500', alpha: '20', theta: '30', inertia: '0.5' },
  { label: 'Steep, 40°', rpm: '500', alpha: '40', theta: '60', inertia: '0.5' },
  { label: 'Gentle, 5°', rpm: '3000', alpha: '5', theta: '45', inertia: '0.5' },
  { label: 'In line', rpm: '500', alpha: '0', theta: '30', inertia: '0.5' },
];

/** The two shafts from the side, and the driven speed over one turn of the driving shaft. */
function Drawing({ r, width }: { r: HookeResult; width: number }) {
  const { c } = useTheme();
  const { rpm, alpha, theta } = r.input;
  const a = (alpha * Math.PI) / 180;
  const [jx, jy] = [width * 0.45, 102];
  // Short enough to stay inside the picture at 45 degrees, on wide screens too.
  const long = Math.min(width * 0.4, 108);
  const [ex, ey] = [jx + long * Math.cos(a), jy - long * Math.sin(a)];
  const mark = (x: number, y: number, angle: number, colour: string) => (
    <G>
      <Circle cx={x} cy={y} r={17} fill={c.card} stroke={colour} strokeWidth={3} />
      <Line x1={x} y1={y} x2={x + 15 * Math.cos((angle * Math.PI) / 180)} y2={y - 15 * Math.sin((angle * Math.PI) / 180)} stroke={colour} strokeWidth={3} />
    </G>
  );
  const [left, top, h] = [44, 160, 130];
  const w = width - left - 10;
  const half = Math.max(0.02, r.maxRatio - 1, 1 - r.minRatio) * 1.15;
  const X = (t: number) => left + (t / 360) * w;
  const Y = (ratio: number) => top + (h / 2) * (1 - (ratio - 1) / half);
  const curve = Array.from({ length: 121 }, (_, i) => i * 3)
    .map((t, i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${Y(hookePoint(rpm, alpha, t).ratio).toFixed(1)}`)
    .join('');
  return (
    <Svg width={width} height={top + h + 38}>
      <Line x1={24} y1={jy} x2={jx} y2={jy} stroke={c.secondary} strokeWidth={9} />
      <Line x1={jx} y1={jy} x2={ex} y2={ey} stroke={c.accent} strokeWidth={9} />
      <Line x1={jx} y1={jy} x2={jx + long} y2={jy} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4 4" />
      <Circle cx={jx} cy={jy} r={11} fill={c.card} stroke={c.text} strokeWidth={3} />
      {mark(24, jy, theta, c.secondary)}
      {mark(ex, ey, r.driven, c.accent)}
      <SvgText x={jx + 26} y={jy + 18} fontSize={12} fill={c.text}>
        {`α = ${showPlate(alpha)}°`}
      </SvgText>
      <SvgText x={6} y={jy + 36} fontSize={12} fill={c.text}>
        {`turned ${showPlate(theta)}°`}
      </SvgText>
      <SvgText x={ey < 50 ? Math.min(ex + 98, width - 2) : Math.min(ex + 36, width - 2)} y={ey < 50 ? ey + 5 : ey - 24} fontSize={12} textAnchor="end" fill={c.text}>
        {`turned ${showPlate(r.driven)}°`}
      </SvgText>

      <Line x1={left} y1={top} x2={left} y2={top + h} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={left} y1={Y(1)} x2={left + w} y2={Y(1)} stroke={c.secondary} strokeWidth={2} strokeDasharray="7 4" />
      <Path d={curve} stroke={c.accent} strokeWidth={3} fill="none" />
      <Line x1={X(theta)} y1={top} x2={X(theta)} y2={top + h} stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 4" />
      <Circle cx={X(theta)} cy={Y(r.ratio)} r={6} fill={c.warning} />
      {(Y(1) - Y(r.maxRatio) < 11 ? [1] : [r.maxRatio, 1, r.minRatio]).map((v) => (
        <SvgText key={v} x={left - 5} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
          {showPlate(Number((v * rpm).toPrecision(v === 1 ? 4 : 3)))}
        </SvgText>
      ))}
      {[0, 90, 180, 270, 360].map((t) => (
        <SvgText key={t} x={X(t)} y={top + h + 16} fontSize={11} textAnchor={t === 360 ? 'end' : 'middle'} fill={c.text}>
          {`${t}°`}
        </SvgText>
      ))}
      <SvgText x={left + w} y={top + h + 32} fontSize={11} textAnchor="end" fill={c.text}>
        turn of the driving shaft; speeds in rev/min
      </SvgText>
    </Svg>
  );
}

export default function HookeJointLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseHooke(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HookeResult>(() => solveHooke(parseHooke(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHooke(parsed.values));
  const r = last;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`hj-${key}`} />
    </View>
  );

  return (
    <Screen title="Universal joint" subtitle="Hooke’s joint lets two shafts meet at an angle, but the second one never turns quite evenly." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`hj-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('rpm', 'Speed (rev/min)')}
              {field('alpha', 'Shaft angle α (°)')}
            </Row>
            <Row gap={space.sm}>
              {field('theta', 'Turned by θ (°)')}
              {field('inertia', 'Inertia (kg·m²)')}
            </Row>
            <T variant="caption" tone="faint">
              θ is 0 when the fork of the driving shaft lies in the plane of both shafts.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hj-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hj-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Two shafts joined at ${showPlate(r.input.alpha)} degrees, and the driven speed over one turn. It is highest at 0 and 180 degrees, ${showPlate(r.maxRatio * r.input.rpm)} rev/min, and lowest at 90 and 270 degrees, ${showPlate(r.minRatio * r.input.rpm)} rev/min. At ${showPlate(r.input.theta)} degrees it is ${showPlate(r.ratio * r.input.rpm)} rev/min.`}
            >
              <Drawing r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="1" label="driving shaft, even speed" />
              <LegendItem color={c.accent} mark="2" label="driven shaft" />
              <LegendItem color={c.warning} mark="●" label="your angle θ" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="hj-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'ω₂/ω₁ = cos α / (1 − cos²θ sin²α)\nfastest ω₁/cos α, slowest ω₁ cos α'}
            </T>
            <T variant="small">Over a whole turn both shafts turn equally far. Only the speed in between swings, and the swing grows roughly with the square of the angle.</T>
            <T variant="small">A second joint cures it: the same angle at both ends, and the two forks of the middle shaft in line. Then the last shaft turns evenly again, and only the middle one swings. Cars with front-wheel drive use constant-velocity joints instead.</T>
            <T variant="caption" tone="faint">
              A rigid joint without play or friction, and a driving shaft that keeps its speed. The torque shown is only what the inertia on the driven side needs, on top of the load.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hookejoint" />
      </Stack>
    </Screen>
  );
}
