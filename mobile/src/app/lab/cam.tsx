import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { parseCam, showCam, solveCam, type CamLaw, type CamResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  h: string;
  rb: string;
  rise: string;
  dwell: string;
  ret: string;
  riseLaw: CamLaw;
  returnLaw: CamLaw;
  rpm: string;
  theta: string;
}

const EXAMPLES: Example[] = [
  { label: 'SHM both ways', h: '40', rb: '50', rise: '120', dwell: '60', ret: '90', riseLaw: 'shm', returnLaw: 'shm', rpm: '300', theta: '60' },
  { label: 'Cycloidal', h: '30', rb: '40', rise: '150', dwell: '30', ret: '150', riseLaw: 'cycloidal', returnLaw: 'cycloidal', rpm: '200', theta: '75' },
  { label: 'Uniform acceleration', h: '25', rb: '40', rise: '90', dwell: '90', ret: '90', riseLaw: 'uaccel', returnLaw: 'uaccel', rpm: '240', theta: '30' },
  { label: 'Uniform velocity', h: '20', rb: '30', rise: '120', dwell: '60', ret: '120', riseLaw: 'uniform', returnLaw: 'uniform', rpm: '100', theta: '200' },
];

const LAWS: { law: CamLaw; label: string }[] = [
  { law: 'uniform', label: 'Uniform velocity' },
  { law: 'shm', label: 'SHM' },
  { law: 'uaccel', label: 'Uniform accel.' },
  { law: 'cycloidal', label: 'Cycloidal' },
];

/** Displacement s against cam angle θ over one turn, with the chosen angle marked. */
function Diagram({ r, width }: { r: CamResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const h = 170;
  const L = 34;
  const R = 10;
  const top = 12;
  const bottom = 28;
  const X = (t: number) => L + (t / 360) * (w - L - R);
  const Y = (s: number) => top + (1 - s / r.input.h) * (h - top - bottom);
  const pts = r.curve.map((p) => `${X(p.theta)},${Y(p.s)}`).join(' ');
  const { rise, dwell, ret } = r.input;
  const marks = [0, rise, rise + dwell, rise + dwell + ret, 360];
  return (
    <Svg width={w} height={h}>
      <G>
        {marks.map((m, i) => (
          <Line key={`m${i}`} x1={X(m)} y1={top} x2={X(m)} y2={h - bottom} stroke={c.border} strokeWidth={1} strokeDasharray="3 4" />
        ))}
        <Line x1={L} y1={h - bottom} x2={w - R} y2={h - bottom} stroke={c.text} strokeWidth={1} />
        <Line x1={L} y1={top} x2={L} y2={h - bottom} stroke={c.text} strokeWidth={1} />
        <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={3} />
        <Line x1={X(r.input.theta)} y1={top} x2={X(r.input.theta)} y2={h - bottom} stroke={c.danger} strokeWidth={2} />
        <Circle cx={X(r.input.theta)} cy={Y(r.at.s)} r={5} fill={c.danger} />
        <SvgText x={L - 4} y={top + 4} fontSize={11} fill={c.text} textAnchor="end">
          {showCam(r.input.h)}
        </SvgText>
        <SvgText x={L - 4} y={h - bottom + 4} fontSize={11} fill={c.text} textAnchor="end">
          0
        </SvgText>
        {marks.map((m, i) => (
          <SvgText key={`t${i}`} x={X(m)} y={h - bottom + 16} fontSize={11} fill={c.text} textAnchor="middle">
            {`${showCam(m)}°`}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

/** The cam profile for a knife-edge radial follower, turned so the point under the follower is at θ. */
function Profile({ r }: { r: CamResult }) {
  const { c } = useTheme();
  const size = 240;
  const mid = size / 2;
  const maxR = r.input.rb + r.input.h;
  const k = (mid - 34) / maxR;
  // The cam turns clockwise; the point made for angle ψ is now at 90° + (ψ − θ) on screen.
  const P = (psi: number, rad: number): [number, number] => {
    const ang = (90 + psi - r.input.theta) * (Math.PI / 180);
    return [mid + rad * k * Math.cos(ang), mid + 14 - rad * k * Math.sin(ang)];
  };
  const d = r.curve.map((p, i) => {
    const [x, y] = P(p.theta, r.input.rb + p.s);
    return `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const tip = P(r.input.theta, r.input.rb + r.at.s);
  return (
    <Svg width={size} height={size}>
      <G>
        <Circle cx={mid} cy={mid + 14} r={r.input.rb * k} fill="none" stroke={c.textFaint} strokeWidth={1} strokeDasharray="4 4" />
        <Path d={`${d.join(' ')} Z`} fill={c.accent} fillOpacity={0.18} stroke={c.accent} strokeWidth={2.5} />
        <Line x1={tip[0]} y1={tip[1]} x2={tip[0]} y2={4} stroke={c.danger} strokeWidth={4} strokeLinecap="round" />
        <Circle cx={mid} cy={mid + 14} r={4} fill={c.text} />
        <SvgText x={tip[0] + 8} y={14} fontSize={11} fontWeight="bold" fill={c.text}>
          {`s = ${showCam(r.at.s)} mm`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function CamLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [h, setH] = useState(e0.h);
  const [rb, setRb] = useState(e0.rb);
  const [rise, setRise] = useState(e0.rise);
  const [dwell, setDwell] = useState(e0.dwell);
  const [ret, setRet] = useState(e0.ret);
  const [riseLaw, setRiseLaw] = useState<CamLaw>(e0.riseLaw);
  const [returnLaw, setReturnLaw] = useState<CamLaw>(e0.returnLaw);
  const [rpm, setRpm] = useState(e0.rpm);
  const [theta, setTheta] = useState(e0.theta);
  const [width, setWidth] = useState(320);
  const parsed = parseCam(h, rb, rise, dwell, ret, riseLaw, returnLaw, rpm, theta);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CamResult>(() => solveCam(parseCam(e0.h, e0.rb, e0.rise, e0.dwell, e0.ret, e0.riseLaw, e0.returnLaw, e0.rpm, e0.theta).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCam(parsed.values));
  const r = last;
  const turn = (step: number) => {
    let t = r.input.theta + step;
    if (t > 360) t -= 360;
    if (t < 0) t += 360;
    setTheta(String(t));
  };
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 100 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Cams and followers" subtitle="Follower displacement, speed and acceleration for uniform velocity, SHM, uniform acceleration and cycloidal motion, with the cam profile." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={h === e.h && rb === e.rb && rise === e.rise && dwell === e.dwell && ret === e.ret && riseLaw === e.riseLaw && returnLaw === e.returnLaw && rpm === e.rpm && theta === e.theta}
                  onPress={() => {
                    setH(e.h);
                    setRb(e.rb);
                    setRise(e.rise);
                    setDwell(e.dwell);
                    setRet(e.ret);
                    setRiseLaw(e.riseLaw);
                    setReturnLaw(e.returnLaw);
                    setRpm(e.rpm);
                    setTheta(e.theta);
                  }}
                  testID={`cm-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Lift h (mm)', h, setH, 'cm-h')}
              {field('Base circle radius (mm)', rb, setRb, 'cm-rb')}
              {field('Cam speed (rpm)', rpm, setRpm, 'cm-rpm')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Rise angle (°)', rise, setRise, 'cm-rise')}
              {field('Outer dwell (°)', dwell, setDwell, 'cm-dwell')}
              {field('Return angle (°)', ret, setRet, 'cm-ret')}
            </Row>
            <T variant="smallStrong">Rise motion</T>
            <Row wrap gap={space.xs}>
              {LAWS.map((x) => (
                <Chip key={x.law} label={x.label} selected={riseLaw === x.law} onPress={() => setRiseLaw(x.law)} testID={`cm-rise-${x.law}`} />
              ))}
            </Row>
            <T variant="smallStrong">Return motion</T>
            <Row wrap gap={space.xs}>
              {LAWS.map((x) => (
                <Chip key={x.law} label={x.label} selected={returnLaw === x.law} onPress={() => setReturnLaw(x.law)} testID={`cm-return-${x.law}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Cam angle θ (°)', theta, setTheta, 'cm-theta')}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Cam −15°" onPress={() => turn(-15)} testID="cm-back" />
              <Chip label="Cam +15°" onPress={() => turn(15)} testID="cm-forward" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="cm-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Displacement diagram</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Follower lift against cam angle over one turn: rise to ${showCam(r.input.h)} mm by ${showCam(r.input.rise)} degrees, dwell, return by ${showCam(r.input.rise + r.input.dwell + r.input.ret)} degrees. At ${showCam(r.input.theta)} degrees the lift is ${showCam(r.at.s)} mm.`}
            >
              <Diagram r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Lift s (mm)" />
              <LegendItem color={c.danger} mark="┃" label="Cam angle θ" />
              <LegendItem color={c.border} mark="┆" label="Start and end of rise, dwell and return" />
            </Row>
            <T variant="h3">Cam profile (knife-edge follower)</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`Cam profile with base circle ${showCam(r.input.rb)} mm and largest radius ${showCam(r.input.rb + r.input.h)} mm, turned to ${showCam(r.input.theta)} degrees.`}>
              <Profile r={r} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Cam" />
              <LegendItem color={c.textFaint} mark="╍" label="Base circle" />
              <LegendItem color={c.danger} mark="┃" label="Follower" />
            </Row>
            <T variant="caption" tone="faint">
              The cam turns clockwise under a radial knife-edge follower; use Cam ±15° to turn it and watch the follower rise and fall.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Work in radians: ω = 2πN ÷ 60, and v = ω × ds/dθ, a = ω² × d²s/dθ².'}</T>
            <T variant="small">{'Uniform velocity: v = hω/β, but the speed jumps at the ends, so the acceleration is in theory infinite. SHM: v = πhω/2β, a = π²hω²/2β². Uniform acceleration: v = 2hω/β, a = 4hω²/β². Cycloidal: v = 2hω/β, a = 2πhω²/β².'}</T>
            <T variant="small">{'Cycloidal motion starts and ends with zero acceleration, so it is the smoothest for fast cams; SHM and uniform acceleration have sudden jumps in acceleration at the ends.'}</T>
            <T variant="caption" tone="faint">
              {'A radial knife-edge follower on a disc cam at steady speed; no offset, roller or flat-faced follower, pressure angle, spring force or inertia. Profiles of real cams are cut for a roller or flat face.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cam" />
      </Stack>
    </Screen>
  );
}
