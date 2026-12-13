import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { fourbarPose, parseFourbar, showFourbar, solveFourbar, type FourbarCircuit, type FourbarResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  a: string;
  b: string;
  c: string;
  d: string;
  theta: string;
  omega: string;
}

const EXAMPLES: Example[] = [
  { label: 'Crank-rocker', a: '40', b: '120', c: '80', d: '100', theta: '60', omega: '10' },
  { label: 'Drag link', a: '100', b: '60', c: '90', d: '30', theta: '45', omega: '5' },
  { label: 'Double-rocker', a: '60', b: '20', c: '80', d: '70', theta: '80', omega: '2' },
  { label: 'Non-Grashof', a: '60', b: '90', c: '70', d: '120', theta: '90', omega: '2' },
];

/** The linkage to scale: frame, crank circle, output circle, the links at θ2 and the rocker's two extremes. */
function Linkage({ r, width }: { r: FourbarResult; width: number }) {
  const { c: col } = useTheme();
  const { a, c, d, circuit } = r.input;
  const p = r.pose;
  const xs = [-a, a, d - c, d + c, 0, d];
  const ys = [-a, a, -c, c];
  if (p) {
    xs.push(p.B[0]);
    ys.push(p.B[1]);
  }
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = Math.max(240, Math.min(width, 420));
  const scale = Math.min((w - 40) / (maxX - minX), 260 / (maxY - minY));
  const h = (maxY - minY) * scale + 40;
  const X = (x: number) => 20 + (x - minX) * scale + ((w - 40) - (maxX - minX) * scale) / 2;
  const Y = (y: number) => 20 + (maxY - y) * scale;
  const extremes = r.rocker
    ? [r.rocker.crankAtMin, r.rocker.crankAtMax].map((t) => fourbarPose(a, r.input.b, c, d, t, circuit)).filter((q) => q !== null)
    : [];
  return (
    <Svg width={w} height={h}>
      <G>
        <Circle cx={X(0)} cy={Y(0)} r={a * scale} stroke={col.accent} strokeWidth={1} strokeDasharray="4 4" fill="none" />
        <Circle cx={X(d)} cy={Y(0)} r={c * scale} stroke={col.textFaint} strokeWidth={1} strokeDasharray="2 5" fill="none" />
        <Line x1={X(0)} y1={Y(0)} x2={X(d)} y2={Y(0)} stroke={col.text} strokeWidth={2} strokeDasharray="8 4" />
        {extremes.map((q, i) => (
          <Line key={i} x1={X(d)} y1={Y(0)} x2={X(q.B[0])} y2={Y(q.B[1])} stroke={col.warning} strokeWidth={2} strokeDasharray="5 4" />
        ))}
        {p ? (
          <G>
            <Line x1={X(0)} y1={Y(0)} x2={X(p.A[0])} y2={Y(p.A[1])} stroke={col.accent} strokeWidth={5} strokeLinecap="round" />
            <Line x1={X(p.A[0])} y1={Y(p.A[1])} x2={X(p.B[0])} y2={Y(p.B[1])} stroke={col.secondary} strokeWidth={5} strokeLinecap="round" />
            <Line x1={X(d)} y1={Y(0)} x2={X(p.B[0])} y2={Y(p.B[1])} stroke={col.danger} strokeWidth={5} strokeLinecap="round" />
            <Circle cx={X(p.A[0])} cy={Y(p.A[1])} r={5} fill={col.card} stroke={col.text} strokeWidth={2} />
            <Circle cx={X(p.B[0])} cy={Y(p.B[1])} r={5} fill={col.card} stroke={col.text} strokeWidth={2} />
            <SvgText x={X(p.A[0]) + 8} y={Y(p.A[1]) - 8} fontSize={12} fontWeight="bold" fill={col.text}>
              A
            </SvgText>
            <SvgText x={X(p.B[0]) + 8} y={Y(p.B[1]) - 8} fontSize={12} fontWeight="bold" fill={col.text}>
              B
            </SvgText>
          </G>
        ) : null}
        <Circle cx={X(0)} cy={Y(0)} r={6} fill={col.text} />
        <Circle cx={X(d)} cy={Y(0)} r={6} fill={col.text} />
        <SvgText x={X(0)} y={Y(0) + 20} fontSize={12} fontWeight="bold" fill={col.text} textAnchor="middle">
          O2
        </SvgText>
        <SvgText x={X(d)} y={Y(0) + 20} fontSize={12} fontWeight="bold" fill={col.text} textAnchor="middle">
          O4
        </SvgText>
      </G>
    </Svg>
  );
}

export default function FourbarLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [cc, setCc] = useState(e0.c);
  const [d, setD] = useState(e0.d);
  const [theta, setTheta] = useState(e0.theta);
  const [omega, setOmega] = useState(e0.omega);
  const [circuit, setCircuit] = useState<FourbarCircuit>('open');
  const [width, setWidth] = useState(320);
  const parsed = parseFourbar(a, b, cc, d, theta, omega, circuit);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FourbarResult>(() => solveFourbar(parseFourbar(e0.a, e0.b, e0.c, e0.d, e0.theta, e0.omega, 'open').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFourbar(parsed.values));
  const r = last;
  const turn = (step: number) => {
    let t = r.input.theta2 + step;
    if (t > 180) t -= 360;
    if (t <= -180) t += 360;
    setTheta(String(t));
  };
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Four-bar linkage" subtitle="Grashof's condition, link positions at any crank angle, the transmission angle, link speeds and the quick-return ratio." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && cc === e.c && d === e.d && theta === e.theta && omega === e.omega}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setCc(e.c);
                    setD(e.d);
                    setTheta(e.theta);
                    setOmega(e.omega);
                  }}
                  testID={`fb-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Crank a (mm)', a, setA, 'fb-a')}
              {field('Coupler b (mm)', b, setB, 'fb-b')}
              {field('Output c (mm)', cc, setCc, 'fb-c')}
              {field('Frame d (mm)', d, setD, 'fb-d')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Crank angle θ2 (°)', theta, setTheta, 'fb-theta')}
              {field('Crank speed ω2 (rad/s)', omega, setOmega, 'fb-omega')}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Open circuit" selected={circuit === 'open'} onPress={() => setCircuit('open')} testID="fb-open" />
              <Chip label="Crossed circuit" selected={circuit === 'crossed'} onPress={() => setCircuit('crossed')} testID="fb-crossed" />
              <Chip label="Crank −15°" onPress={() => turn(-15)} testID="fb-back" />
              <Chip label="Crank +15°" onPress={() => turn(15)} testID="fb-forward" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="fb-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The linkage</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                r.pose
                  ? `Crank at ${showFourbar(r.input.theta2)} degrees, coupler at ${showFourbar(r.pose.theta3)} degrees, output link at ${showFourbar(r.pose.theta4)} degrees.`
                  : `The links cannot be joined at ${showFourbar(r.input.theta2)} degrees.`
              }
            >
              <Linkage r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Crank a" />
              <LegendItem color={c.secondary} mark="━" label="Coupler b" />
              <LegendItem color={c.danger} mark="━" label="Output c" />
              <LegendItem color={c.text} mark="╍" label="Frame d" />
              {r.rocker ? <LegendItem color={c.warning} mark="╍" label="Rocker extremes" /> : null}
            </Row>
            <T variant="caption" tone="faint">
              Drawn to scale. The dashed circles are the paths of A (about O2) and B (about O4). Angles are anticlockwise from the line O2 → O4.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Grashof: if s + l ≤ p + q, at least one link turns fully. The shortest link as the crank gives a crank-rocker, as the frame a double-crank, as the coupler a double-rocker. If s + l > p + q, no link turns fully.'}</T>
            <T variant="small">{'The rocker is at its extremes when the crank and coupler line up. Time ratio = crank angle for the slow stroke ÷ crank angle for the quick stroke.'}</T>
            <T variant="small">{'Keep the transmission angle between about 40° and 140°; near 0° or 180° the output is hard to drive.'}</T>
            <T variant="caption" tone="faint">
              {'Rigid links and pin joints with no clearance, friction or mass; velocities only (no accelerations or forces). The open and crossed circuits are the two ways to close the loop; a real linkage stays on one.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fourbar" />
      </Stack>
    </Screen>
  );
}
