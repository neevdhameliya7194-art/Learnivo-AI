import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { parseStepMotor, showPlate, solveStepMotor, STEP_KINDS, STEP_MODES, type StepKind, type StepMode, type StepResult, type StepRow } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Form = { kind: StepKind; mode: StepMode; teeth: string; pulses: string; rate: string; lead: string };
const EXAMPLES: ({ label: string } & Form)[] = [
  { label: '6 poles, 4 teeth', kind: 'vr3', mode: 'one', teeth: '4', pulses: '6', rate: '10', lead: '0' },
  { label: 'Half steps', kind: 'vr4', mode: 'half', teeth: '6', pulses: '16', rate: '20', lead: '0' },
  { label: '3D printer motor', kind: 'hybrid', mode: 'one', teeth: '50', pulses: '500', rate: '400', lead: '8' },
  { label: 'Microsteps', kind: 'hybrid', mode: 'micro', teeth: '50', pulses: '1600', rate: '3200', lead: '8' },
];

const rad = (d: number) => (d * Math.PI) / 180;

/** Reluctance motor seen from the end: energised poles, the toothed rotor, and a mark on one tooth. */
function Reluctance({ r, row, width }: { r: StepResult; row: StepRow; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 300);
  const [cx, cy] = [width / 2, size / 2];
  const R = size / 2 - 4;
  const at = (q: number, d: number) => `${(cx + q * Math.cos(rad(d))).toFixed(1)},${(cy - q * Math.sin(rad(d))).toFixed(1)}`;
  const m = r.phases.length;
  const { teeth } = r.input;
  const [tip, root] = [R * 0.52, R * 0.4];
  const half = 90 / teeth;
  const rotor = Array.from({ length: teeth }, (_, i) => {
    const a = row.angle + (i * 360) / teeth;
    return `${at(root, a - half)} ${at(tip, a - half)} ${at(tip, a)} ${at(tip, a + half)} ${at(root, a + half)}`;
  }).join(' ');
  const poleHalf = Math.min(half, 60 / m);
  return (
    <Svg width={width} height={size}>
      <Circle cx={cx} cy={cy} r={R - 5} stroke={c.textMuted} strokeWidth={10} fill="none" />
      {Array.from({ length: 2 * m }, (_, j) => {
        const a = (j * 180) / m;
        const on = row.currents[j % m]! > 0;
        const spread = (poleHalf * tip) / R;
        const label = at(R * 0.76, a).split(',').map(Number) as [number, number];
        return (
          <G key={j}>
            <Polygon points={`${at(R - 9, a - spread * 1.3)} ${at(tip + 4, a - poleHalf)} ${at(tip + 4, a + poleHalf)} ${at(R - 9, a + spread * 1.3)}`} fill={on ? c.warning : c.cardAlt} fillOpacity={on ? 0.35 : 1} stroke={on ? c.warning : c.textMuted} strokeWidth={on ? 3 : 1.4} />
            <SvgText x={label[0]} y={label[1] + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {r.phases[j % m]!}
            </SvgText>
          </G>
        );
      })}
      <Polygon points={rotor} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={2} />
      <Path d={`M${at(0, 0)}L${at(tip - 6, row.angle)}`} stroke={c.danger} strokeWidth={3} />
      <Circle cx={cx} cy={cy} r={6} fill={c.text} />
    </Svg>
  );
}

/** Hybrid motor: the field made by the two windings on the left, the shaft on the right. */
function Hybrid({ r, row, width }: { r: StepResult; row: StepRow; width: number }) {
  const { c } = useTheme();
  const R = Math.min(62, width / 4 - 16);
  const [x1, x2, cy] = [width / 4, (3 * width) / 4, R + 34];
  const [a, b] = row.currents as [number, number];
  const len = Math.hypot(a, b);
  const [fx, fy] = [x1 + (a / len) * R * 0.86, cy - (b / len) * R * 0.86];
  // Drawn larger than life: the shaft itself turns by only 1/teeth of the field.
  const [sx, sy] = [x2 + R * 0.86 * Math.cos(rad(row.angle)), cy - R * 0.86 * Math.sin(rad(row.angle))];
  return (
    <Svg width={width} height={2 * R + 74}>
      {[x1, x2].map((x) => (
        <Circle key={x} cx={x} cy={cy} r={R} stroke={c.textMuted} strokeWidth={1.5} fill="none" />
      ))}
      <SvgText x={x1} y={14} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        field in the motor
      </SvgText>
      <SvgText x={x2} y={14} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        shaft
      </SvgText>
      <Line x1={x1 - R} y1={cy} x2={x1 + R} y2={cy} stroke={c.border} strokeWidth={1} />
      <Line x1={x1} y1={cy - R} x2={x1} y2={cy + R} stroke={c.border} strokeWidth={1} />
      <Line x1={x1} y1={cy} x2={fx} y2={fy} stroke={c.warning} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={fx} cy={fy} r={6} fill={c.warning} />
      {Array.from({ length: 36 }, (_, i) => (
        <Line key={i} x1={x2 + (R - 5) * Math.cos(rad(i * 10))} y1={cy - (R - 5) * Math.sin(rad(i * 10))} x2={x2 + R * Math.cos(rad(i * 10))} y2={cy - R * Math.sin(rad(i * 10))} stroke={c.textMuted} strokeWidth={1} />
      ))}
      <Line x1={x2} y1={cy} x2={sx} y2={sy} stroke={c.danger} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={x2} cy={cy} r={5} fill={c.text} />
      <SvgText x={x1} y={cy + R + 18} fontSize={12} textAnchor="middle" fill={c.text}>
        {`A ${showPlate(Number(a.toFixed(3)))}  B ${showPlate(Number(b.toFixed(3)))}`}
      </SvgText>
      <SvgText x={x2} y={cy + R + 18} fontSize={12} textAnchor="middle" fill={c.text}>
        {`${showPlate(row.angle)}°`}
      </SvgText>
      <SvgText x={x2} y={cy + R + 34} fontSize={11} textAnchor="middle" fill={c.text}>
        ticks 10° apart
      </SvgText>
    </Svg>
  );
}

export default function StepMotorLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<Form>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseStepMotor(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StepResult>(() => solveStepMotor(parseStepMotor(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStepMotor(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const hybrid = r.input.kind === 'hybrid';
  const on = r.phases.flatMap((p, i) => (row.currents[i] ? [`${p}${hybrid ? ` ${showPlate(Number(row.currents[i]!.toFixed(3)))}` : ''}`] : []));
  const note = `${row.pulse === 0 ? 'Start' : `Pulse ${row.pulse}`}: ${on.length === 1 ? 'phase' : 'phases'} ${on.join(' and ')} on. The rotor stands at ${showPlate(row.angle)}°.`;
  const field = (key: 'teeth' | 'pulses' | 'rate' | 'lead', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`st-${key}`} />
    </View>
  );

  return (
    <Screen title="Stepper motor" subtitle="Switch the windings in order and the rotor follows, one exact angle for each pulse." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`st-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Motor</T>
            <Row wrap gap={space.xs}>
              {STEP_KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={f.kind === k.id} onPress={() => setF({ ...f, kind: k.id, teeth: k.id === 'vr3' ? '4' : k.id === 'vr4' ? '6' : '50', mode: k.id !== 'hybrid' && f.mode === 'micro' ? 'half' : f.mode })} testID={`st-kind-${k.id}`} />
              ))}
            </Row>
            <T variant="smallStrong">Drive</T>
            <Row wrap gap={space.xs}>
              {STEP_MODES.filter((k) => k.id !== 'micro' || f.kind === 'hybrid').map((k) => (
                <Chip key={k.id} label={k.label} selected={f.mode === k.id} onPress={() => setF({ ...f, mode: k.id })} testID={`st-mode-${k.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('teeth', 'Rotor teeth')}
              {field('pulses', 'Pulses')}
            </Row>
            <Row gap={space.sm}>
              {field('rate', 'Pulses a second')}
              {field('lead', 'Screw lead (mm)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="st-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="st-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={note}>
              {hybrid ? <Hybrid r={r} row={row} width={width} /> : <Reluctance r={r} row={row} width={width} />}
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark={hybrid ? '→' : 'A'} label={hybrid ? 'field of the windings' : 'pole with current'} />
              {hybrid ? null : <LegendItem color={c.accent} mark="⚙" label="rotor" />}
              <LegendItem color={c.danger} mark="|" label="mark on the rotor" />
            </Row>
            <StepControls s={s} note={note} />
            {Math.abs(r.input.pulses) > 24 ? (
              <T variant="caption" tone="faint">
                The steps show the first 24 pulses.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="st-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Switching pattern</T>
            <MonoTable label="Current in each phase for each pulse" header={['Pulse', ...r.phases, 'Angle']} rows={r.rows.slice(0, r.cycle + 1).map((x) => [String(x.pulse), ...x.currents.map((k) => (k === 0 ? '·' : k === 1 ? (hybrid ? '+1' : 'on') : showPlate(Number(k.toFixed(2))))), `${showPlate(x.angle)}°`])} testID="st-table" />
            <T variant="caption" tone="faint">
              {`The pattern repeats every ${r.cycle} pulses, while the rotor moves by one tooth.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'step = 360° / (phases × rotor teeth)\nhybrid, 2 phases: 360° / (4 × teeth)\nrev/min = pulses/s × step / 6'}
            </T>
            <T variant="small">The angle depends only on the number of pulses, so no position sensor is needed. If the load is too heavy or the pulses come too fast, the motor misses steps and nobody notices.</T>
            <T variant="small">When the stator and rotor numbers differ by 2, 360°(Ns − Nr)/(Ns × Nr) gives the same step.</T>
            <T variant="caption" tone="faint">
              The rotor is shown at rest after each pulse, without load. Swinging about the new position, torque and the highest pulse rate are not modelled. The reluctance motor has two poles for each phase.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stepmotor" />
      </Stack>
    </Screen>
  );
}
