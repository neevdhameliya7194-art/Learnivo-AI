import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseCeAmp, showCe, showCeOhms, solveCeAmp, type CeAmpResult, type CeMethod } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; method: CeMethod; bypassed: boolean; vcc: string; r1: string; r2: string; rc: string; re: string; rl: string; rs: string; beta: string };
const EXAMPLES: Ex[] = [
  { label: 'Textbook 22 V stage', method: 'approx', bypassed: true, vcc: '22', r1: '56', r2: '8.2', rc: '6.8', re: '1.5', rl: '0', rs: '0', beta: '90' },
  { label: 'RE not bypassed', method: 'approx', bypassed: false, vcc: '20', r1: '82', r2: '22', rc: '3.3', re: '1.2', rl: '10', rs: '0', beta: '100' },
  { label: 'Exact, with Rs and RL', method: 'exact', bypassed: true, vcc: '12', r1: '47', r2: '10', rc: '3.3', re: '1', rl: '4.7', rs: '0.6', beta: '120' },
  { label: 'Low β, exact', method: 'exact', bypassed: true, vcc: '15', r1: '39', r2: '12', rc: '2.2', re: '1', rl: '0', rs: '0', beta: '50' },
];

/** A resistor drawn as a box between two points on a vertical or horizontal line. */
function Res({ x1, y1, x2, y2, label, color, left }: { x1: number; y1: number; x2: number; y2: number; label: string; color: string; left?: boolean }) {
  const vertical = x1 === x2;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return (
    <G>
      <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={1.5} />
      <Rect x={vertical ? mx - 6 : mx - 14} y={vertical ? my - 14 : my - 6} width={vertical ? 12 : 28} height={vertical ? 28 : 12} fill="none" stroke={color} strokeWidth={1.5} />
      <SvgText x={vertical ? (left ? mx - 10 : mx + 10) : mx} y={vertical ? my + 4 : my - 10} fontSize={10} textAnchor={vertical ? (left ? 'end' : 'start') : 'middle'} fill={color}>
        {label}
      </SvgText>
    </G>
  );
}

function Ground({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <G>
      <Line x1={x - 9} y1={y} x2={x + 9} y2={y} stroke={color} strokeWidth={1.5} />
      <Line x1={x - 5} y1={y + 4} x2={x + 5} y2={y + 4} stroke={color} strokeWidth={1.5} />
      <Line x1={x - 2} y1={y + 8} x2={x + 2} y2={y + 8} stroke={color} strokeWidth={1.5} />
    </G>
  );
}

/** Two short plates: a capacitor on a horizontal (or vertical) wire at (x, y). */
function Cap({ x, y, vertical, color }: { x: number; y: number; vertical?: boolean; color: string }) {
  return vertical ? (
    <G>
      <Line x1={x - 8} y1={y - 3} x2={x + 8} y2={y - 3} stroke={color} strokeWidth={2} />
      <Line x1={x - 8} y1={y + 3} x2={x + 8} y2={y + 3} stroke={color} strokeWidth={2} />
    </G>
  ) : (
    <G>
      <Line x1={x - 3} y1={y - 8} x2={x - 3} y2={y + 8} stroke={color} strokeWidth={2} />
      <Line x1={x + 3} y1={y - 8} x2={x + 3} y2={y + 8} stroke={color} strokeWidth={2} />
    </G>
  );
}

/** The amplifier's circuit with the DC node voltages, and the input and inverted output waves. */
function Schematic({ r, width }: { r: CeAmpResult; width: number }) {
  const { c } = useTheme();
  const { r1, r2, rc, re, rl, rs, vcc, bypassed } = r.input;
  const w = Math.min(width, 460);
  const h = (w * 360) / 340;
  const bx = 100;
  const by = 150;
  const tx = 168;
  const cx = 192;
  const cy = 100;
  const ey = 200;
  const gy = 280;
  // Waves under the circuit: input small, output scaled by |Av| relative to the input.
  const wy = 330;
  const amp = 14;
  const inPts: string[] = [];
  const outPts: string[] = [];
  const ratio = Math.max(0.15, Math.min(1, 1 / Math.max(1, Math.abs(r.av) / 8)));
  for (let i = 0; i <= 40; i++) {
    const ph = (i / 40) * 4 * Math.PI;
    inPts.push(`${(20 + i * 3).toFixed(1)},${(wy - amp * ratio * Math.sin(ph)).toFixed(1)}`);
    outPts.push(`${(190 + i * 3).toFixed(1)},${(wy + amp * Math.sin(ph)).toFixed(1)}`);
  }
  return (
    <Svg width={w} height={h} viewBox="0 0 340 360">
      <Line x1={bx} y1={20} x2={cx} y2={20} stroke={c.text} strokeWidth={1.5} />
      <SvgText x={(bx + cx) / 2} y={14} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`VCC = ${showCe(vcc)} V`}
      </SvgText>
      <Res x1={bx} y1={20} x2={bx} y2={by} label={`R1 ${showCeOhms(r1)}`} color={c.text} />
      <Res x1={bx} y1={by} x2={bx} y2={gy} label={`R2 ${showCeOhms(r2)}`} color={c.text} />
      <Ground x={bx} y={gy} color={c.text} />
      <Res x1={cx} y1={20} x2={cx} y2={cy} label={`RC ${showCeOhms(rc)}`} color={c.text} />
      {/* Transistor: base bar, collector and emitter legs with the arrow. */}
      <Line x1={bx} y1={by} x2={tx} y2={by} stroke={c.text} strokeWidth={1.5} />
      <Line x1={tx} y1={by - 18} x2={tx} y2={by + 18} stroke={c.text} strokeWidth={3} />
      <Line x1={tx} y1={by - 8} x2={cx} y2={by - 28} stroke={c.text} strokeWidth={1.5} />
      <Line x1={cx} y1={by - 28} x2={cx} y2={cy} stroke={c.text} strokeWidth={1.5} />
      <Line x1={tx} y1={by + 8} x2={cx} y2={by + 28} stroke={c.text} strokeWidth={1.5} />
      <Polygon points={`${cx},${by + 28} ${cx - 10},${by + 26} ${cx - 5},${by + 19}`} fill={c.text} />
      <Line x1={cx} y1={by + 28} x2={cx} y2={ey} stroke={c.text} strokeWidth={1.5} />
      <Circle cx={tx + 8} cy={by} r={26} fill="none" stroke={c.text} strokeWidth={1} />
      <Res x1={cx} y1={ey} x2={cx} y2={gy} label={`RE ${showCeOhms(re)}`} color={c.text} left />
      <Ground x={cx} y={gy} color={c.text} />
      {bypassed ? (
        <G>
          <Line x1={cx} y1={ey} x2={cx + 40} y2={ey} stroke={c.secondary} strokeWidth={1.5} />
          <Line x1={cx + 40} y1={ey} x2={cx + 40} y2={gy - 4} stroke={c.secondary} strokeWidth={1.5} />
          <Cap x={cx + 40} y={(ey + gy) / 2} vertical color={c.secondary} />
          <SvgText x={cx + 50} y={(ey + gy) / 2 + 4} fontSize={10} fill={c.text}>
            CE
          </SvgText>
          <Ground x={cx + 40} y={gy - 4} color={c.secondary} />
        </G>
      ) : null}
      {/* Input: source with Rs and coupling capacitor. */}
      <Line x1={14} y1={by} x2={bx} y2={by} stroke={c.accent} strokeWidth={1.5} />
      {rs > 0 ? <Res x1={14} y1={by} x2={58} y2={by} label={`Rs ${showCeOhms(rs)}`} color={c.text} /> : null}
      <Cap x={76} y={by} color={c.accent} />
      <SvgText x={14} y={by + 34} fontSize={11} fontWeight="700" fill={c.text}>
        vi
      </SvgText>
      {/* Output: coupling capacitor and load. */}
      <Line x1={cx} y1={cy} x2={300} y2={cy} stroke={c.warning} strokeWidth={1.5} />
      <Cap x={232} y={cy} color={c.warning} />
      {rl > 0 ? (
        <G>
          <Res x1={275} y1={cy} x2={275} y2={gy} label={`RL ${showCeOhms(rl)}`} color={c.text} />
          <Ground x={275} y={gy} color={c.text} />
        </G>
      ) : null}
      <SvgText x={300} y={cy - 8} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
        vo
      </SvgText>
      {/* DC node voltages. */}
      <SvgText x={bx - 6} y={by + 16} fontSize={10} textAnchor="end" fill={c.text}>
        {`VB ${showCe(r.vb)} V`}
      </SvgText>
      <SvgText x={cx - 6} y={cy + 12} fontSize={10} textAnchor="end" fill={c.text}>
        {`VC ${showCe(r.vc)} V`}
      </SvgText>
      <SvgText x={cx + 6} y={ey - 4} fontSize={10} fill={c.text}>
        {`VE ${showCe(r.ve)} V`}
      </SvgText>
      <Polyline points={inPts.join(' ')} fill="none" stroke={c.accent} strokeWidth={2} />
      <Polyline points={outPts.join(' ')} fill="none" stroke={c.warning} strokeWidth={2} />
      <SvgText x={20} y={wy + 26} fontSize={10} fill={c.text}>
        vi
      </SvgText>
      <SvgText x={190} y={wy + 26} fontSize={10} fill={c.text}>
        {`vo = ${showCe(r.av)} × vi (inverted)`}
      </SvgText>
    </Svg>
  );
}

export default function CeAmpLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [method, setMethod] = useState<CeMethod>(e0.method);
  const [bypassed, setBypassed] = useState(e0.bypassed);
  const [vcc, setVcc] = useState(e0.vcc);
  const [r1, setR1] = useState(e0.r1);
  const [r2, setR2] = useState(e0.r2);
  const [rc, setRc] = useState(e0.rc);
  const [re, setRe] = useState(e0.re);
  const [rl, setRl] = useState(e0.rl);
  const [rs, setRs] = useState(e0.rs);
  const [beta, setBeta] = useState(e0.beta);
  const [width, setWidth] = useState(320);
  const parsed = parseCeAmp(method, bypassed, vcc, r1, r2, rc, re, rl, rs, beta);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CeAmpResult>(() => solveCeAmp(parseCeAmp(e0.method, e0.bypassed, e0.vcc, e0.r1, e0.r2, e0.rc, e0.re, e0.rl, e0.rs, e0.beta).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCeAmp(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (x: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 96 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );
  const choose = (x: Ex) => {
    setMethod(x.method);
    setBypassed(x.bypassed);
    setVcc(x.vcc);
    setR1(x.r1);
    setR2(x.r2);
    setRc(x.rc);
    setRe(x.re);
    setRl(x.rl);
    setRs(x.rs);
    setBeta(x.beta);
  };

  return (
    <Screen title="Common-emitter amplifier" subtitle="Small-signal voltage gain, input and output impedance of a voltage-divider biased transistor stage, by the re model." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={method === x.method && bypassed === x.bypassed && vcc === x.vcc && r1 === x.r1 && r2 === x.r2 && rc === x.rc && re === x.re && rl === x.rl && rs === x.rs && beta === x.beta}
                  onPress={() => choose(x)}
                  testID={`ce-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Approximate DC" selected={method === 'approx'} onPress={() => setMethod('approx')} testID="ce-method-approx" />
              <Chip label="Exact DC (Thévenin)" selected={method === 'exact'} onPress={() => setMethod('exact')} testID="ce-method-exact" />
              <Chip label="RE bypassed" selected={bypassed} onPress={() => setBypassed(true)} testID="ce-bypass-yes" />
              <Chip label="RE not bypassed" selected={!bypassed} onPress={() => setBypassed(false)} testID="ce-bypass-no" />
            </Row>
            <Row wrap gap={space.sm}>
              {field('VCC (V)', vcc, setVcc, 'ce-vcc')}
              {field('R1 (kΩ)', r1, setR1, 'ce-r1')}
              {field('R2 (kΩ)', r2, setR2, 'ce-r2')}
              {field('β', beta, setBeta, 'ce-beta')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('RC (kΩ)', rc, setRc, 'ce-rc')}
              {field('RE (kΩ)', re, setRe, 'ce-re')}
              {field('RL (kΩ), 0 = none', rl, setRl, 'ce-rl')}
              {field('Rs (kΩ), 0 = none', rs, setRs, 'ce-rs')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ce-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ce-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ce-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The stage and its signals</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Common-emitter circuit with R1 and R2 biasing the base at ${showCe(r.vb)} volts, the collector at ${showCe(r.vc)} volts and the emitter at ${showCe(r.ve)} volts, RE ${r.input.bypassed ? 'bypassed by a capacitor' : 'not bypassed'}. The output is the input multiplied by ${showCe(r.av)}, so it is inverted.`}
            >
              <Schematic r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Input side and vi" />
              <LegendItem color={c.warning} mark="━" label="Output side and vo" />
              <LegendItem color={c.secondary} mark="━" label="Emitter bypass capacitor" />
            </Row>
            <T variant="caption" tone="faint">The input wave is drawn smaller in proportion to the gain (up to a limit), so the output is always the same height.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Bias first: the DC emitter current sets re = 26 mV / IE, and re sets the small-signal gain. A transistor that is saturated or cut off cannot amplify at all.'}</T>
            <T variant="small">{'Bypassed RE: Av = −(RC ‖ RL)/re, large but dependent on temperature and β through IE. Unbypassed: Av ≈ −RC/RE, smaller but steady, and the input impedance rises to about β·RE.'}</T>
            <T variant="small">{'The minus sign is the 180° phase shift: the collector voltage falls when the base voltage rises. A source resistance and a load both lower the gain you actually see.'}</T>
            <T variant="caption" tone="faint">
              {'Mid-band only (coupling and bypass capacitors are short circuits, transistor capacitances ignored); VBE = 0.7 V, VT = 26 mV at room temperature, ro ignored, β(re + RE) used for (β + 1)(re + RE); signals small enough to stay in the active region.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ceamp" />
      </Stack>
    </Screen>
  );
}
