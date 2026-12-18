import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseSchmitt, schSig, solveSchmitt, type SchmittKind, type SchmittResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const KINDS: { id: SchmittKind; label: string }[] = [
  { id: 'inverting', label: 'Inverting' },
  { id: 'noninverting', label: 'Non-inverting' },
];

const EXAMPLES: { label: string; kind: SchmittKind; vsat: string; r1: string; rf: string; vref: string; amp: string }[] = [
  { label: 'Inverting, ±12 V, 10k and 40k', kind: 'inverting', vsat: '12', r1: '10', rf: '40', vref: '0', amp: '5' },
  { label: 'Non-inverting, ±15 V, 10k and 100k', kind: 'noninverting', vsat: '15', r1: '10', rf: '100', vref: '0', amp: '3' },
  { label: 'Inverting with a 2 V reference', kind: 'inverting', vsat: '12', r1: '10', rf: '40', vref: '2', amp: '6' },
  { label: 'Sine too small to switch', kind: 'inverting', vsat: '12', r1: '10', rf: '40', vref: '0', amp: '2' },
];

/** The hysteresis loop: output against input, with arrows showing which way each jump goes. */
function Loop({ r, width }: { r: SchmittResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 340);
  const h = 170;
  const span = Math.max(Math.abs(r.utp), Math.abs(r.ltp), r.input.amp) * 1.25;
  const px = (v: number) => w / 2 + (v / span) * (w / 2 - 14);
  const py = (v: number) => h / 2 - (v / r.input.vsat) * (h / 2 - 22);
  const hi = py(r.input.vsat);
  const lo = py(-r.input.vsat);
  const inv = r.input.kind === 'inverting';
  // Inverting: high on the left until UTP, low on the right until LTP. Non-inverting: the reverse.
  const path = inv
    ? `M${px(-span)},${hi} L${px(r.utp)},${hi} L${px(r.utp)},${lo} M${px(span)},${lo} L${px(r.ltp)},${lo} L${px(r.ltp)},${hi}`
    : `M${px(-span)},${lo} L${px(r.utp)},${lo} L${px(r.utp)},${hi} M${px(span)},${hi} L${px(r.ltp)},${hi} L${px(r.ltp)},${lo}`;
  const arrow = (x: number, down: boolean) => `M${x - 5},${h / 2 + (down ? -4 : 4)} L${x},${h / 2 + (down ? 4 : -4)} L${x + 5},${h / 2 + (down ? -4 : 4)}`;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={8} y1={h / 2} x2={w - 8} y2={h / 2} stroke={c.textMuted} strokeWidth={0.8} />
        <Line x1={w / 2} y1={10} x2={w / 2} y2={h - 10} stroke={c.textMuted} strokeWidth={0.8} />
        <Path d={path} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Path d={arrow(px(r.utp), inv)} stroke={c.accent} strokeWidth={2} fill="none" />
        <Path d={arrow(px(r.ltp), !inv)} stroke={c.accent} strokeWidth={2} fill="none" />
        <SvgText x={px(r.utp) + 4} y={h / 2 + 16} fontSize={10} fill={c.text}>
          {`UTP ${schSig(r.utp)}`}
        </SvgText>
        <SvgText x={px(r.ltp) - 4} y={h / 2 - 8} fontSize={10} fill={c.text} textAnchor="end">
          {`LTP ${schSig(r.ltp)}`}
        </SvgText>
        <SvgText x={w - 10} y={h / 2 - 5} fontSize={10} fill={c.text} textAnchor="end">
          Vin
        </SvgText>
        <SvgText x={inv ? 12 : w - 12} y={hi - 6} fontSize={10} fill={c.text} textAnchor={inv ? 'start' : 'end'}>
          {`+${schSig(r.input.vsat)} V`}
        </SvgText>
        <SvgText x={inv ? w - 12 : 12} y={lo + 14} fontSize={10} fill={c.text} textAnchor={inv ? 'end' : 'start'}>
          {`−${schSig(r.input.vsat)} V`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** Two cycles of the sine input with both thresholds, and the output it produces. */
function Wave({ r, width }: { r: SchmittResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 190;
  const { amp, vsat, kind } = r.input;
  const scale = Math.max(amp, Math.abs(r.utp), Math.abs(r.ltp)) * 1.1;
  const top = 95;
  const px = (deg: number) => 10 + (deg / 720) * (w - 20);
  const pyIn = (v: number) => top / 2 + 4 - (v / scale) * (top / 2 - 6);
  const pyOut = (v: number) => top + 48 - (v / vsat) * 36;
  const sine = Array.from({ length: 145 }, (_, i) => {
    const deg = i * 5;
    return `${i ? 'L' : 'M'}${px(deg).toFixed(1)},${pyIn(amp * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
  }).join(' ');
  // The output in steady state, simulated in 1° steps from a settled start.
  let out = kind === 'inverting' ? vsat : -vsat;
  const level = (vin: number) => {
    if (kind === 'inverting') {
      if (out > 0 && vin > r.utp) out = -vsat;
      else if (out < 0 && vin < r.ltp) out = vsat;
    } else if (out < 0 && vin > r.utp) out = vsat;
    else if (out > 0 && vin < r.ltp) out = -vsat;
    return out;
  };
  for (let d = 0; d < 360; d++) level(amp * Math.sin((d * Math.PI) / 180));
  const pts: string[] = [];
  for (let d = 0; d <= 720; d++) {
    const before = out;
    const now = level(amp * Math.sin((d * Math.PI) / 180));
    if (d && now !== before) pts.push(`L${px(d).toFixed(1)},${pyOut(before).toFixed(1)}`);
    pts.push(`${d ? 'L' : 'M'}${px(d).toFixed(1)},${pyOut(now).toFixed(1)}`);
  }
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={10} y1={pyIn(0)} x2={w - 10} y2={pyIn(0)} stroke={c.textMuted} strokeWidth={0.6} />
        <Line x1={10} y1={pyIn(r.utp)} x2={w - 10} y2={pyIn(r.utp)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
        <Line x1={10} y1={pyIn(r.ltp)} x2={w - 10} y2={pyIn(r.ltp)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 4" />
        <Path d={sine} stroke={c.text} strokeWidth={1.8} fill="none" />
        <Line x1={10} y1={pyOut(0)} x2={w - 10} y2={pyOut(0)} stroke={c.textMuted} strokeWidth={0.6} />
        <Path d={pts.join(' ')} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <SvgText x={12} y={top + 4} fontSize={10} fill={c.text}>
          Output
        </SvgText>
        <SvgText x={12} y={12} fontSize={10} fill={c.text}>
          Input
        </SvgText>
      </G>
    </Svg>
  );
}

export default function SchmittLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<SchmittKind>(e0.kind);
  const [vsat, setVsat] = useState(e0.vsat);
  const [r1, setR1] = useState(e0.r1);
  const [rf, setRf] = useState(e0.rf);
  const [vref, setVref] = useState(e0.vref);
  const [amp, setAmp] = useState(e0.amp);
  const [width, setWidth] = useState(320);
  const parsed = parseSchmitt(kind, vsat, r1, rf, vref, amp);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SchmittResult>(() => solveSchmitt(parseSchmitt(e0.kind, e0.vsat, e0.r1, e0.rf, e0.vref, e0.amp).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSchmitt(parsed.values));
  const r = last;
  const i = r.input;
  const inv = i.kind === 'inverting';

  return (
    <Screen title="Schmitt trigger" subtitle="An op-amp comparator with positive feedback: two thresholds, a hysteresis loop, and a clean square wave from a slow or noisy input." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && vsat === e.vsat && r1 === e.r1 && rf === e.rf && vref === e.vref && amp === e.amp}
                  onPress={() => {
                    setKind(e.kind);
                    setVsat(e.vsat);
                    setR1(e.r1);
                    setRf(e.rf);
                    setVref(e.vref);
                    setAmp(e.amp);
                  }}
                  testID={`sch-example-${n}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={kind === k.id} onPress={() => setKind(k.id)} testID={`sch-kind-${k.id}`} />
              ))}
            </Row>
            <Input label="Saturation voltage ±Vsat (V)" value={vsat} onChangeText={setVsat} keyboardType="decimal-pad" testID="sch-vsat" />
            <Input label={kind === 'inverting' ? 'R1, + input to the reference (kΩ)' : 'R1, signal to the + input (kΩ)'} value={r1} onChangeText={setR1} keyboardType="decimal-pad" testID="sch-r1" />
            <Input label="Rf, output to the + input (kΩ)" value={rf} onChangeText={setRf} keyboardType="decimal-pad" testID="sch-rf" />
            <Input label={kind === 'inverting' ? 'Reference voltage at R1 (V)' : 'Reference voltage on the − input (V)'} value={vref} onChangeText={setVref} keyboardType="numbers-and-punctuation" testID="sch-vref" />
            <Input label="Sine input peak A (V)" value={amp} onChangeText={setAmp} keyboardType="decimal-pad" testID="sch-amp" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sch-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sch-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="sch-working">
              {inv
                ? `V+ = (R1·Vout + Rf·Vref)/(R1 + Rf). UTP = (${schSig(i.r1)} × ${schSig(i.vsat)} + ${schSig(i.rf)} × ${schSig(i.vref)})/(${schSig(i.r1)} + ${schSig(i.rf)}) = ${schSig(r.utp)} V; LTP = (−${schSig(i.r1)} × ${schSig(i.vsat)} + ${schSig(i.rf)} × ${schSig(i.vref)})/(${schSig(i.r1)} + ${schSig(i.rf)}) = ${schSig(r.ltp)} V. Feedback fraction β = R1/(R1 + Rf) = ${schSig(r.beta)}, so the width is 2βVsat = ${schSig(r.width)} V.`
                : `It switches when V+ = (Rf·Vin + R1·Vout)/(R1 + Rf) equals Vref. UTP = (${schSig(i.vref)} × (${schSig(i.r1)} + ${schSig(i.rf)}) + ${schSig(i.r1)} × ${schSig(i.vsat)})/${schSig(i.rf)} = ${schSig(r.utp)} V; LTP = (${schSig(i.vref)} × (${schSig(i.r1)} + ${schSig(i.rf)}) − ${schSig(i.r1)} × ${schSig(i.vsat)})/${schSig(i.rf)} = ${schSig(r.ltp)} V. R1/Rf = ${schSig(r.beta)}, so the width is 2(R1/Rf)Vsat = ${schSig(r.width)} V.`}
            </T>
            <T variant="small" testID="sch-sine">
              {r.switches
                ? `With a sine of peak ${schSig(i.amp)} V the input rises past UTP at ${schSig(r.riseDeg!)}° and falls below LTP at ${schSig(r.fallDeg!)}°, so the output is a square wave that is high for ${schSig(r.dutyHigh! * 100)}% of each cycle.`
                : r.note}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Hysteresis loop</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Output against input: the output jumps at ${schSig(r.utp)} V going up and at ${schSig(r.ltp)} V going down.`}
            >
              <Loop r={r} width={width} />
            </View>
            <T variant="h3">Sine in, square wave out</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={r.switches ? `Two cycles of the sine input and the square wave output, high ${schSig(r.dutyHigh! * 100)}% of the time.` : 'Two cycles of the sine input; the output does not switch.'}>
              <Wave r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="∿" label="Sine input" />
              <LegendItem color={c.warning} mark="┅" label="UTP" />
              <LegendItem color={c.secondary} mark="┅" label="LTP" />
              <LegendItem color={c.accent} mark="━" label="Output" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Positive feedback makes the threshold depend on the output, so there are two: the input must rise past UTP to switch one way and fall below LTP to switch back. Noise smaller than the hysteresis width cannot cause chatter.'}</T>
            <T variant="small">{'Inverting: thresholds β(±Vsat) + (1 − β)Vref with β = R1/(R1 + Rf). Non-inverting: UTP and LTP = Vref(1 + R1/Rf) ± (R1/Rf)Vsat, so the width is 2(R1/Rf)Vsat. A reference shifts the loop without changing its width.'}</T>
            <T variant="small">{'An inverting trigger goes low when the input rises past UTP; a non-inverting one goes high. A plain comparator is the limit Rf → ∞ (no hysteresis).'}</T>
            <T variant="caption" tone="faint">
              {'Ideal op-amp: the output sits exactly at ±Vsat and switches instantly. Real op-amps saturate a volt or two inside the supply rails and have a finite slew rate, so real thresholds and edges differ slightly.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="schmitt" />
      </Stack>
    </Screen>
  );
}
