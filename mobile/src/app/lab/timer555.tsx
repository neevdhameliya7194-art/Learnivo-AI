import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseTimer555, showTime555, solveTimer555, TIMER555_MODES, type Timer555Mode, type Timer555Result } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; mode: Timer555Mode; r1: string; r2: string; c: string; vcc: string }[] = [
  { label: 'LED flasher', mode: 'astable', r1: '10', r2: '68', c: '10', vcc: '9' },
  { label: 'Tone near 440 Hz', mode: 'astable', r1: '1', r2: '16', c: '0.1', vcc: '9' },
  { label: '1 kHz square wave', mode: 'diode', r1: '7.2', r2: '7.2', c: '0.1', vcc: '5' },
  { label: 'One-shot pulse', mode: 'mono', r1: '100', r2: '', c: '1', vcc: '12' },
];

const sig = (x: number) => String(Number(x.toPrecision(4)));

/** Capacitor voltage with the two comparator levels, and the output square wave below it. */
function Waves({ r, width }: { r: Timer555Result; width: number }) {
  const { c } = useTheme();
  const left = 40;
  const right = 10;
  const vTop = 12;
  const vH = 120;
  const oTop = vTop + vH + 26;
  const oH = 40;
  const height = oTop + oH + 24;
  const tEnd = r.phases.at(-1)!.end;
  const w = Math.max(60, width - left - right);
  const X = (t: number) => left + (t / tEnd) * w;
  const vcc = r.input.vcc;
  const Y = (v: number) => vTop + vH - (v / vcc) * vH;
  let d = '';
  for (const p of r.phases) {
    for (let k = 0; k <= 40; k++) {
      const t = p.start + ((p.end - p.start) * k) / 40;
      const v = p.target + (p.from - p.target) * Math.exp(-(t - p.start) / p.tau);
      d += `${d ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(v).toFixed(1)} `;
    }
  }
  let o = '';
  for (const p of r.phases) {
    const y = p.high ? oTop + 4 : oTop + oH;
    o += `${o ? 'L' : 'M'}${X(p.start).toFixed(1)} ${y} L${X(p.end).toFixed(1)} ${y} `;
  }
  const mono = r.input.mode === 'mono';
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={left} y1={vTop} x2={left} y2={vTop + vH} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={vTop + vH} x2={left + w} y2={vTop + vH} stroke={c.text} strokeWidth={1} />
        {[1 / 3, 2 / 3].map((f) => (
          <G key={f}>
            <Line x1={left} y1={Y(vcc * f)} x2={left + w} y2={Y(vcc * f)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 4" />
            <SvgText x={left - 4} y={Y(vcc * f) + 4} fontSize={10} fill={c.text} textAnchor="end">
              {f < 0.5 ? '⅓Vcc' : '⅔Vcc'}
            </SvgText>
          </G>
        ))}
        <SvgText x={left - 4} y={vTop + 8} fontSize={10} fill={c.text} textAnchor="end">
          {`${sig(vcc)} V`}
        </SvgText>
        <SvgText x={left + 4} y={vTop + 10} fontSize={11} fill={c.text}>
          v_C
        </SvgText>
        <Path d={d} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <SvgText x={left - 4} y={oTop + oH / 2 + 4} fontSize={11} fill={c.text} textAnchor="end">
          out
        </SvgText>
        <Path d={o} stroke={c.warning} strokeWidth={2.5} fill="none" />
        {mono ? (
          <SvgText x={X(r.phases[1]!.start)} y={oTop - 6} fontSize={11} fill={c.text} textAnchor="middle">
            ▼ trigger
          </SvgText>
        ) : null}
        <SvgText x={left} y={height - 6} fontSize={10} fill={c.text}>
          0
        </SvgText>
        <SvgText x={left + w} y={height - 6} fontSize={10} fill={c.text} textAnchor="end">
          {showTime555(tEnd)}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function Timer555Lab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<Timer555Mode>(e0.mode);
  const [r1, setR1] = useState(e0.r1);
  const [r2, setR2] = useState(e0.r2);
  const [cap, setCap] = useState(e0.c);
  const [vcc, setVcc] = useState(e0.vcc);
  const [width, setWidth] = useState(320);
  const parsed = parseTimer555(mode, r1, r2, cap, vcc);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Timer555Result>(() => solveTimer555(parseTimer555(e0.mode, e0.r1, e0.r2, e0.c, e0.vcc).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTimer555(parsed.values));
  const r = last;
  const mono = r.input.mode === 'mono';

  return (
    <Screen title="555 timer" subtitle="An astable oscillator or a monostable one-shot from two resistors and a capacitor: times, frequency, duty cycle and the capacitor voltage between ⅓Vcc and ⅔Vcc." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && r1 === e.r1 && (e.mode === 'mono' || r2 === e.r2) && cap === e.c && vcc === e.vcc}
                  onPress={() => {
                    setMode(e.mode);
                    setR1(e.r1);
                    if (e.mode !== 'mono') setR2(e.r2);
                    setCap(e.c);
                    setVcc(e.vcc);
                  }}
                  testID={`t5-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {TIMER555_MODES.map((m) => (
                <Chip key={m.id} label={m.name} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`t5-mode-${m.id}`} />
              ))}
            </Row>
            <Input label={mode === 'mono' ? 'R (kΩ)' : 'R1 (kΩ), from Vcc to the discharge pin'} value={r1} onChangeText={setR1} keyboardType="decimal-pad" testID="t5-r1" />
            {mode !== 'mono' ? <Input label="R2 (kΩ), from discharge to the capacitor" value={r2} onChangeText={setR2} keyboardType="decimal-pad" testID="t5-r2" /> : null}
            <Input label="C (µF)" value={cap} onChangeText={setCap} keyboardType="decimal-pad" testID="t5-c" />
            <Input label="Supply Vcc (V)" value={vcc} onChangeText={setVcc} keyboardType="decimal-pad" testID="t5-vcc" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="t5-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="t5-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{mono ? 'One pulse' : 'Start-up and three cycles'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={mono ? `After a trigger the capacitor charges from 0 to two thirds of Vcc in ${showTime555(r.tHigh)} while the output is high, then it is discharged.` : `The capacitor charges from 0 to two thirds of Vcc, then swings between one third and two thirds of Vcc: high for ${showTime555(r.tHigh)}, low for ${showTime555(r.tLow)}.`}
            >
              <Waves r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Capacitor voltage" />
              <LegendItem color={c.warning} mark="━" label="Output (pin 3)" />
              <LegendItem color={c.secondary} mark="┅" label="Comparator levels" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`t5-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Astable: high for 0.693(R1 + R2)C while C charges, low for 0.693 R2 C while it discharges, so f = 1.44 / ((R1 + 2R2)C) and the duty cycle (R1 + R2)/(R1 + 2R2) is always above 50%.'}</T>
            <T variant="small">{'A diode across R2 makes C charge through R1 alone, so the high time becomes 0.693 R1 C and a 50% (or lower) duty cycle is possible.'}</T>
            <T variant="small">{'Monostable: one trigger gives one pulse of T = RC ln 3 ≈ 1.1RC, whatever the supply voltage, because the thresholds are fractions of Vcc.'}</T>
            <T variant="caption" tone="faint">
              {'An ideal 555: thresholds exactly ⅓ and ⅔ of Vcc, no comparator delay, no leakage, an instant discharge and no diode drop. Real parts drift a few per cent; electrolytic capacitors can be 20% off their marking.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="timer555" />
      </Stack>
    </Screen>
  );
}
