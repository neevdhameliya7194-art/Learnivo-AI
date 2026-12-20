import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { NTDS_GAPS, parseJmgo, showJmgo, solveJmgo, type JmgoModel, type JmgoResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; model: JmgoModel; gaps: string; mission: string };
const EXAMPLES: Ex[] = [
  { label: 'NTDS data: Jelinski–Moranda', model: 'jm', gaps: NTDS_GAPS, mission: '10' },
  { label: 'NTDS data: Goel–Okumoto', model: 'go', gaps: NTDS_GAPS, mission: '10' },
  { label: 'Times getting longer', model: 'jm', gaps: '7 11 8 10 15 22 20 25 28 35', mission: '20' },
  { label: 'No growth', model: 'jm', gaps: '30 25 20 22 18 15', mission: '10' },
];

const nice = (v: number) => {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 5, 10].map((k) => k * p).find((k) => k >= v)!;
};

/** J–M: each time between failures as a bar with the fitted mean 1/(φ(N − i + 1)) and the next one predicted. */
function GapChart({ r, width }: { r: JmgoResult; width: number }) {
  const { c } = useTheme();
  const h = 210;
  const left = 40;
  const top = 12;
  const bottom = h - 30;
  const right = width - 10;
  const extra = r.growth ? 1 : 0;
  const slots = r.n + extra;
  const next = r.mttf ?? 0;
  const ymax = nice(Math.max(...r.input.gaps, ...r.fitted, next) * 1.05);
  const bw = (right - left) / slots;
  const Y = (v: number) => bottom - (v / ymax) * (bottom - top);
  const X = (i: number) => left + bw * (i + 0.5);
  const line = r.fitted.map((v, i) => `${i ? 'L' : 'M'} ${X(i)} ${Y(v)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      {[0, ymax / 2, ymax].map((v) => (
        <G key={v}>
          <Line x1={left} y1={Y(v)} x2={right} y2={Y(v)} stroke={c.border} strokeWidth={1} />
          <SvgText x={left - 4} y={Y(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {showJmgo(v)}
          </SvgText>
        </G>
      ))}
      {r.input.gaps.map((g, i) => (
        <Rect key={i} x={X(i) - bw * 0.35} y={Y(g)} width={bw * 0.7} height={bottom - Y(g)} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1} />
      ))}
      {r.growth ? (
        <G>
          <Path d={line} stroke={c.secondary} strokeWidth={2} fill="none" />
          <Line x1={X(r.n - 1)} y1={Y(r.fitted[r.n - 1]!)} x2={X(r.n)} y2={Y(next)} stroke={c.secondary} strokeWidth={2} strokeDasharray="5 3" />
          <Circle cx={X(r.n)} cy={Y(next)} r={5} fill={c.warning} fillOpacity={0.4} stroke={c.warning} strokeWidth={2} />
        </G>
      ) : null}
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.text} strokeWidth={1} />
      <SvgText x={X(0)} y={bottom + 13} fontSize={10} textAnchor="middle" fill={c.text}>
        1
      </SvgText>
      <SvgText x={X(r.n - 1)} y={bottom + 13} fontSize={10} textAnchor="middle" fill={c.text}>
        {String(r.n)}
      </SvgText>
      <SvgText x={(left + right) / 2} y={bottom + 26} fontSize={10} textAnchor="middle" fill={c.text}>
        failure number i
      </SvgText>
    </Svg>
  );
}

/** G–O: the failures counted over time as a staircase with m(t) = a(1 − e^(−bt)) rising towards a. */
function CountChart({ r, width }: { r: JmgoResult; width: number }) {
  const { c } = useTheme();
  const h = 210;
  const left = 40;
  const top = 12;
  const bottom = h - 30;
  const right = width - 10;
  const tmax = r.total * (r.growth ? 1.6 : 1.05);
  const ymax = nice((r.a ?? r.n) * 1.05);
  const X = (t: number) => left + (t / tmax) * (right - left);
  const Y = (v: number) => bottom - (v / ymax) * (bottom - top);
  let stairs = `M ${X(0)} ${Y(0)}`;
  r.times.forEach((t, i) => {
    stairs += ` L ${X(t)} ${Y(i)} L ${X(t)} ${Y(i + 1)}`;
  });
  stairs += ` L ${X(r.total)} ${Y(r.n)}`;
  const curve =
    r.growth && r.a !== null && r.b !== null
      ? Array.from({ length: 81 }, (_, k) => {
          const t = (tmax * k) / 80;
          return `${k ? 'L' : 'M'} ${X(t)} ${Y(r.a! * -Math.expm1(-r.b! * t))}`;
        }).join(' ')
      : '';
  return (
    <Svg width={width} height={h}>
      {[0, ymax / 2, ymax].map((v) => (
        <G key={v}>
          <Line x1={left} y1={Y(v)} x2={right} y2={Y(v)} stroke={c.border} strokeWidth={1} />
          <SvgText x={left - 4} y={Y(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {showJmgo(v)}
          </SvgText>
        </G>
      ))}
      {r.a !== null ? <Line x1={left} y1={Y(r.a)} x2={right} y2={Y(r.a)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 3" /> : null}
      <Path d={stairs} stroke={c.accent} strokeWidth={2} fill="none" />
      {curve ? <Path d={curve} stroke={c.secondary} strokeWidth={2} fill="none" /> : null}
      <Line x1={X(r.total)} y1={top} x2={X(r.total)} y2={bottom} stroke={c.text} strokeWidth={1} strokeDasharray="2 3" />
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.text} strokeWidth={1} />
      <SvgText x={X(0)} y={bottom + 13} fontSize={10} textAnchor="middle" fill={c.text}>
        0
      </SvgText>
      <SvgText x={X(r.total)} y={bottom + 13} fontSize={10} textAnchor="middle" fill={c.text}>
        {`T = ${showJmgo(r.total)}`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={bottom + 26} fontSize={10} textAnchor="middle" fill={c.text}>
        testing time
      </SvgText>
    </Svg>
  );
}

export default function JmgoLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [model, setModel] = useState<JmgoModel>(e0.model);
  const [gaps, setGaps] = useState(e0.gaps);
  const [mission, setMission] = useState(e0.mission);
  const [width, setWidth] = useState(320);
  const parsed = parseJmgo(model, gaps, mission);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<JmgoResult>(() => solveJmgo(parseJmgo(e0.model, e0.gaps, e0.mission).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveJmgo(parsed.values));
  const r = last;
  const jm = r.input.model === 'jm';

  return (
    <Screen
      title="Jelinski–Moranda and Goel–Okumoto models"
      subtitle="Software reliability growth: as bugs are fixed, failures come further apart. Fit two classic models to the times between failures and estimate the faults left, the failure rate now and the reliability for a mission."
      back
    >
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={model === e.model && gaps === e.gaps && mission === e.mission}
                  onPress={() => {
                    setModel(e.model);
                    setGaps(e.gaps);
                    setMission(e.mission);
                  }}
                  testID={`rg-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Jelinski–Moranda" selected={model === 'jm'} onPress={() => setModel('jm')} testID="rg-model-jm" />
              <Chip label="Goel–Okumoto" selected={model === 'go'} onPress={() => setModel('go')} testID="rg-model-go" />
            </Row>
            <Input label="Times between successive failures, in order (3 to 40)" value={gaps} onChangeText={setGaps} multiline autoCorrect={false} keyboardType="numbers-and-punctuation" testID="rg-gaps" />
            <Input label="Mission time for the reliability (same units)" value={mission} onChangeText={setMission} autoCorrect={false} keyboardType="decimal-pad" testID="rg-mission" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="rg-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{jm ? 'Times between failures and the fitted model' : 'Failures so far and the expected curve m(t)'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                jm
                  ? `Bars of the ${r.n} times between failures${r.growth ? `, with the fitted mean times rising to ${showJmgo(r.fitted[r.n - 1]!)} and the next predicted at ${showJmgo(r.mttf!)}` : ', with no fitted line because there is no growth'}.`
                  : `Staircase of ${r.n} failures up to time ${showJmgo(r.total)}${r.growth ? `, with m(t) rising towards a = ${showJmgo(r.a!)}` : ', with no fitted curve because there is no growth'}.`
              }
            >
              {jm ? <GapChart r={r} width={width} /> : <CountChart r={r} width={width} />}
            </View>
            {jm ? (
              <Row wrap gap={space.md}>
                <LegendItem color={c.accent} mark="▮" label="Time between failures xᵢ" />
                <LegendItem color={c.secondary} mark="—" label="Fitted mean 1/(φ(N − i + 1))" />
                <LegendItem color={c.warning} mark="●" label="Next failure expected" />
              </Row>
            ) : (
              <Row wrap gap={space.md}>
                <LegendItem color={c.accent} mark="▟" label="Failures counted so far" />
                <LegendItem color={c.secondary} mark="—" label="m(t) = a(1 − e^(−bt))" />
                <LegendItem color={c.warning} mark="╌" label="a: all failures expected" />
              </Row>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Jelinski–Moranda: N faults at the start, each adding φ to the failure rate, and every fix removes one; after i − 1 fixes the rate is φ(N − i + 1). Goel–Okumoto: failures form a Poisson process whose expected count m(t) = a(1 − e^(−bt)) levels off at a.'}</T>
            <T variant="small">{'Both are fitted by maximum likelihood. A finite answer needs reliability growth: the times must lengthen (J–M: Σ(i − 1)xᵢ/Σxᵢ > (n − 1)/2) or failures must bunch early (G–O: mean failure time below T/2).'}</T>
            <T variant="caption" tone="faint">
              {'Testing is assumed to stop at the last failure, every fix to be perfect and immediate, and failures to be independent. The estimates swing a lot with small samples, so treat them as rough guides. Time units are whatever the data use.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="jmgo" />
      </Stack>
    </Screen>
  );
}
