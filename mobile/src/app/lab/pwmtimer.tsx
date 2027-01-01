import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { PWMTIMER_EXAMPLES, fmtPwmTimer, pwmTimerTime, parsePwmTimer, solvePwmTimer, type PwmTimerFields, type PwmTimerResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const LEFT = 44;
const TOP = 16;
const LOW = 116;
const HIGH_Y = 142;
const FLOOR = 184;

/** Two periods of the counter, the compare value, and the output under it. */
function Waves({ r }: { r: PwmTimerResult }) {
  const { c } = useTheme();
  const span = (W - LEFT - 8) / 2;
  const share = r.duty / 100;
  const level = LOW - share * (LOW - TOP);
  const starts = [LEFT, LEFT + span];
  const ramp = starts.map((x) => `${x === LEFT ? 'M' : 'L'} ${x} ${LOW} L ${x + span} ${TOP}`).join(' ');
  const out = share <= 0 ? `M ${LEFT} ${FLOOR} H ${W - 8}` : share >= 1 ? `M ${LEFT} ${HIGH_Y} H ${W - 8}` : starts.map((x) => `${x === LEFT ? 'M' : 'L'} ${x} ${x === LEFT ? HIGH_Y : FLOOR} V ${HIGH_Y} H ${x + share * span} V ${FLOOR} H ${x + span}`).join(' ');
  return (
    <Svg width={W} height={FLOOR + 24}>
      <G>
        {starts.map((x) => (
          <Rect key={x} x={x} y={TOP} width={share * span} height={FLOOR - TOP} fill={c.accent} fillOpacity={0.12} />
        ))}
        <Path d={`${ramp}`} fill="none" stroke={c.secondary} strokeWidth={2.4} />
        <Line x1={LEFT} y1={level} x2={W - 8} y2={level} stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" />
        <Path d={out} fill="none" stroke={c.accent} strokeWidth={3} />
        <SvgText x={LEFT - 6} y={TOP + 5} fontSize={11} textAnchor="end" fill={c.text}>
          {String(r.top)}
        </SvgText>
        <SvgText x={LEFT - 6} y={LOW + 4} fontSize={11} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <SvgText x={LEFT - 6} y={(HIGH_Y + FLOOR) / 2 + 4} fontSize={11} textAnchor="end" fill={c.text}>
          out
        </SvgText>
        <SvgText x={LEFT + span} y={FLOOR + 18} fontSize={12} textAnchor="middle" fill={c.text}>
          {`one period = ${pwmTimerTime(r.period)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

const START = PWMTIMER_EXAMPLES[0]!.fields;

export default function PwmTimerLab() {
  const { c } = useTheme();
  const [t, setT] = useState<PwmTimerFields>(START);
  const parsed = parsePwmTimer(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PwmTimerResult>(() => solvePwmTimer(parsePwmTimer(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePwmTimer(parsed.values));
  const r = last;
  const f = fmtPwmTimer;

  return (
    <Screen title="PWM from a counter" subtitle="A counter and a comparator turn one fast clock into pulses of any width." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {PWMTIMER_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`pwm-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Clock (MHz)" value={t.clock} onChangeText={(clock) => setT({ ...t, clock })} keyboardType="decimal-pad" testID="pwm-clock" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Wanted (Hz)" value={t.freq} onChangeText={(freq) => setT({ ...t, freq })} keyboardType="decimal-pad" testID="pwm-freq" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Duty cycle (%)" value={t.duty} onChangeText={(duty) => setT({ ...t, duty })} keyboardType="decimal-pad" testID="pwm-duty" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Supply (V)" value={t.supply} onChangeText={(supply) => setT({ ...t, supply })} keyboardType="decimal-pad" testID="pwm-supply" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="8-bit counter" selected={t.bits === 8} onPress={() => setT({ ...t, bits: 8 })} testID="pwm-8" />
              <Chip label="16-bit counter" selected={t.bits === 16} onPress={() => setT({ ...t, bits: 16 })} testID="pwm-16" />
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Prescaler 1, 8, 64, 256, 1024" selected={!t.free} onPress={() => setT({ ...t, free: false })} testID="pwm-set" />
              <Chip label="Any prescaler" selected={t.free} onPress={() => setT({ ...t, free: true })} testID="pwm-any" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pwm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pwm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Counter and output</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`The counter climbs from 0 to ${r.top} twice. The output is high while it is below ${r.compare}, which is ${f(r.duty)} percent of each period.`} style={{ alignItems: 'center' }}>
              <Waves r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="/" label="counter" />
              <LegendItem color={c.warning} mark="- -" label={`compare value ${r.compare}`} />
              <LegendItem color={c.accent} mark="▔" label="output" />
            </Row>
            <T variant="small" testID="pwm-time">{`High for ${pwmTimerTime(r.high)} of every ${pwmTimerTime(r.period)}. The average is ${f(r.average)} V, and one step changes it by ${f(r.stepVolts)} V.`}</T>
            {r.capped ? <T variant="small" testID="pwm-capped">{`All ${r.counts} counts are in use, and the register ends at ${r.top}, so the output is low for one count in every period.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Choosing the numbers</T>
            <T variant="small" testID="pwm-work">{`${f(r.input.clock)} MHz / ${r.prescaler} gives a tick of ${pwmTimerTime(r.tick)}. ${r.counts} ticks make one period, so the real frequency is ${f(r.freq)} Hz (${Math.abs(r.freqError) < 1e-9 ? 'exact' : `${f(r.freqError)} % off`}).`}</T>
            <MonoTable label="Counts in one period for each prescaler" header={['prescaler', 'counts', 'fits?']} rows={r.rows.map((q) => [String(q.prescaler), String(q.counts), q.fits ? 'yes' : q.counts < 2 ? 'too few' : 'too many'])} testID="pwm-table" />
            <T variant="small">{`${r.counts} counts are worth ${f(r.resolution)} bits of resolution. The smallest prescaler that fits leaves the most counts.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"f = clock / (prescaler · (top + 1))\nduty = compare / (top + 1)\naverage = duty · supply"}
            </T>
            <T variant="small">{"Write top, not the number of counts, into the register. The count 0 takes one tick too, so a top of 999 gives 1000 ticks. Forgetting this is the usual mistake."}</T>
            <T variant="small">{"Frequency and fineness pull against each other. At the same clock, double the frequency leaves half the steps."}</T>
            <T variant="small">{"The load does the averaging: an eye for an LED, the inductance of a motor, or a filter of a resistor and a capacitor. The pulses must be fast enough for it."}</T>
            <T variant="small">{"A servo motor does not look at the average. It reads the length of the pulse, usually between 1 ms and 2 ms."}</T>
            <T variant="caption" tone="faint">
              {"The counter only counts up, and the compare value acts at once. Real timers have more modes, and some are high while the count is equal to the compare value too, which adds one tick. Switching is taken as instant."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pwmtimer" />
      </Stack>
    </Screen>
  );
}
