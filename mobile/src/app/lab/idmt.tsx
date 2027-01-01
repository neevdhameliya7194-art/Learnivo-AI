import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { IDMT_CURVES, idmtTime, parseIdmt, showIdmt, solveIdmt, type IdmtCurveId, type IdmtResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two feeders', curve: 'si', fault: '2000', ct1: '200', ps1: '100', tms1: '0.1', ct2: '400', ps2: '100', margin: '0.4' },
  { label: 'Very inverse', curve: 'vi', fault: '2000', ct1: '200', ps1: '100', tms1: '0.2', ct2: '400', ps2: '100', margin: '0.4' },
  { label: 'Extremely inverse', curve: 'ei', fault: '2000', ct1: '200', ps1: '100', tms1: '0.5', ct2: '400', ps2: '100', margin: '0.3' },
  { label: 'Dial too short', curve: 'ei', fault: '3000', ct1: '200', ps1: '100', tms1: '0.1', ct2: '400', ps2: '50', margin: '0.5' },
] satisfies { label: string; curve: IdmtCurveId; fault: string; ct1: string; ps1: string; tms1: string; ct2: string; ps2: string; margin: string }[];

/** Trip time against current for both relays, both axes logarithmic. */
function TimeCurrent({ r, width }: { r: IdmtResult; width: number }) {
  const { c } = useTheme();
  const { fault, tms1, curve } = r.input;
  const left = 38;
  const right = width - 10;
  const [top, bottom] = [22, 226];
  const iLow = r.pickup1 * 0.8;
  const iHigh = fault * 1.6;
  const tLow = Math.min(0.1, r.t1 / 2);
  const tHigh = Math.max(20, r.t2 * 3);
  const x = (i: number) => left + (Math.log(i / iLow) / Math.log(iHigh / iLow)) * (right - left);
  const y = (t: number) => bottom - (Math.log(t / tLow) / Math.log(tHigh / tLow)) * (bottom - top);
  const line = (tms: number, pickup: number) =>
    Array.from({ length: 121 }, (_, k) => pickup * 1.0005 * (iHigh / pickup) ** ((k / 120) ** 2))
      .map((i) => ({ i, t: idmtTime(curve, tms, i / pickup) }))
      .filter((p) => p.t <= tHigh && p.t >= tLow)
      .map((p) => `${x(p.i).toFixed(1)},${y(p.t).toFixed(1)}`)
      .join(' ');
  const ticksT = [0.01, 0.1, 1, 10, 100].filter((t) => t >= tLow && t <= tHigh);
  const ticksI = [1, 10, 100, 1000, 10000, 100000].flatMap((p) => [p, 2 * p, 5 * p]).filter((i) => i >= iLow && i <= iHigh);
  const every = Math.ceil(ticksI.length / 5);
  return (
    <Svg width={width} height={264}>
      {ticksT.map((t) => (
        <G key={t}>
          <Line x1={left} y1={y(t)} x2={right} y2={y(t)} stroke={c.border} strokeWidth={1} />
          <SvgText x={left - 5} y={y(t) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {String(t)}
          </SvgText>
        </G>
      ))}
      {ticksI.map((i, k) => (
        <G key={i}>
          <Line x1={x(i)} y1={top} x2={x(i)} y2={bottom} stroke={c.border} strokeWidth={1} />
          {k % every === 0 ? (
            <SvgText x={x(i)} y={bottom + 15} fontSize={11} textAnchor="middle" fill={c.text}>
              {String(i)}
            </SvgText>
          ) : null}
        </G>
      ))}
      <Line x1={x(fault)} y1={top} x2={x(fault)} y2={bottom} stroke={c.danger} strokeWidth={2} strokeDasharray="6,4" />
      <Polyline points={line(tms1, r.pickup1)} fill="none" stroke={c.accent} strokeWidth={3} />
      <Polyline points={line(r.tms2, r.pickup2)} fill="none" stroke={c.secondary} strokeWidth={3} />
      <Line x1={x(fault)} y1={y(r.t1)} x2={x(fault)} y2={y(r.t2)} stroke={c.warning} strokeWidth={5} />
      <Circle cx={x(fault)} cy={y(r.t1)} r={5.5} fill={c.accent} stroke={c.text} strokeWidth={1.5} />
      <Circle cx={x(fault)} cy={y(r.t2)} r={5.5} fill={c.secondary} stroke={c.text} strokeWidth={1.5} />
      <SvgText x={2} y={12} fontSize={11} fill={c.text}>
        trip time (s)
      </SvgText>
      <SvgText x={(left + right) / 2} y={bottom + 32} fontSize={11} textAnchor="middle" fill={c.text}>
        current (A) →
      </SvgText>
    </Svg>
  );
}

export default function IdmtLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<Omit<(typeof EXAMPLES)[number], 'label' | 'curve'> & { curve: IdmtCurveId }>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseIdmt(f.curve, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveIdmt(parseIdmt(e0.curve, e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveIdmt(parsed.values));
  const field = (key: Exclude<keyof typeof f, 'curve'>, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={`id-${key}`} />
    </View>
  );

  return (
    <Screen title="Overcurrent relays" subtitle="The relay next to the fault must trip first. The backup waits just long enough." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={(Object.keys(e) as (keyof typeof e)[]).every((k) => e[k] === f[k])} onPress={() => setF(e)} testID={`id-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Curve of both relays</T>
            <Row wrap gap={space.xs}>
              {IDMT_CURVES.map((k) => (
                <Chip key={k.id} label={k.name} selected={f.curve === k.id} onPress={() => setF({ ...f, curve: k.id })} testID={`id-curve-${k.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('fault', 'Fault current (A)')}
              {field('margin', 'Margin (s)')}
            </Row>
            <T variant="smallStrong">R1, next to the fault</T>
            <Row gap={space.sm}>
              {field('ct1', 'CT (A)')}
              {field('ps1', 'Plug (%)')}
              {field('tms1', 'TMS')}
            </Row>
            <T variant="smallStrong">R2, the backup nearer to the source</T>
            <Row gap={space.sm}>
              {field('ct2', 'CT (A)')}
              {field('ps2', 'Plug (%)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="id-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="id-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Trip time against current. At ${showIdmt(r.input.fault)} amperes R1 trips after ${showIdmt(r.t1)} seconds and R2 after ${showIdmt(r.t2)} seconds.`}
            >
              <TimeCurrent r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="R1" label="next to the fault" />
              <LegendItem color={c.secondary} mark="R2" label="backup" />
              <LegendItem color={c.warning} mark="|" label="time between them" />
              <LegendItem color={c.danger} mark="¦" label="fault current" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.working.map((w) => (
              <T key={w} variant="small" testID="id-working">
                {w}
              </T>
            ))}
            {r.psm1 > 20 ? (
              <T variant="small" tone="danger" testID="id-flat">
                {`PSM ${showIdmt(r.psm1)} is above 20. Many real relays do not get any faster there, so check the data sheet.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'PSM = fault current ÷ pickup current\nt = TMS · k ÷ (PSM^α − 1)\nstandard:  k 0.14  α 0.02\nvery:      k 13.5  α 1\nextremely: k 80    α 2'}
            </T>
            <T variant="small">The plug setting decides at which current the relay starts. The TMS decides how long it then waits.</T>
            <T variant="small">The margin (0.3 to 0.5 s) covers the opening time of the first breaker, the overshoot of the relay, errors, and some safety.</T>
            <T variant="small">Grade at the largest fault current. With the same curve and a pickup of R2 that is not lower, the gap is only wider for smaller faults.</T>
            <T variant="caption" tone="faint">
              Two relays in a line fed from one side, with the same curve type (IEC 60255). Load current, the smallest fault, earth faults, instantaneous elements and CT saturation are not checked.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="idmt" />
      </Stack>
    </Screen>
  );
}
