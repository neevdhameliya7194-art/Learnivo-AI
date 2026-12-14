import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { leadLagAsymDb, leadLagAt, parseLeadLag, sig4, solveLeadLag, type LeadLagMode, type LeadLagResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; mode: LeadLagMode; first: string; second: string }[] = [
  { label: 'Lead, a = 0.1', mode: 'analyse', first: '1', second: '0.1' },
  { label: 'Lag, a = 10', mode: 'analyse', first: '1', second: '10' },
  { label: 'Design 40° at 5 rad/s', mode: 'design', first: '40', second: '5' },
  { label: 'Lead, T = 0.2 s, a = 0.25', mode: 'analyse', first: '0.2', second: '0.25' },
];

/** Bode magnitude (top) and phase (bottom) of the compensator, over two decades either side of the corners. */
function LeadLagBode({ r, width }: { r: LeadLagResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 460));
  const h = 270;
  const left = 40;
  const right = w - 10;
  const lo = Math.min(1 / r.T, 1 / (r.a * r.T));
  const hi = Math.max(1 / r.T, 1 / (r.a * r.T));
  const d0 = Math.floor(Math.log10(lo)) - 1;
  const d1 = Math.ceil(Math.log10(hi)) + 1;
  const X = (om: number) => left + ((right - left) * (Math.log10(om) - d0)) / (d1 - d0);
  const magTop = 14;
  const magBot = 112;
  const phTop = 140;
  const phBot = 238;
  const dbMin = Math.min(0, r.dbHigh);
  const dbMax = Math.max(0, r.dbHigh);
  const Ym = (db: number) => magBot - ((magBot - magTop) * (db - dbMin)) / (dbMax - dbMin);
  const phMin = Math.min(0, r.phiM);
  const phMax = Math.max(0, r.phiM);
  const Yp = (ph: number) => phBot - ((phBot - phTop) * (ph - phMin)) / (phMax - phMin);
  const N = 120;
  const ws = Array.from({ length: N + 1 }, (_, k) => 10 ** (d0 + ((d1 - d0) * k) / N));
  const pts = ws.map((om) => leadLagAt(r.T, r.a, om));
  const decadesList = Array.from({ length: d1 - d0 + 1 }, (_, k) => d0 + k);
  return (
    <Svg width={w} height={h}>
      <G>
        {decadesList.map((k) => (
          <G key={k}>
            <Line x1={X(10 ** k)} y1={magTop} x2={X(10 ** k)} y2={phBot} stroke={c.border} strokeWidth={1} />
            <SvgText x={X(10 ** k)} y={h - 14} fontSize={9} fill={c.text} textAnchor="middle">
              {sig4(10 ** k)}
            </SvgText>
          </G>
        ))}
        <SvgText x={(left + right) / 2} y={h - 2} fontSize={9} fill={c.text} textAnchor="middle">
          {'ω (rad/s)'}
        </SvgText>
        <Line x1={left} y1={Ym(0)} x2={right} y2={Ym(0)} stroke={c.border} strokeWidth={1.5} />
        <Line x1={left} y1={Yp(0)} x2={right} y2={Yp(0)} stroke={c.border} strokeWidth={1.5} />
        <SvgText x={left - 4} y={Ym(dbMax) + 4} fontSize={9} fill={c.text} textAnchor="end">
          {`${sig4(dbMax)} dB`}
        </SvgText>
        <SvgText x={left - 4} y={Ym(dbMin) + 4} fontSize={9} fill={c.text} textAnchor="end">
          {`${sig4(dbMin)} dB`}
        </SvgText>
        <SvgText x={left - 4} y={Yp(phMax) + 4} fontSize={9} fill={c.text} textAnchor="end">
          {`${sig4(phMax)}°`}
        </SvgText>
        <SvgText x={left - 4} y={Yp(phMin) + 4} fontSize={9} fill={c.text} textAnchor="end">
          {`${sig4(phMin)}°`}
        </SvgText>
        <Polyline points={ws.map((om) => `${X(om)},${Ym(leadLagAsymDb(r.T, r.a, om))}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
        <Polyline points={pts.map((p) => `${X(p.w)},${Ym(p.db)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
        <Polyline points={pts.map((p) => `${X(p.w)},${Yp(p.phase)}`).join(' ')} fill="none" stroke={c.warning} strokeWidth={2.5} />
        <Line x1={X(r.wM)} y1={magTop} x2={X(r.wM)} y2={phBot} stroke={c.text} strokeWidth={1} strokeDasharray="3 3" />
        <Circle cx={X(r.wM)} cy={Ym(r.dbM)} r={4} fill={c.accent} stroke={c.text} strokeWidth={0.8} />
        <Circle cx={X(r.wM)} cy={Yp(r.phiM)} r={4} fill={c.warning} stroke={c.text} strokeWidth={0.8} />
        <SvgText x={X(r.wM) + 6} y={r.kind === 'lead' ? Yp(r.phiM) + 12 : Yp(r.phiM) - 6} fontSize={10} fill={c.text}>
          {`φm ${sig4(r.phiM)}°`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function LeadLagLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<LeadLagMode>(e0.mode);
  const [first, setFirst] = useState(e0.first);
  const [second, setSecond] = useState(e0.second);
  const [width, setWidth] = useState(320);
  const parsed = parseLeadLag(mode, first, second);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LeadLagResult>(() => solveLeadLag(parseLeadLag(e0.mode, e0.first, e0.second).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLeadLag(parsed.values));
  const r = last;
  const lead = r.kind === 'lead';
  const pick = (m: LeadLagMode) => {
    const e = EXAMPLES.find((x) => x.mode === m)!;
    setMode(m);
    setFirst(e.first);
    setSecond(e.second);
  };

  return (
    <Screen title="Lead and lag compensators" subtitle="Gc(s) = (1 + T·s)/(1 + a·T·s): the corner frequencies, the largest phase lead or lag, where it happens and the gain there, or a lead network designed for a wanted phase." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && first === e.first && second === e.second}
                  onPress={() => {
                    setMode(e.mode);
                    setFirst(e.first);
                    setSecond(e.second);
                  }}
                  testID={`ll-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Analyse T and a" selected={mode === 'analyse'} onPress={() => pick('analyse')} testID="ll-mode-analyse" />
              <Chip label="Design a lead" selected={mode === 'design'} onPress={() => pick('design')} testID="ll-mode-design" />
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label={mode === 'analyse' ? 'T (s)' : 'Phase lead wanted φm (°)'} value={first} onChangeText={setFirst} keyboardType="decimal-pad" testID="ll-first" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label={mode === 'analyse' ? 'a' : 'At ωm (rad/s)'} value={second} onChangeText={setSecond} keyboardType="decimal-pad" testID="ll-second" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ll-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'a below 1 gives a lead network, above 1 a lag network. Some books write the lead network as (s + 1/T)/(s + 1/(αT)) with α < 1, or the lag network with β > 1. Here a plays the part of α or β, and the gain is 1 at low frequency.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ll-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bode plot of the ${r.kind} network. Magnitude goes from 0 dB to ${sig4(r.dbHigh)} dB between ${sig4(Math.min(-r.zero, -r.pole))} and ${sig4(Math.max(-r.zero, -r.pole))} rad/s. Phase reaches ${sig4(r.phiM)} degrees at ${sig4(r.wM)} rad/s.`}
            >
              <LeadLagBode r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Magnitude (dB)" />
              <LegendItem color={c.secondary} mark="╌" label="Straight-line magnitude" />
              <LegendItem color={c.warning} mark="━" label="Phase (°)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.input.mode === 'design' ? (
              <T variant="small" testID="ll-step-0">
                {`0. Design: a = (1 − sin ${sig4(r.input.first)}°)/(1 + sin ${sig4(r.input.first)}°) = ${sig4(r.a)}, and T = 1/(ωm·√a) = 1/(${sig4(r.input.second)}·√${sig4(r.a)}) = ${sig4(r.T)} s.`}
              </T>
            ) : null}
            <T variant="small" testID="ll-step-1">
              {`1. Gc(s) = (1 + ${sig4(r.T)}s)/(1 + ${sig4(r.a * r.T)}s): zero at s = ${sig4(r.zero)}, pole at s = ${sig4(r.pole)}. The ${lead ? 'zero' : 'pole'} is nearer the origin, so this is a ${r.kind} network.`}
            </T>
            <T variant="small" testID="ll-step-2">
              {`2. φm = asin((1 − a)/(1 + a)) = asin(${sig4((1 - r.a) / (1 + r.a))}) = ${sig4(r.phiM)}°, at ωm = 1/(T·√a) = ${sig4(r.wM)} rad/s, the geometric mean of the corners ${sig4(-r.zero)} and ${sig4(-r.pole)} rad/s.`}
            </T>
            <T variant="small" testID="ll-step-3">
              {`3. |Gc(jωm)| = 1/√a = ${sig4(r.dbM)} dB, half of the high-frequency gain 1/a = ${sig4(r.dbHigh)} dB.`}
            </T>
            <MonoTable
              label="Gain and phase at key frequencies"
              header={['Point', 'ω (rad/s)', '|Gc| (dB)', 'Phase (°)']}
              rows={r.table.map((x) => [x.label, sig4(x.point.w), sig4(x.point.db), sig4(x.point.phase)])}
              testID="ll-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A lead network adds phase near the gain crossover to raise the phase margin and speed up the response; it also raises high-frequency gain (and noise) by 1/a.'}</T>
            <T variant="small">{'A lag network leaves low-frequency gain alone (so steady-state error can be cut by raising the overall gain) and lowers high-frequency gain; its phase lag is kept well below the crossover.'}</T>
            <T variant="caption" tone="faint">
              {'One first-order stage only, with unit gain at low frequency. A full design also chooses the overall gain K from the error specification and checks the new crossover on the plant’s own Bode plot; this lab covers the compensator itself.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="leadlag" />
      </Stack>
    </Screen>
  );
}
