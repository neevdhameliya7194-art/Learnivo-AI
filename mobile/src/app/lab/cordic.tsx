import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { cordicNum, parseCordic, solveCordic, type CordicResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'cos and sin 30°', mode: 'rotate', angle: '30', x: '3', y: '4', steps: '8' },
  { label: '−70°', mode: 'rotate', angle: '-70', x: '3', y: '4', steps: '6' },
  { label: 'Vector (3, 4)', mode: 'vector', angle: '30', x: '3', y: '4', steps: '10' },
  { label: 'Only 3 steps', mode: 'rotate', angle: '30', x: '3', y: '4', steps: '3' },
];
const MODES = [
  { id: 'rotate', label: 'Angle → cos, sin' },
  { id: 'vector', label: 'Vector → length, angle' },
];

/** The right half of the plane with the vector after each step up to `at`. */
function Turns({ r, at, width }: { r: CordicResult; at: number; width: number }) {
  const { c } = useTheme();
  const rotate = r.input.mode === 'rotate';
  const size = Math.min(150, width * 0.42);
  const [ox, oy, height] = [Math.max(46, width / 2 - size / 2), size + 24, 2 * size + 48];
  const full = Math.max(...r.rows.map((p) => Math.hypot(p.x, p.y)));
  const px = (x: number) => ox + (x / full) * size;
  const py = (y: number) => oy - (y / full) * size;
  const goal = rotate ? (r.input.angle * Math.PI) / 180 : 0;
  const now = r.rows[at]!;
  const tip = Math.hypot(now.x, now.y) || 1;
  const ring = rotate ? size / full : size;
  return (
    <Svg width={width} height={height}>
      <Path d={`M${ox},${oy - ring}A${ring},${ring} 0 0 1 ${ox},${oy + ring}`} fill="none" stroke={c.border} strokeWidth={1.5} />
      <Line x1={ox - 30} y1={oy} x2={ox + size + 26} y2={oy} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={ox} y1={8} x2={ox} y2={height - 8} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={ox + size + 32} y={oy + 4} fontSize={12} fill={c.text}>
        x
      </SvgText>
      <SvgText x={ox - 14} y={18} fontSize={12} fill={c.text}>
        y
      </SvgText>
      <Line x1={ox} y1={oy} x2={ox + Math.cos(goal) * (size + 14)} y2={oy - Math.sin(goal) * (size + 14)} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
      {r.rows.slice(0, at).map((p, i) => (
        <Line key={i} x1={ox} y1={oy} x2={px(p.x)} y2={py(p.y)} stroke={c.secondary} strokeWidth={1.5} strokeOpacity={0.65} />
      ))}
      {r.rows.slice(0, at).map((p, i) => (
        <Circle key={`t${i}`} cx={px(p.x)} cy={py(p.y)} r={3} fill={c.secondary} />
      ))}
      <Line x1={ox} y1={oy} x2={px(now.x)} y2={py(now.y)} stroke={c.accent} strokeWidth={3.5} />
      <Circle cx={px(now.x)} cy={py(now.y)} r={5} fill={c.accent} />
      <SvgText x={px(now.x) + (now.x / tip) * 12 + 2} y={py(now.y) - (now.y / tip) * 12 + 4} fontSize={12} fontWeight="700" fill={c.text}>
        {now.i < 0 ? 'start' : `i=${now.i}`}
      </SvgText>
    </Svg>
  );
}

export default function CordicLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseCordic(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CordicResult>(() => solveCordic(parseCordic(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCordic(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const field = (key: 'angle' | 'x' | 'y' | 'steps', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`cd-${key}`} />
    </View>
  );

  return (
    <Screen title="CORDIC" subtitle="Sine and cosine from shifts and additions." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`cd-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODES.map((x) => (
                <Chip key={x.id} label={x.label} selected={f.mode === x.id} onPress={() => setF({ ...f, mode: x.id })} testID={`cd-mode-${x.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {f.mode === 'rotate' ? field('angle', 'Angle (°)') : field('x', 'x')}
              {f.mode === 'rotate' ? null : field('y', 'y')}
              {field('steps', 'Steps (1 to 16)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The vector now points at ${cordicNum((Math.atan2(row.y, row.x) * 180) / Math.PI)} degrees. It should reach ${r.input.mode === 'rotate' ? `${cordicNum(r.input.angle)} degrees` : 'the x-axis'}.`}
            >
              <Turns r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="→" label="vector now" />
              <LegendItem color={c.secondary} mark="·" label="earlier steps" />
              <LegendItem color={c.warning} mark="- -" label={r.input.mode === 'rotate' ? 'angle to reach' : 'x-axis, the goal'} />
            </Row>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">All steps</T>
            <MonoTable
              label="Shift, turn, x, y and z after every step"
              testID="cd-table"
              header={['i', 'turn °', 'x', 'y', 'z °']}
              rows={r.rows.map((p) => [p.i < 0 ? 'start' : String(p.i), p.d === 0 ? '' : `${p.d > 0 ? '+' : '−'}${cordicNum(p.turn)}`, cordicNum(p.x), cordicNum(p.y), cordicNum(p.z)])}
            />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cd-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'x′ = x − d·y·2⁻ⁱ\ny′ = y + d·x·2⁻ⁱ\nz′ = z − d·atan(2⁻ⁱ)'}
            </T>
            <T variant="small">Multiplying by 2⁻ⁱ is a shift to the right by i bits, so no multiplier is needed. The angles atan(2⁻ⁱ) sit in a small table.</T>
            <T variant="small">The direction may change, but every step always happens. That makes the stretch the same for every angle: K is close to 0.6073 after a few steps.</T>
            <T variant="small">Each step halves the last turn, roughly, so each one adds about one correct bit.</T>
            <T variant="caption" tone="faint">
              The lab calculates with full precision and shows 6 decimals. Real hardware has a fixed number of bits, so shifting also drops small parts, which adds a further error. Angles beyond ±90° and vectors on the left side need a first step that is not shown.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cordic" />
      </Stack>
    </Screen>
  );
}
