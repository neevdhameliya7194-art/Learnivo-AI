import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { CURMIRROR_EXAMPLES, CURMIRROR_LIMITS, fmtMirror, mirrorAmps, mirrorCurrent, mirrorOhms, parseCurMirror, solveCurMirror, type CurMirrorResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { vcc: string; r: string; vbe: string; beta: string; va: string; ratio: string; vout: string };

/** Q1 with its base tied to its collector, Q2 beside it, the resistor above Q1. */
function Circuit({ r }: { r: CurMirrorResult }) {
  const { c } = useTheme();
  const wire = { stroke: c.textMuted, strokeWidth: 1.5 };
  // An npn transistor with its base bar at x; side −1 puts the collector and emitter on the left.
  const npn = (x: number, side: 1 | -1, name: string) => (
    <G key={name}>
      <Line x1={x} y1={122} x2={x} y2={158} stroke={c.text} strokeWidth={3} />
      <Line x1={x} y1={132} x2={x + side * 24} y2={114} {...wire} />
      <Line x1={x} y1={148} x2={x + side * 24} y2={166} {...wire} />
      <Line x1={x + side * 24} y1={166} x2={x + side * 13} y2={163} stroke={c.text} strokeWidth={2} />
      <Line x1={x + side * 24} y1={166} x2={x + side * 18} y2={156} stroke={c.text} strokeWidth={2} />
      <Line x1={x + side * 24} y1={166} x2={x + side * 24} y2={190} {...wire} />
      <SvgText x={x + side * 32} y={144} fontSize={12} fontWeight="700" textAnchor={side === 1 ? 'start' : 'end'} fill={c.text}>
        {name}
      </SvgText>
    </G>
  );
  return (
    <Svg width={300} height={206}>
      <G>
        <Line x1={60} y1={18} x2={130} y2={18} stroke={c.text} strokeWidth={2} />
        <SvgText x={95} y={12} fontSize={11} textAnchor="middle" fill={c.text}>
          {`VCC ${fmtMirror(r.input.vcc)} V`}
        </SvgText>
        <Line x1={95} y1={18} x2={95} y2={32} {...wire} />
        <Rect x={87} y={32} width={16} height={38} fill="none" stroke={c.text} strokeWidth={1.5} />
        <SvgText x={80} y={55} fontSize={11} textAnchor="end" fill={c.text}>
          {mirrorOhms(r.input.r)}
        </SvgText>
        <Line x1={95} y1={70} x2={95} y2={114} {...wire} />
        <SvgText x={86} y={94} fontSize={11} textAnchor="end" fill={c.secondary}>
          {`${mirrorAmps(r.iref)} ↓`}
        </SvgText>
        {npn(119, -1, 'Q1')}
        {npn(181, 1, 'Q2')}
        <Line x1={119} y1={140} x2={181} y2={140} {...wire} />
        <Line x1={95} y1={100} x2={150} y2={100} {...wire} />
        <Line x1={150} y1={100} x2={150} y2={140} {...wire} />
        <Circle cx={95} cy={100} r={3} fill={c.text} />
        <Circle cx={150} cy={140} r={3} fill={c.text} />
        <Line x1={205} y1={50} x2={205} y2={114} {...wire} />
        <Circle cx={205} cy={47} r={4} fill="none" stroke={c.text} strokeWidth={1.5} />
        <SvgText x={205} y={34} fontSize={11} textAnchor="middle" fill={c.text}>
          {`VOUT ${fmtMirror(r.input.vout)} V`}
        </SvgText>
        <SvgText x={214} y={86} fontSize={11} fill={r.saturated ? c.danger : c.accent}>
          {r.saturated ? 'saturated' : `↓ ${mirrorAmps(r.iout)}`}
        </SvgText>
        <Line x1={95} y1={190} x2={205} y2={190} stroke={c.text} strokeWidth={2} />
        <SvgText x={150} y={203} fontSize={11} textAnchor="middle" fill={c.text}>
          {r.input.ratio === 1 ? 'equal areas' : `Q2 has ${r.input.ratio} × the area`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** Output current against output voltage, from 0 to the supply. */
function OutputCurve({ r, width }: { r: CurMirrorResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const H = 190;
  const [left, right, top, bottom] = [54, 10, 12, 30];
  const { vcc, vout } = r.input;
  const max = Math.max(r.ideal, mirrorCurrent(r.input, vcc)) * 1.15;
  const sat = CURMIRROR_LIMITS.vceSat;
  const x = (v: number) => left + (v / vcc) * (w - left - right);
  const y = (i: number) => H - bottom - (i / max) * (H - top - bottom);
  const edge = Math.min(sat, vcc);
  return (
    <Svg width={w} height={H}>
      <G>
        <Rect x={x(0)} y={top} width={x(edge) - x(0)} height={H - top - bottom} fill={c.danger} fillOpacity={0.2} />
        <Line x1={left} y1={H - bottom} x2={w - right} y2={H - bottom} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={left} y1={top} x2={left} y2={H - bottom} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={left} y1={y(r.ideal)} x2={w - right} y2={y(r.ideal)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 4" />
        <Polyline points={`${x(0)},${y(0)} ${x(edge)},${y(mirrorCurrent(r.input, edge))} ${x(vcc)},${y(mirrorCurrent(r.input, vcc))}`} fill="none" stroke={c.accent} strokeWidth={2} />
        {r.saturated ? null : <Circle cx={x(vout)} cy={y(r.iout)} r={5} fill={c.accent} stroke={c.text} strokeWidth={1} />}
        <SvgText x={left - 4} y={y(r.ideal) + 4} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {mirrorAmps(r.ideal)}
        </SvgText>
        <SvgText x={left - 4} y={H - bottom} fontSize={10} textAnchor="end" fill={c.textMuted}>
          0
        </SvgText>
        <SvgText x={w - right} y={H - 14} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {`${fmtMirror(vcc)} V`}
        </SvgText>
        <SvgText x={(left + w - right) / 2} y={H - 4} fontSize={10} textAnchor="middle" fill={c.textMuted}>
          output voltage
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ vcc: e.vcc, r: e.r, vbe: e.vbe, beta: e.beta, va: e.va, ratio: e.ratio, vout: e.vout });
const START = pickFields(CURMIRROR_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseCurMirror(f);
  return v.values ? { r: solveCurMirror(v.values) } : { error: v.error };
};
const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'vcc', label: 'Supply VCC (V)' },
  { key: 'r', label: 'Resistor R (Ω)' },
  { key: 'beta', label: 'Current gain β' },
  { key: 'vbe', label: 'VBE (V)' },
  { key: 'va', label: 'Early voltage VA (V)' },
  { key: 'ratio', label: 'Area ratio N' },
  { key: 'vout', label: 'Output voltage (V)' },
];

export default function CurMirrorLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CurMirrorResult>(() => solve(START).r!);
  // Infinity (no Early effect) is not kept by JSON, so it is written out here.
  const key = (x: CurMirrorResult) => Object.values(x.input).map(String).join('|');
  if (now.r && key(now.r) !== key(last)) setLast(now.r);
  const r = last;
  const fm = fmtMirror;
  const { vcc, vbe, beta, va, ratio, vout } = r.input;
  const early = Number.isFinite(va);

  return (
    <Screen title="Current mirror" subtitle="Set a current once with a resistor, then copy it with a matched transistor." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CURMIRROR_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`cm-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} autoCorrect={false} autoCapitalize="none" testID={`cm-${x.key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="cm-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The circuit</T>
            <View accessible accessibilityRole="image" accessibilityLabel="Transistor Q1 has its base joined to its collector and is fed from the supply through the resistor. Q2 shares its base voltage and has its emitter grounded too, so it carries a matching current from the output." style={{ alignItems: 'center' }}>
              <Circuit r={r} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Step by step</T>
            <T variant="small" testID="cm-step-ref">{`1. IREF = (VCC − VBE) ÷ R = (${fm(vcc)} − ${fm(vbe)}) V ÷ ${mirrorOhms(r.input.r)} = ${mirrorAmps(r.iref)}.`}</T>
            <T variant="small" testID="cm-step-base">{`2. IREF also feeds both bases: ${ratio === 1 ? '' : `${ratio} × `}IREF ÷ (1 + ${ratio + 1}/${fm(beta)}) = ${mirrorAmps(r.afterBase)}, ${fm(Math.abs(r.basePct))}% low.`}</T>
            <T variant="small" testID="cm-step-early">
              {r.saturated
                ? '3. The output is below 0.2 V, so Q2 is saturated and the formula no longer holds.'
                : early
                  ? `3. Early effect: × (1 + (${fm(vout)} − ${fm(vbe)})/${fm(va)}) = ${mirrorAmps(r.iout)}, a change of ${fm(r.earlyPct)}%.`
                  : `3. No Early voltage was given, so the current stays at ${mirrorAmps(r.iout)} whatever the output voltage.`}
            </T>
            <T variant="small" testID="cm-ro">{`Output resistance ro = ${early ? `VA ÷ I = ${mirrorOhms(r.ro)}` : 'infinite'}. The largest load to VCC that keeps Q2 active is ${mirrorOhms(r.maxLoad)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Output current against output voltage</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The output current rises steeply up to 0.2 volts, then stays nearly level, from ${mirrorAmps(mirrorCurrent(r.input, 0.2))} to ${mirrorAmps(mirrorCurrent(r.input, vcc))} at ${fm(vcc)} volts. The ideal is ${mirrorAmps(r.ideal)}.`}
              style={{ alignItems: 'center' }}
            >
              <OutputCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="output current" />
              <LegendItem color={c.secondary} mark="- -" label="ideal, N × IREF" />
              <LegendItem color={c.danger} mark="<" label="below 0.2 V: saturated" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Two matched transistors with the same VBE carry the same collector current. Q1, with its base joined to its collector, turns IREF into that VBE and Q2 turns it back into a current.'}</T>
            <T variant="small">{'IOUT = N·IREF ÷ (1 + (N + 1)/β). For equal transistors that is IREF ÷ (1 + 2/β): about 2% low when β is 100.'}</T>
            <T variant="small">{'The output is a good current source only while Q2 stays active. A higher Early voltage means a flatter curve and a higher output resistance; Wilson and cascode mirrors raise it further.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: matched npn transistors at the same temperature, a fixed VBE, and the Early effect counted on Q2 only, measured from VOUT = VBE. The curve below 0.2 V is a straight-line sketch, not a model of saturation.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="curmirror" />
      </Stack>
    </Screen>
  );
}
