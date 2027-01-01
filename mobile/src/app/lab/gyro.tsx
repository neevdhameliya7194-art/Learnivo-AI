import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { GYRO_EXAMPLES, GYRO_MOVES, fmtGyro, gyroCoupleText, gyroForceText, parseGyro, solveGyro, type GyroMove, type GyroResult, type GyroSpin, type GyroVec } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { mass: string; k: string; rpm: string; rate: string; span: string; spin: GyroSpin; move: GyroMove };

const W = 300;

/** Seen from the right side: forward is to the right, up is up, left goes away from the viewer. */
const project = (v: GyroVec, len: number): [number, number] => [(v[0] + 0.55 * v[1]) * len, (-v[2] - 0.45 * v[1]) * len];

function Arrow({ x, y, dx, dy, color, width, dash }: { x: number; y: number; dx: number; dy: number; color: string; width: number; dash?: string }) {
  const n = Math.hypot(dx, dy) || 1;
  const [ux, uy] = [dx / n, dy / n];
  const [tx, ty] = [x + dx, y + dy];
  return (
    <G>
      <Line x1={x} y1={y} x2={tx - ux * 8} y2={ty - uy * 8} stroke={color} strokeWidth={width} strokeDasharray={dash} />
      <Polygon points={`${tx},${ty} ${tx - ux * 11 - uy * 5},${ty - uy * 11 + ux * 5} ${tx - ux * 11 + uy * 5},${ty - uy * 11 - ux * 5}`} fill={color} />
    </G>
  );
}

/** The three axis vectors at right angles, on a rotor disc. */
function AxesPicture({ r }: { r: GyroResult }) {
  const { c } = useTheme();
  const [ox, oy] = [W / 2, 105];
  const arrows: { v: GyroVec; color: string; mark: string; dash?: string }[] = [
    { v: r.spinAxis, color: c.accent, mark: 'spin' },
    { v: r.turnAxis, color: c.secondary, mark: 'turn', dash: '6 4' },
    { v: r.reaction, color: c.warning, mark: 'reaction' },
  ];
  return (
    <Svg width={W} height={210}>
      <G>
        <Path d={`M ${ox} ${oy - 44} a 13 44 0 1 0 0.1 0`} fill={c.accent} fillOpacity={0.12} stroke={c.textMuted} strokeWidth={1.5} />
        <SvgText x={W - 4} y={oy + 34} fontSize={11} textAnchor="end" fill={c.textMuted}>
          front →
        </SvgText>
        <SvgText x={4} y={oy + 34} fontSize={11} fill={c.textMuted}>
          ← back
        </SvgText>
        {arrows.map((a) => {
          if (!a.v.some((q) => q !== 0)) return null;
          // When the body rolls, the turning axis lies on the spin axis, so it is drawn just below it.
          const shift = a.mark === 'turn' && r.effect === 'none' ? 10 : 0;
          const [dx, dy] = project(a.v, 85);
          return (
            <G key={a.mark}>
              <Arrow x={ox} y={oy + shift} dx={dx} dy={dy} color={a.color} width={3} dash={a.dash} />
              <SvgText x={ox + dx + (Math.abs(dx) < 1 ? 8 : 0)} y={oy + shift + dy + (dy < 0 ? -6 : dy > 0 ? 14 : shift ? 16 : -10)} fontSize={12} fontWeight="700" textAnchor={Math.abs(dx) < 1 ? 'start' : 'middle'} fill={a.color}>
                {a.mark}
              </SvgText>
            </G>
          );
        })}
        <Circle cx={ox} cy={oy} r={3.5} fill={c.text} />
      </G>
    </Svg>
  );
}

/** The body before (dashed) and after the push: from the side for nose up/down, from above for left/right. */
function EffectPicture({ r }: { r: GyroResult }) {
  const { c } = useTheme();
  const above = r.effect === 'nose left' || r.effect === 'nose right';
  // On screen the nose points right, so up (or left, seen from above) is an anticlockwise turn.
  const angle = r.effect === 'nose up' || r.effect === 'nose left' ? -12 : r.effect === 'none' ? 0 : 12;
  const [cx, cy] = [W / 2, 62];
  const shape = above ? 'M 55 62 L 65 46 L 190 46 Q 235 50 250 62 Q 235 74 190 78 L 65 78 Z' : 'M 50 50 L 250 50 L 222 78 L 68 78 Z M 90 50 L 90 34 L 135 34 L 135 50 Z';
  return (
    <Svg width={W} height={124}>
      <G>
        <SvgText x={4} y={12} fontSize={11} fill={c.textMuted}>
          {above ? 'seen from above' : 'seen from the right side'}
        </SvgText>
        <Path d={shape} fill="none" stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="5 4" />
        <G transform={`rotate(${angle} ${cx} ${cy})`}>
          <Path d={shape} fill={c.warning} fillOpacity={0.2} stroke={c.warning} strokeWidth={2} />
        </G>
        <SvgText x={W - 4} y={118} fontSize={11} textAnchor="end" fill={c.textMuted}>
          front →
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ mass: e.mass, k: e.k, rpm: e.rpm, rate: e.rate, span: e.span, spin: e.spin, move: e.move });
const START = pickFields(GYRO_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseGyro(f);
  return v.values ? { r: solveGyro(v.values) } : { error: v.error };
};
const INPUTS: { key: 'mass' | 'k' | 'rpm' | 'rate' | 'span'; label: string }[] = [
  { key: 'mass', label: 'Rotor mass (kg)' },
  { key: 'k', label: 'Radius of gyration (m)' },
  { key: 'rpm', label: 'Rotor speed (rev/min)' },
  { key: 'rate', label: 'Turning rate ωp (rad/s)' },
  { key: 'span', label: 'Between bearings (m)' },
];
const SPINS: { id: GyroSpin; name: string }[] = [
  { id: 'cw', name: 'Clockwise' },
  { id: 'ccw', name: 'Anticlockwise' },
];

export default function GyroLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GyroResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtGyro;
  const { mass, k, rpm, rate, span } = r.input;

  return (
    <Screen title="Gyroscopic couple" subtitle="Turn a body that carries a fast rotor, and it pushes back at right angles to the turn." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {GYRO_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`gy-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Rotor spin, seen from behind</T>
            <Row wrap gap={space.xs}>
              {SPINS.map((x) => (
                <Chip key={x.id} label={x.name} selected={f.spin === x.id} onPress={() => setF({ ...f, spin: x.id })} testID={`gy-spin-${x.id}`} />
              ))}
            </Row>
            <T variant="smallStrong">What the ship or aeroplane does</T>
            <Row wrap gap={space.xs}>
              {GYRO_MOVES.map((x) => (
                <Chip key={x.id} label={x.name} selected={f.move === x.id} onPress={() => setF({ ...f, move: x.id })} testID={`gy-move-${x.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="decimal-pad" autoCorrect={false} testID={`gy-${x.key}`} />
                </View>
              ))}
            </Row>
            <T variant="caption" tone="muted">
              In a curve, ωp is the speed in m/s divided by the radius of the curve in m.
            </T>
            {now.error ? (
              <T variant="small" tone="danger" testID="gy-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="gy-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The three axes</T>
            <View accessible accessibilityRole="image" accessibilityLabel={r.effect === 'none' ? 'The turning axis lies along the spin axis, so there is no reaction.' : `Spin axis, turning axis and reaction axis at right angles to each other. The effect is ${r.effect}.`} style={{ alignItems: 'center' }}>
              <AxesPicture r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="→" label="spin axis" />
              <LegendItem color={c.secondary} mark="⇢" label="turning axis" />
              <LegendItem color={c.warning} mark="→" label="reaction on the body" />
            </Row>
            <T variant="small" tone="muted">
              Point your right thumb along an arrow and your fingers curl the way it turns.
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={r.effect === 'none' ? 'The body is not pushed.' : `The body is pushed ${r.effect}, drawn much larger than life.`} style={{ alignItems: 'center' }}>
              <EffectPicture r={r} />
            </View>
            <T variant="smallStrong" testID="gy-effect">{r.effect === 'none' ? 'No push' : `The push: ${r.effect}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Step by step</T>
            <T variant="small" testID="gy-step-i">{`1. I = m·k² = ${fm(mass)} × ${fm(k)}² = ${fm(r.inertia)} kg·m².`}</T>
            <T variant="small" testID="gy-step-w">{`2. ω = 2πN ÷ 60 = 2π × ${fm(rpm)} ÷ 60 = ${fm(r.omega)} rad/s.`}</T>
            <T variant="small" testID="gy-step-c">{r.effect === 'none' ? '3. The angle between the spin axis and the turning axis is 0, so C = 0.' : `3. C = I·ω·ωp = ${fm(r.inertia)} × ${fm(r.omega)} × ${fm(rate)} = ${gyroCoupleText(r.couple)}.`}</T>
            <T variant="small" testID="gy-step-f">{`4. Force at each bearing = C ÷ ${fm(span)} m = ${gyroForceText(r.bearing)}, ${r.effect === 'none' ? 'so the bearings feel nothing extra' : r.effect === 'nose left' || r.effect === 'nose right' ? 'sideways, in opposite directions at the two ends' : 'up at one end and down at the other'}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A spinning rotor has angular momentum I·ω along its axis. Changing its direction needs a couple I·ω·ωp, even though its size stays the same.'}</T>
            <T variant="small">{'The rotor needs this active couple, so it pushes back on its bearings with an equal and opposite reactive couple. The reactive one moves the body.'}</T>
            <T variant="small">{'For a rotor clockwise from behind: a left turn lifts the nose, a right turn lowers it, and a rising nose swings to the right. Reversing the spin reverses all three.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: the spin axis runs from back to front, the turning rate is steady and at right angles to the spin (except in a roll), and the rotor is balanced. The tilt in the picture shows direction only.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="gyro" />
      </Stack>
    </Screen>
  );
}
