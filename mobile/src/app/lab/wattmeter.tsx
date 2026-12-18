import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseWattmeter, sig4, solveWattmeter, wattmeterPower, type WattmeterMode, type WattmeterNature, type WattmeterResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  mode: WattmeterMode;
  vl: string;
  il: string;
  pf: string;
  nature: WattmeterNature;
  w1: string;
  w2: string;
}

const EXAMPLES: Example[] = [
  { label: 'Motor, 0.8 lagging', mode: 'load', vl: '400', il: '10', pf: '0.8', nature: 'lagging', w1: '', w2: '' },
  { label: 'pf 0.5: W2 = 0', mode: 'load', vl: '415', il: '20', pf: '0.5', nature: 'lagging', w1: '', w2: '' },
  { label: 'pf 0.3: W2 negative', mode: 'load', vl: '400', il: '10', pf: '0.3', nature: 'lagging', w1: '', w2: '' },
  { label: 'Leading 0.8', mode: 'load', vl: '400', il: '10', pf: '0.8', nature: 'leading', w1: '', w2: '' },
  { label: 'Readings 2 kW and 1 kW', mode: 'readings', vl: '400', il: '', pf: '', nature: 'lagging', w1: '2000', w2: '1000' },
  { label: 'Readings 5 kW and −1 kW', mode: 'readings', vl: '400', il: '', pf: '', nature: 'lagging', w1: '5000', w2: '−1000' },
];

const toXY = (cx: number, cy: number, len: number, angleDeg: number): [number, number] => [cx + len * Math.cos((angleDeg * Math.PI) / 180), cy - len * Math.sin((angleDeg * Math.PI) / 180)];

function Arrow({ cx, cy, len, angle, color, width, label, labelColor }: { cx: number; cy: number; len: number; angle: number; color: string; width: number; label: string; labelColor: string }) {
  const [x, y] = toXY(cx, cy, len, angle);
  const [h1x, h1y] = toXY(x, y, 9, angle + 155);
  const [h2x, h2y] = toXY(x, y, 9, angle - 155);
  const [lx, ly] = toXY(cx, cy, len + 14, angle);
  return (
    <G>
      <Line x1={cx} y1={cy} x2={x} y2={y} stroke={color} strokeWidth={width} />
      <Line x1={x} y1={y} x2={h1x} y2={h1y} stroke={color} strokeWidth={width} />
      <Line x1={x} y1={y} x2={h2x} y2={h2y} stroke={color} strokeWidth={width} />
      <SvgText x={lx} y={ly + 4} fontSize={11} fontWeight="bold" fill={labelColor} textAnchor="middle">
        {label}
      </SvgText>
    </G>
  );
}

/** Phase voltages, the two line voltages across the voltage coils (V_RB, V_YB) and the two line currents (I_R, I_Y). */
function Phasors({ r, width }: { r: WattmeterResult; width: number }) {
  const { c } = useTheme();
  const h = 270;
  const cx = width / 2;
  const cy = h / 2;
  const big = Math.min(width / 2 - 34, h / 2 - 24);
  const ph = big / Math.sqrt(3);
  const cur = big * 0.5;
  return (
    <Svg width={width} height={h}>
      <G>
        <Arrow cx={cx} cy={cy} len={ph} angle={0} color={c.textMuted} width={1.5} label="VR" labelColor={c.text} />
        <Arrow cx={cx} cy={cy} len={ph} angle={-120} color={c.textMuted} width={1.5} label="VY" labelColor={c.text} />
        <Arrow cx={cx} cy={cy} len={ph} angle={120} color={c.textMuted} width={1.5} label="VB" labelColor={c.text} />
        <Arrow cx={cx} cy={cy} len={big} angle={-30} color={c.secondary} width={2.5} label="VRB" labelColor={c.text} />
        <Arrow cx={cx} cy={cy} len={big} angle={-90} color={c.secondary} width={2.5} label="VYB" labelColor={c.text} />
        <Arrow cx={cx} cy={cy} len={cur} angle={-r.phi} color={c.accent} width={3} label="IR" labelColor={c.text} />
        <Arrow cx={cx} cy={cy} len={cur} angle={-120 - r.phi} color={c.accent} width={3} label="IY" labelColor={c.text} />
      </G>
    </Svg>
  );
}

/** W1 and W2 (as fractions of VL × IL) against the load angle, from 90° leading to 90° lagging. */
function Curves({ r, width }: { r: WattmeterResult; width: number }) {
  const { c } = useTheme();
  const h = 220;
  const left = 34;
  const right = 12;
  const top = 12;
  const bottom = 34;
  const yMin = -1;
  const yMax = Math.sqrt(3);
  const px = (phi: number) => left + ((phi + 90) / 180) * (width - left - right);
  const py = (v: number) => top + ((yMax - v) / (yMax - yMin)) * (h - top - bottom);
  const path = (f: (phi: number) => number) => {
    let d = '';
    for (let a = -90; a <= 90; a += 2) d += `${a === -90 ? 'M' : 'L'}${px(a).toFixed(1)},${py(f(a)).toFixed(1)} `;
    return d;
  };
  const cosd = (d: number) => Math.cos((d * Math.PI) / 180);
  const vi = r.vl * r.il;
  return (
    <Svg width={width} height={h}>
      <G>
        <Line x1={left} y1={py(0)} x2={width - right} y2={py(0)} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={px(0)} y1={top} x2={px(0)} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 3" />
        <Line x1={px(-60)} y1={top} x2={px(-60)} y2={h - bottom} stroke={c.textMuted} strokeWidth={0.8} strokeDasharray="2 4" />
        <Line x1={px(60)} y1={top} x2={px(60)} y2={h - bottom} stroke={c.textMuted} strokeWidth={0.8} strokeDasharray="2 4" />
        <Path d={path((a) => Math.sqrt(3) * cosd(a))} stroke={c.text} strokeWidth={1.5} strokeDasharray="5 3" fill="none" />
        <Path d={path((a) => cosd(30 - a))} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Path d={path((a) => cosd(30 + a))} stroke={c.secondary} strokeWidth={2.5} fill="none" />
        <Line x1={px(r.phi)} y1={top} x2={px(r.phi)} y2={h - bottom} stroke={c.warning} strokeWidth={2} />
        <Circle cx={px(r.phi)} cy={py(r.w1 / vi)} r={5} fill={c.accent} stroke={c.text} strokeWidth={1} />
        <Circle cx={px(r.phi)} cy={py(r.w2 / vi)} r={5} fill={c.secondary} stroke={c.text} strokeWidth={1} />
        <SvgText x={left - 4} y={py(0) + 4} fontSize={10} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={left - 4} y={py(1) + 4} fontSize={10} fill={c.text} textAnchor="end">
          1
        </SvgText>
        <SvgText x={left - 4} y={py(-1) + 4} fontSize={10} fill={c.text} textAnchor="end">
          −1
        </SvgText>
        <SvgText x={px(-90)} y={h - bottom + 14} fontSize={10} fill={c.text} textAnchor="start">
          90° lead
        </SvgText>
        <SvgText x={px(-60)} y={h - bottom + 14} fontSize={10} fill={c.text} textAnchor="middle">
          60°
        </SvgText>
        <SvgText x={px(0)} y={h - bottom + 14} fontSize={10} fill={c.text} textAnchor="middle">
          0°
        </SvgText>
        <SvgText x={px(60)} y={h - bottom + 14} fontSize={10} fill={c.text} textAnchor="middle">
          60°
        </SvgText>
        <SvgText x={px(90)} y={h - bottom + 14} fontSize={10} fill={c.text} textAnchor="end">
          90° lag
        </SvgText>
        <SvgText x={(left + width - right) / 2} y={h - 6} fontSize={10} fill={c.text} textAnchor="middle">
          load angle φ (reading ÷ VL·IL on the left)
        </SvgText>
      </G>
    </Svg>
  );
}

export default function WattmeterLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<WattmeterMode>(e0.mode);
  const [vl, setVl] = useState(e0.vl);
  const [il, setIl] = useState(e0.il);
  const [pf, setPf] = useState(e0.pf);
  const [nature, setNature] = useState<WattmeterNature>(e0.nature);
  const [w1, setW1] = useState('2000');
  const [w2, setW2] = useState('1000');
  const [width, setWidth] = useState(320);
  const parsed = parseWattmeter(mode, vl, il, pf, nature, w1, w2);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WattmeterResult>(() => solveWattmeter(parseWattmeter(e0.mode, e0.vl, e0.il, e0.pf, e0.nature, '', '').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWattmeter(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setMode(e.mode);
    setVl(e.vl);
    setNature(e.nature);
    if (e.mode === 'load') {
      setIl(e.il);
      setPf(e.pf);
    } else {
      setW1(e.w1);
      setW2(e.w2);
    }
  };
  const isSelected = (e: Example) => mode === e.mode && vl === e.vl && (e.mode === 'load' ? il === e.il && pf === e.pf && nature === e.nature : w1 === e.w1 && w2 === e.w2);
  const pfText = r.nature === 'unity' ? '1' : `${sig4(r.pf)} ${r.nature}`;

  return (
    <Screen title="Two-wattmeter method" subtitle="Two wattmeters measure the total power of any three-wire, three-phase load; for a balanced load their readings also give the power factor." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={isSelected(e)} onPress={() => apply(e)} testID={`wm-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">What do you know?</T>
            <Row wrap gap={space.xs}>
              <Chip label="The load: current and power factor" selected={mode === 'load'} onPress={() => setMode('load')} testID="wm-mode-load" />
              <Chip label="The two readings" selected={mode === 'readings'} onPress={() => setMode('readings')} testID="wm-mode-readings" />
            </Row>
            <Input label="Line voltage VL (V, RMS)" value={vl} onChangeText={setVl} keyboardType="decimal-pad" testID="wm-vl" />
            {mode === 'load' ? (
              <>
                <Row gap={space.sm}>
                  <View style={{ flex: 1 }}>
                    <Input label="Line current IL (A)" value={il} onChangeText={setIl} keyboardType="decimal-pad" testID="wm-il" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input label="Power factor cos φ" value={pf} onChangeText={setPf} keyboardType="decimal-pad" testID="wm-pf" />
                  </View>
                </Row>
                <Row wrap gap={space.xs}>
                  <Chip label="Lagging (inductive)" selected={nature === 'lagging'} onPress={() => setNature('lagging')} testID="wm-lagging" />
                  <Chip label="Leading (capacitive)" selected={nature === 'leading'} onPress={() => setNature('leading')} testID="wm-leading" />
                </Row>
              </>
            ) : (
              <Row gap={space.sm}>
                <View style={{ flex: 1 }}>
                  <Input label="W1 reading (W)" value={w1} onChangeText={setW1} keyboardType="numbers-and-punctuation" testID="wm-w1" />
                </View>
                <View style={{ flex: 1 }}>
                  <Input label="W2 reading (W)" value={w2} onChangeText={setW2} keyboardType="numbers-and-punctuation" testID="wm-w2" />
                </View>
              </Row>
            )}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="wm-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
            <T variant="small" testID="wm-note">
              {r.note}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Phasor diagram</T>
            <T variant="small" tone="muted">
              {'W1 has its current coil in line R and its voltage coil across R and B; W2 has its current coil in line Y and its voltage coil across Y and B. Each reads V × I × cos(angle between its voltage and current).'}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Phasor diagram: IR is ${sig4(30 - r.phi)} degrees from VRB, so W1 reads ${wattmeterPower(r.w1, 'W')}; IY is ${sig4(30 + r.phi)} degrees from VYB, so W2 reads ${wattmeterPower(r.w2, 'W')}.`}
              testID="wm-phasors"
            >
              <Phasors r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.textMuted} mark="→" label="Phase voltages VR, VY, VB" />
              <LegendItem color={c.secondary} mark="→" label="Line voltages on the voltage coils" />
              <LegendItem color={c.accent} mark="→" label={`Line currents, φ = ${sig4(r.phi)}°`} />
            </Row>
            <T variant="small" testID="wm-angles">
              {`Angle IR to VRB = 30° − φ = ${sig4(30 - r.phi)}°; angle IY to VYB = 30° + φ = ${sig4(30 + r.phi)}°.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Readings against the load angle</T>
            <View accessible accessibilityRole="image" accessibilityLabel="W1 and W2 as fractions of VL times IL from 90 degrees leading to 90 degrees lagging: equal at 0 degrees, one of them zero at 60 degrees, and negative beyond." testID="wm-curves">
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="W1 = cos(30° − φ)" />
              <LegendItem color={c.secondary} mark="●" label="W2 = cos(30° + φ)" />
              <LegendItem color={c.text} mark="┄" label="W1 + W2 = √3 cos φ" />
              <LegendItem color={c.warning} mark="┃" label="This load" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Summary</T>
            <MonoTable
              label="Wattmeter readings and the power of the load"
              header={['Quantity', 'Value']}
              rows={[
                ['W1', wattmeterPower(r.w1, 'W')],
                ['W2', wattmeterPower(r.w2, 'W')],
                ['P = W1 + W2', wattmeterPower(r.p, 'W')],
                ['Q = √3(W1 − W2)', wattmeterPower(r.q, 'VAR')],
                ['S = √3 VL IL', wattmeterPower(r.s, 'VA')],
                ['Power factor', pfText],
                ['Line current', `${sig4(r.il)} A`],
              ]}
              testID="wm-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'W1 = VL IL cos(30° − φ) and W2 = VL IL cos(30° + φ). Their sum is √3 VL IL cos φ, the total power, and √3 times their difference is the reactive power Q.'}</T>
            <T variant="small">{'tan φ = √3 (W1 − W2) / (W1 + W2). Equal readings mean unity power factor; one reading of zero means power factor 0.5; a negative reading means the power factor is below 0.5.'}</T>
            <T variant="small">{'A meter that reads backwards has its current-coil (or voltage-coil) connections reversed to get an upscale reading, and that reading is then subtracted.'}</T>
            <T variant="caption" tone="faint">
              {'The sum W1 + W2 is the total power of any three-wire load, balanced or not (Blondel’s theorem), but the power factor formula holds only for a balanced load on a balanced, sinusoidal supply. Ideal meters with no coil losses, phase sequence RYB with B as the common line; which reading is higher depends on the phase sequence.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="wattmeter" />
      </Stack>
    </Screen>
  );
}
