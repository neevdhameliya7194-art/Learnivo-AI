import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';
import { parseGears, showGears, solveGears, type GearsResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Compound reduction', pairs: '20-60, 15-45', speed: '1500', torque: '10', eta: '100' },
  { label: 'With an idler', pairs: '20-40, 40-60', speed: '900', torque: '5', eta: '100' },
  { label: 'Three stages, 98% each', pairs: '18-54, 20-50, 24-48', speed: '1440', torque: '12', eta: '98' },
];

/** Gears drawn to scale by tooth count (same module), side by side along the train. */
function Train({ r, width }: { r: GearsResult; width: number }) {
  const { c } = useTheme();
  const pairs = r.input.pairs;
  const rad = (t: number) => t / 2;
  // Shaft centres in tooth units: each mesh puts the next shaft r_driver + r_driven further on.
  const xs = [rad(Math.max(pairs[0]![0], 0))];
  pairs.forEach(([a, b], i) => xs.push(xs[i]! + rad(a) + rad(b)));
  const biggest = Math.max(...pairs.flat());
  const left = xs[0]! - rad(pairs[0]![0]);
  const right = xs.at(-1)! + rad(pairs.at(-1)![1]);
  const scale = Math.min((width - 16) / (right - left), 150 / biggest);
  const X = (u: number) => 8 + (u - left) * scale + ((width - 16) - (right - left) * scale) / 2;
  const cy = 12 + rad(biggest) * scale;
  const h = cy + rad(biggest) * scale + 46;
  const colors = [c.accent, c.secondary];
  const drawn: { x: number; t: number; color: string }[] = [];
  pairs.forEach(([a, b], i) => {
    const color = colors[i % 2]!;
    drawn.push({ x: xs[i]!, t: a, color }, { x: xs[i + 1]!, t: b, color });
  });
  // Bigger gears first so smaller ones on the same shaft stay visible on top.
  drawn.sort((p, q) => q.t - p.t);
  return (
    <Svg width={width} height={h}>
      {drawn.map((g, i) => (
        <G key={i}>
          <Circle cx={X(g.x)} cy={cy} r={rad(g.t) * scale} fill={g.color} fillOpacity={0.16} stroke={g.color} strokeWidth={2} strokeDasharray="3 2" />
        </G>
      ))}
      {r.shafts.map((s, i) => {
        const gears = s.gears.filter((t): t is number => t !== null);
        const small = Math.min(...gears);
        const big = Math.max(...gears);
        return (
          <G key={s.index}>
            <Circle cx={X(xs[i]!)} cy={cy} r={3.5} fill={c.text} />
            <SvgText x={X(xs[i]!)} y={cy - 7} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(small)}
            </SvgText>
            {big !== small ? (
              <SvgText x={X(xs[i]!)} y={cy - rad(big) * scale + 12} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                {String(big)}
              </SvgText>
            ) : null}
            <SvgText x={X(xs[i]!)} y={h - 26} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`S${s.index}`}
            </SvgText>
            <SvgText x={X(xs[i]!)} y={h - 13} fontSize={10} textAnchor="middle" fill={c.text}>
              {`${showGears(s.speed)} ${s.dir === 1 ? '↻' : '↺'}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function GearsLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [pairs, setPairs] = useState(e0.pairs);
  const [speed, setSpeed] = useState(e0.speed);
  const [torque, setTorque] = useState(e0.torque);
  const [eta, setEta] = useState(e0.eta);
  const [width, setWidth] = useState(320);
  const parsed = parseGears(pairs, speed, torque, eta);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GearsResult>(() => solveGears(parseGears(e0.pairs, e0.speed, e0.torque, e0.eta).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGears(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 96 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Gear trains" subtitle="Simple and compound spur gear trains: train value, speed and direction of every shaft, torque and power." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={pairs === e.pairs && speed === e.speed && torque === e.torque && eta === e.eta}
                  onPress={() => {
                    setPairs(e.pairs);
                    setSpeed(e.speed);
                    setTorque(e.torque);
                    setEta(e.eta);
                  }}
                  testID={`gt-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Meshing pairs, driver-driven teeth (each driven gear shares a shaft with the next driver)" value={pairs} onChangeText={setPairs} autoCorrect={false} testID="gt-pairs" />
            <Row wrap gap={space.sm}>
              {field('Input speed (rpm)', speed, setSpeed, 'gt-speed')}
              {field('Input torque (N·m)', torque, setTorque, 'gt-torque')}
              {field('Efficiency per mesh %', eta, setEta, 'gt-eta')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="gt-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The train</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.shafts.length} shafts. ${r.shafts.map((s) => `Shaft ${s.index}: ${showGears(s.speed)} rpm ${s.dir === 1 ? 'clockwise' : 'anticlockwise'}`).join('. ')}.`}
            >
              <Train r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="◯" label="Meshes 1, 3, 5" />
              <LegendItem color={c.secondary} mark="◯" label="Meshes 2, 4" />
              <LegendItem color={c.text} mark="↻" label="Clockwise, rpm" />
            </Row>
            <T variant="caption" tone="faint">
              Circles are pitch circles drawn to scale by tooth count. Gears on one shaft turn together.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every shaft</T>
            <MonoTable
              label="Speed, direction and torque of every shaft"
              header={['Shaft', 'Gears', 'rpm', 'Turns', 'N·m']}
              rows={r.shafts.map((s) => [`S${s.index}`, s.gears.filter((t) => t !== null).join(' + '), showGears(s.speed), s.dir === 1 ? 'cw' : 'acw', showGears(s.torque)])}
              testID="gt-shafts"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'For each mesh N_driver × T_driver = N_driven × T_driven. Train value = product of driver teeth ÷ product of driven teeth.'}</T>
            <T variant="small">{'Every external mesh reverses the direction. An idler (one gear that is both driven and driver) changes the direction only; compound gears on one shaft multiply the ratio.'}</T>
            <T variant="caption" tone="faint">
              {'External spur gears with the same module, a fixed efficiency per mesh and no shaft or bearing losses. Internal gears and epicyclic (planetary) trains are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="gears" />
      </Stack>
    </Screen>
  );
}
