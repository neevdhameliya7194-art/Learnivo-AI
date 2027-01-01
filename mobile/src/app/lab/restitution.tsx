import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseHit, showHit, solveHit, type HitFields, type HitResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: ({ label: string } & HitFields)[] = [
  { label: 'Half springy', m1: '2', u1: '6', m2: '4', u2: '0', e: '0.5' },
  { label: 'Head-on', m1: '3', u1: '4', m2: '2', u2: '-6', e: '0.7' },
  { label: 'Equal steel balls', m1: '1', u1: '5', m2: '1', u2: '0', e: '1' },
  { label: 'Wagons couple', m1: '20000', u1: '3', m2: '30000', u2: '0.5', e: '0' },
  { label: 'Ball on a wall', m1: '0.1', u1: '10', m2: '100000', u2: '0', e: '0.8' },
];

/** The two bodies with their velocities, and below both velocities over the time of contact. */
function Impact({ r, index, width }: { r: HitResult; index: number; width: number }) {
  const { c } = useTheme();
  const p = r.phases[index]!;
  const { m1, m2, u1, u2 } = r.input;
  const top = Math.max(Math.abs(u1), Math.abs(u2), Math.abs(r.v1), Math.abs(r.v2));
  const share = Math.cbrt(Math.min(m1, m2) / Math.max(m1, m2));
  const small = Math.max(11, 27 * share);
  const [r1, r2] = m1 >= m2 ? [27, small] : [small, 27];
  const gap = index === 1 ? 0 : 34;
  const mid = width / 2;
  const ground = 104;
  const [x1, x2] = [mid - gap - r1, mid + gap + r2];
  const bodies = [
    { name: '1', x: x1, R: r1, v: p.v1, color: c.accent },
    { name: '2', x: x2, R: r2, v: p.v2, color: c.secondary },
  ];
  // Velocity over time: constant, a straight change during contact, constant.
  const [gTop, gBottom] = [140, 268];
  const all = [u1, u2, r.v1, r.v2, 0];
  const [hi, lo] = [Math.max(...all), Math.min(...all)];
  const y = (v: number) => gTop + ((hi - v) / (hi - lo)) * (gBottom - gTop);
  const W = width - 54;
  const e = r.input.e;
  // Contact takes the middle; the common velocity is reached after 1 / (1 + e) of it.
  const [t1, t2] = [44 + W * 0.32, 44 + W * 0.68];
  const tm = t1 + (t2 - t1) / (1 + e);
  const at = index === 0 ? 44 + W * 0.16 : index === 1 ? tm : 44 + W * 0.84;
  return (
    <Svg width={width} height={292}>
      <Line x1={8} y1={ground} x2={width - 8} y2={ground} stroke={c.textMuted} strokeWidth={2} />
      {bodies.map((b) => {
        const len = (Math.abs(b.v) / top) * 58;
        const dir = Math.sign(b.v);
        const ay = 22;
        const from = b.x - (dir * len) / 2;
        const to = b.x + (dir * len) / 2;
        return (
          <G key={b.name}>
            <Circle cx={b.x} cy={ground - b.R - 1} r={b.R} fill={b.color} fillOpacity={0.26} stroke={b.color} strokeWidth={2.5} />
            <SvgText x={b.x} y={ground - b.R + 4} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {b.name}
            </SvgText>
            {len > 1 ? (
              <G>
                <Line x1={from} y1={ay} x2={to} y2={ay} stroke={b.color} strokeWidth={3.5} />
                <Polygon points={`${to + dir * 7},${ay} ${to - dir * 3},${ay - 6} ${to - dir * 3},${ay + 6}`} fill={b.color} />
              </G>
            ) : null}
            <SvgText x={b.name === '1' ? 8 : width - 8} y={ground + 18} fontSize={13} fontWeight="700" textAnchor={b.name === '1' ? 'start' : 'end'} fill={c.text}>
              {`v${b.name} = ${showHit(b.v)} m/s`}
            </SvgText>
          </G>
        );
      })}
      <Rect x={t1} y={gTop} width={t2 - t1} height={gBottom - gTop} fill={c.warning} fillOpacity={0.14} />
      <Line x1={44} y1={y(0)} x2={44 + W} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={at} y1={gTop} x2={at} y2={gBottom} stroke={c.text} strokeWidth={1.5} strokeDasharray="4,3" />
      <Polyline points={`44,${y(u1)} ${t1},${y(u1)} ${t2},${y(r.v1)} ${44 + W},${y(r.v1)}`} fill="none" stroke={c.accent} strokeWidth={3} />
      <Polyline points={`44,${y(u2)} ${t1},${y(u2)} ${t2},${y(r.v2)} ${44 + W},${y(r.v2)}`} fill="none" stroke={c.secondary} strokeWidth={3} strokeDasharray="8,4" />
      <Circle cx={tm} cy={y(r.common)} r={5} fill={c.text} />
      {[...new Set([hi, 0, lo])].map((v) => (
        <SvgText key={v} x={38} y={y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
          {showHit(Number(v.toPrecision(2)))}
        </SvgText>
      ))}
      <SvgText x={(t1 + t2) / 2} y={gBottom + 17} fontSize={12} textAnchor="middle" fill={c.text}>
        contact (stretched)
      </SvgText>
    </Svg>
  );
}

export default function RestitutionLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<HitFields>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseHit(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveHit(parseHit(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveHit(parsed.values));
  const s = useStepper(r.phases.length, JSON.stringify(r.input));
  const p = r.phases[s.index]!;
  const field = (key: keyof HitFields, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`rs-${key}`} />
    </View>
  );

  return (
    <Screen title="Collision and restitution" subtitle="Two bodies meet on a line. Momentum stays, and e decides how much of the speed comes back." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`rs-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('m1', 'Mass 1 (kg)')}
              {field('u1', 'Velocity u1 (m/s)')}
            </Row>
            <Row gap={space.sm}>
              {field('m2', 'Mass 2 (kg)')}
              {field('u2', 'Velocity u2 (m/s)')}
            </Row>
            {field('e', 'Coefficient of restitution e (0 to 1)')}
            <T variant="caption" tone="faint">
              Body 1 is on the left. To the right is positive, to the left negative.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${p.name}: body 1 moves at ${showHit(p.v1)} and body 2 at ${showHit(p.v2)} metres per second. A graph shows both velocities before, during and after the contact.`}
            >
              <Impact r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="body 1" />
              <LegendItem color={c.secondary} mark="2" label="body 2 (dashed)" />
              <LegendItem color={c.warning} mark="▮" label="time of contact" />
            </Row>
            <StepControls s={s} note={p.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Before and after</T>
            <MonoTable
              label="Velocity, momentum and energy before and after"
              header={['', 'before', 'after']}
              rows={[
                ['v1 (m/s)', showHit(r.input.u1), showHit(r.v1)],
                ['v2 (m/s)', showHit(r.input.u2), showHit(r.v2)],
                ['momentum (kg·m/s)', showHit(r.input.m1 * r.input.u1 + r.input.m2 * r.input.u2), showHit(r.input.m1 * r.v1 + r.input.m2 * r.v2)],
                ['energy (J)', showHit(r.before), showHit(r.after)],
              ]}
              testID="rs-table"
            />
            <T variant="small" testID="rs-impulse">{`Impulse on each body: ${showHit(r.impulse)} N·s, in opposite directions.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'m1·u1 + m2·u2 = m1·v1 + m2·v2\nv2 − v1 = e·(u1 − u2)\nlost = ½·m1·m2/(m1+m2)·(1 − e²)·(u1 − u2)²'}
            </T>
            <T variant="small">Momentum is kept in every impact. Kinetic energy is kept only when e = 1. The lost part becomes heat, sound and lasting dents.</T>
            <T variant="small">e = 0 means that they move on together. It does not mean that all energy is lost: the common motion stays.</T>
            <T variant="small">A ball dropped from height h on a hard floor bounces back to e² · h.</T>
            <T variant="caption" tone="faint">
              The bodies meet centrally, do not turn, and no outside force matters during the short contact. In reality e depends on the materials and falls when the speed rises. The size of the circles only hints at the mass, and the force in the graph is drawn as constant.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="restitution" />
      </Stack>
    </Screen>
  );
}
