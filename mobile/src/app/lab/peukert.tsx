import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { fmtPeukert, parsePeukert, PEUKERT_EXAMPLES, peukertClock, peukertTime, solvePeukert, type PeukertResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { capacity: string; hours: string; current: string; k: string; count: string };

/** Charge delivered at each current, as a share of the label. */
function Charge({ r, width }: { r: PeukertResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const { hours, k } = r.input;
  // At n times the rated current the share is n^(1 − k).
  const n = r.each / r.rated;
  const end = Math.max(10, n * 1.15);
  const from = Math.min(1, n);
  const share = (x: number) => x ** (1 - k);
  const top = Math.max(1.1, share(from) * 1.05);
  const X = (x: number) => 44 + ((x - from) / (end - from)) * (w - 60);
  const Y = (s: number) => 150 - (s / top) * 132;
  const pts = Array.from({ length: 81 }, (_, i) => from + ((end - from) * i) / 80);
  return (
    <Svg width={w} height={194}>
      <G>
        {[0, 0.5, 1].map((s) => (
          <SvgText key={s} x={38} y={Y(s) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {`${s * 100}%`}
          </SvgText>
        ))}
        <Line x1={44} x2={w - 8} y1={150} y2={150} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={44} x2={w - 8} y1={Y(1)} y2={Y(1)} stroke={c.text} strokeWidth={1.5} strokeDasharray="5 4" />
        <Polyline points={pts.map((x) => `${X(x)},${Y(share(x))}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.6} />
        <Line x1={X(n)} x2={X(n)} y1={Y(share(n))} y2={150} stroke={c.secondary} strokeWidth={2} />
        <Circle cx={X(n)} cy={Y(share(n))} r={6} fill={c.secondary} />
        <SvgText x={44} y={167} fontSize={11} fill={c.text}>
          {`${fmtPeukert(from * r.rated)} A`}
        </SvgText>
        <SvgText x={w - 8} y={167} fontSize={11} textAnchor="end" fill={c.text}>
          {`${fmtPeukert(Number((end * r.rated).toPrecision(3)))} A`}
        </SvgText>
        <SvgText x={(44 + w) / 2} y={186} fontSize={12} textAnchor="middle" fill={c.text}>
          {`current of each battery (${hours} h rate: ${fmtPeukert(r.rated)} A)`}
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ capacity: e.capacity, hours: e.hours, current: e.current, k: e.k, count: e.count });
const START = pickFields(PEUKERT_EXAMPLES[0]!);
const INPUTS: { key: keyof Fields; label: string; wide?: boolean }[] = [
  { key: 'capacity', label: 'Rated capacity (Ah)' },
  { key: 'hours', label: 'Rated for (hours)' },
  { key: 'current', label: 'Load current (A)' },
  { key: 'k', label: 'Peukert exponent k' },
  { key: 'count', label: 'Batteries in parallel' },
];

export default function PeukertLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parsePeukert(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PeukertResult>(() => solvePeukert(parsePeukert(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePeukert(parsed.values));
  const r = last;
  const f = fmtPeukert;
  const { capacity, hours, current, k, count } = r.input;
  const loads = [...new Set([r.rated, 2 * r.rated, 4 * r.rated, 8 * r.rated, r.each])].sort((x, y) => x - y);

  return (
    <Screen title="Peukert’s law" subtitle="A battery drained fast gives less charge than its label says." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {PEUKERT_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`pk-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: x.wide ? 280 : 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} autoCapitalize="none" autoCorrect={false} testID={`pk-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pk-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Charge you really get</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Share of the label capacity against current. At ${f(r.each)} amperes it is ${f(r.share * 100)} percent.`} style={{ alignItems: 'center' }}>
              <Charge r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="~" label="charge delivered" />
              <LegendItem color={c.secondary} mark="●" label="your load" />
              <LegendItem color={c.text} mark="¦" label="label" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The working</T>
            <T variant="small" testID="pk-each">{`Each battery supplies ${f(current)} ÷ ${count} = ${f(r.each)} A. Its label holds at ${f(capacity)} ÷ ${f(hours)} = ${f(r.rated)} A.`}</T>
            <T variant="small" testID="pk-time">{`t = ${f(hours)} × (${f(capacity)} ÷ (${f(r.each)} × ${f(hours)}))^${f(k)} = ${f(r.time)} h.`}</T>
            <T variant="small" testID="pk-charge">{`Charge delivered: ${f(current)} × ${f(r.time)} = ${f(r.delivered)} Ah, ${f(r.share * 100)}% of the ${f(capacity * count)} Ah on the label${count > 1 ? 's' : ''}.`}</T>
            {r.gentle ? <T variant="small" testID="pk-gentle">{'This load is lighter than the rated one, so the law promises more than the label. Real batteries give a little more at most.'}</T> : null}
            <MonoTable label="Run time of one battery at other currents" header={['A', 'hours', 'time', 'Ah']} rows={loads.map((i) => [f(i), f(peukertTime(capacity, hours, i, k)), peukertClock(peukertTime(capacity, hours, i, k)), f(i * peukertTime(capacity, hours, i, k))])} testID="pk-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'t = H · ( C ÷ (I · H) )ᵏ'}
            </T>
            <T variant="small">{'C is the label capacity and H the hours it was measured over. The same battery has a smaller Ah figure at a 10-hour rating than at 20 hours.'}</T>
            <T variant="small">{'k is 1 for a perfect battery, about 1.05 for lithium and 1.1 to 1.3 for lead–acid. It grows as the battery ages.'}</T>
            <T variant="small">{'Two batteries in parallel last more than twice as long, because each one is drained more gently.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: steady current and temperature, and a drain down to empty. Taking a lead–acid battery below about half shortens its life, so plan for less. An inverter also wastes some power.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="peukert" />
      </Stack>
    </Screen>
  );
}
