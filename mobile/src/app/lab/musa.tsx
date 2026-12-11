import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { musaIntensityAtTime, parseMusa, sig4, solveMusa, type MusaModel, type MusaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  model: MusaModel;
  lambda0: string;
  param: string;
  failures: string;
  target: string;
  time: string;
}

const EXAMPLES: Example[] = [
  { label: 'Basic: 200 failures expected', model: 'basic', lambda0: '20', param: '200', failures: '100', target: '5', time: '20' },
  { label: 'Logarithmic: θ = 0.02', model: 'log', lambda0: '20', param: '0.02', failures: '50', target: '2', time: '20' },
  { label: 'Target already met', model: 'basic', lambda0: '10', param: '100', failures: '80', target: '3', time: '10' },
  { label: 'Large system', model: 'basic', lambda0: '50', param: '1000', failures: '200', target: '1', time: '30' },
];

/** Failure intensity against execution time, with the present point, the target and the extra time between them. */
function Curve({ r, width }: { r: MusaResult; width: number }) {
  const { c } = useTheme();
  const { model, lambda0, param, time } = r.input;
  const h = 210;
  const left = 40;
  const bottom = 30;
  const top = 12;
  const plotW = Math.max(80, width - left - 10);
  const plotH = h - top - bottom;
  const tMax = Math.max(1, r.targetTime * 1.2, time * 1.1, r.presentTime * 1.4);
  const x = (t: number) => left + (t / tMax) * plotW;
  const y = (l: number) => top + plotH - (l / lambda0) * plotH;
  const points = Array.from({ length: 81 }, (_, i) => {
    const t = (i / 80) * tMax;
    return `${x(t).toFixed(1)},${y(musaIntensityAtTime(model, lambda0, param, t)).toFixed(1)}`;
  }).join(' ');
  const target = r.input.target;
  return (
    <Svg width={width} height={h}>
      <G>
        {!r.met ? <Rect x={x(r.presentTime)} y={top} width={Math.max(1, x(r.targetTime) - x(r.presentTime))} height={plotH} fill={c.warning} fillOpacity={0.14} /> : null}
        <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeOpacity={0.5} />
        <Line x1={left} y1={top + plotH} x2={left + plotW} y2={top + plotH} stroke={c.text} strokeOpacity={0.5} />
        <SvgText x={left - 4} y={top + 4} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(lambda0)}
        </SvgText>
        <SvgText x={left - 4} y={top + plotH} fontSize={10} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={left + plotW} y={h - 14} fontSize={10} fill={c.text} textAnchor="end">
          {`${sig4(tMax)} CPU h`}
        </SvgText>
        <SvgText x={left + 4} y={h - 4} fontSize={10} fill={c.text}>
          execution time τ →
        </SvgText>
        {target <= lambda0 ? <Line x1={left} y1={y(target)} x2={left + plotW} y2={y(target)} stroke={c.warning} strokeDasharray="5 4" strokeWidth={1.5} /> : null}
        <Polyline points={points} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
        <Line x1={x(time)} y1={top} x2={x(time)} y2={top + plotH} stroke={c.secondary} strokeDasharray="2 3" strokeWidth={1.5} />
        <Circle cx={x(time)} cy={y(r.intensityAt)} r={4.5} fill={c.secondary} />
        <Circle cx={x(r.presentTime)} cy={y(r.present)} r={6} fill={c.accent} stroke={c.text} strokeWidth={1} />
        {!r.met ? <Circle cx={x(r.targetTime)} cy={y(target)} r={5.5} fill={c.warning} stroke={c.text} strokeWidth={1} /> : null}
      </G>
    </Svg>
  );
}

export default function MusaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [model, setModel] = useState<MusaModel>(e0.model);
  const [lambda0, setLambda0] = useState(e0.lambda0);
  const [param, setParam] = useState(e0.param);
  const [failures, setFailures] = useState(e0.failures);
  const [target, setTarget] = useState(e0.target);
  const [time, setTime] = useState(e0.time);
  const [width, setWidth] = useState(320);
  const parsed = parseMusa(model, lambda0, param, failures, target, time);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MusaResult>(() => solveMusa(parseMusa(e0.model, e0.lambda0, e0.param, e0.failures, e0.target, e0.time).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMusa(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setModel(e.model);
    setLambda0(e.lambda0);
    setParam(e.param);
    setFailures(e.failures);
    setTarget(e.target);
    setTime(e.time);
  };

  return (
    <Screen title="Musa reliability growth models" subtitle="Failure intensity falls as bugs are found and fixed: where it is now, how many more failures and CPU hours reach a target, and what to expect over time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={model === e.model && lambda0 === e.lambda0 && param === e.param && failures === e.failures && target === e.target && time === e.time}
                  onPress={() => apply(e)}
                  testID={`musa-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Basic model" selected={model === 'basic'} onPress={() => setModel('basic')} testID="musa-basic" />
              <Chip label="Logarithmic Poisson model" selected={model === 'log'} onPress={() => setModel('log')} testID="musa-log" />
            </Row>
            <Input label="Initial failure intensity λ0 (failures per CPU hour)" value={lambda0} onChangeText={setLambda0} keyboardType="decimal-pad" testID="musa-lambda0" />
            <Input
              label={model === 'basic' ? 'Total failures expected in infinite time ν0' : 'Failure intensity decay parameter θ (per failure)'}
              value={param}
              onChangeText={setParam}
              keyboardType="decimal-pad"
              testID="musa-param"
            />
            <Input label="Failures experienced so far μ" value={failures} onChangeText={setFailures} keyboardType="decimal-pad" testID="musa-failures" />
            <Input label="Target failure intensity λF (failures per CPU hour)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" testID="musa-target" />
            <Input label="Execution time to look at τ (CPU hours from the start)" value={time} onChangeText={setTime} keyboardType="decimal-pad" testID="musa-time" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="musa-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="musa-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="musa-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Failure intensity over execution time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Failure intensity falls from ${sig4(r.input.lambda0)} at the start. It is ${sig4(r.present)} now, at ${sig4(r.presentTime)} CPU hours.${r.met ? ' The target is already met.' : ` It reaches the target ${sig4(r.input.target)} at ${sig4(r.targetTime)} CPU hours.`} At ${sig4(r.input.time)} CPU hours it is ${sig4(r.intensityAt)}.`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label={`Now: ${sig4(r.present)} at ${sig4(r.presentTime)} h`} />
              <LegendItem color={c.warning} mark="▬" label={r.met ? 'Target (already met)' : `Target and the extra ${sig4(r.moreTime)} h`} />
              <LegendItem color={c.secondary} mark="●" label={`τ = ${sig4(r.input.time)} h`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Basic model: every failure fixed removes the same amount of intensity, λ0/ν0, so λ falls in a straight line with failures and exponentially with execution time. It assumes a finite number of failures ν0.'}</T>
            <T variant="small">{'Logarithmic Poisson model: early fixes remove more intensity than later ones (λ = λ0 e^(−θμ)), so failures keep coming without limit, only more and more slowly.'}</T>
            <T variant="small">{'Time here is execution (CPU) time, not calendar time. Halving the intensity costs more CPU hours each time, which is why the last stretch of testing is the slowest.'}</T>
            <T variant="caption" tone="faint">
              {'Assumes fixes are perfect and add no new faults, and the program runs under its operational profile. λ0, ν0 and θ would normally be estimated from failure data; here you type them in.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="musa" />
      </Stack>
    </Screen>
  );
}
