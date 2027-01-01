import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtMeter, METER_EXAMPLES, parseMeter, solveMeter, type MeterMake, type MeterResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { kind: MeterMake; ig: string; rg: string; range: string; e: string; r1: string; r2: string };

/** The coil with its shunt in parallel or its multiplier in series. */
function Wiring({ r, width }: { r: MeterResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const amp = r.input.kind === 'ammeter';
  const H = amp ? 118 : 74;
  const y = 40;
  const gx = amp ? w / 2 : w * 0.72;
  const wire = { stroke: c.textMuted, strokeWidth: 2 };
  const [bx, by] = amp ? [w / 2, 92] : [w * 0.32, y];
  return (
    <Svg width={w} height={H}>
      <G>
        <Line x1={6} x2={w - 6} y1={y} y2={y} {...wire} />
        {amp ? <Path d={`M${w * 0.2},${y} V${by} H${w * 0.8} V${y}`} fill="none" {...wire} /> : null}
        <Circle cx={gx} cy={y} r={17} fill={c.card} stroke={c.secondary} strokeWidth={2.4} />
        <SvgText x={gx} y={y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
          G
        </SvgText>
        <SvgText x={gx} y={14} fontSize={12} textAnchor="middle" fill={c.text}>
          {`coil ${fmtMeter(r.input.rg)} Ω`}
        </SvgText>
        <Rect x={bx - 28} y={by - 9} width={56} height={18} rx={3} fill={c.card} stroke={c.accent} strokeWidth={2.4} />
        <SvgText x={bx} y={amp ? by - 16 : 14} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`${amp ? 'shunt' : 'multiplier'} ${fmtMeter(r.added)} Ω`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** The scale of the finished meter with the needle at the reading and a mark at the true value. */
function Dial({ r, width }: { r: MeterResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 340);
  const [cx, cy, R] = [w / 2, 132, 100];
  const at = (share: number, rad: number) => {
    const th = ((150 - 120 * Math.min(Math.max(share, 0), 1.06)) * Math.PI) / 180;
    return [cx + rad * Math.cos(th), cy - rad * Math.sin(th)] as const;
  };
  const { range } = r.input;
  const [nx, ny] = at(r.reading / range, R - 8);
  const [t0, t1] = [at(r.truth / range, R - 12), at(r.truth / range, R + 5)];
  const [s0, s1] = [at(0, R), at(1, R)];
  return (
    <Svg width={w} height={148}>
      <G>
        <Path d={`M${s0[0]},${s0[1]} A${R},${R} 0 0 1 ${s1[0]},${s1[1]}`} fill="none" stroke={c.textMuted} strokeWidth={2} />
        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => {
          const [a, b, l] = [at(k, R), at(k, R + 6), at(k, R + 17)];
          return (
            <G key={k}>
              <Line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c.textMuted} strokeWidth={1.6} />
              <SvgText x={l[0]} y={l[1] + 4} fontSize={11} textAnchor="middle" fill={c.textMuted}>
                {fmtMeter(k * range)}
              </SvgText>
            </G>
          );
        })}
        <Line x1={t0[0]} y1={t0[1]} x2={t1[0]} y2={t1[1]} stroke={c.warning} strokeWidth={4} />
        <Line x1={cx} y1={cy} x2={nx} y2={ny} stroke={c.accent} strokeWidth={2.6} />
        <Circle cx={cx} cy={cy} r={5} fill={c.accent} />
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ kind: e.kind, ig: e.ig, rg: e.rg, range: e.range, e: e.e, r1: e.r1, r2: e.r2 });
const START = pickFields(METER_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseMeter(f.kind, f.ig, f.rg, f.range, f.e, f.r1, f.r2);
  return v.values ? { r: solveMeter(v.values) } : { error: v.error };
};
const KINDS: { key: MeterMake; label: string }[] = [
  { key: 'ammeter', label: 'Ammeter (shunt)' },
  { key: 'voltmeter', label: 'Voltmeter (multiplier)' },
];

export default function MeterLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MeterResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtMeter;
  const amp = r.input.kind === 'ammeter';
  const unit = amp ? 'A' : 'V';
  const { igMa, rg, range, e, r1, r2 } = r.input;
  const inputs: { key: 'ig' | 'rg' | 'range' | 'e' | 'r1' | 'r2'; label: string }[] = [
    { key: 'ig', label: 'Coil full scale, mA' },
    { key: 'rg', label: 'Coil resistance, Ω' },
    { key: 'range', label: `New range, ${f.kind === 'ammeter' ? 'A' : 'V'}` },
    { key: 'e', label: 'Source, V' },
    { key: 'r1', label: 'R1, Ω' },
    { key: 'r2', label: 'R2, Ω' },
  ];

  return (
    <Screen title="Meter range: shunt and multiplier" subtitle="Turn one sensitive coil into an ammeter or a voltmeter, then see how the meter disturbs what it measures." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {METER_EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={JSON.stringify(pickFields(x)) === JSON.stringify(f)} onPress={() => setF(pickFields(x))} testID={`mx-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.key} label={k.label} selected={f.kind === k.key} onPress={() => setF({ ...f, kind: k.key })} testID={`mx-kind-${k.key}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {inputs.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="decimal-pad" testID={`mx-${x.key}`} />
                </View>
              ))}
            </Row>
            <T variant="caption" tone="muted">
              {f.kind === 'ammeter' ? 'Test circuit: the source, R1, R2 and the ammeter, all in series.' : 'Test circuit: the source with R1 and R2 in series, and the voltmeter across R2.'}
            </T>
            {now.error ? (
              <T variant="small" tone="danger" testID="mx-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={amp ? 'The shunt is in parallel with the coil.' : 'The multiplier is in series with the coil.'} style={{ alignItems: 'center' }}>
              <Wiring r={r} width={width} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">In the test circuit</T>
            <T variant="small" testID="mx-reading">
              {r.over
                ? `The needle hits the end stop: the meter would have to show ${fm(r.reading)} ${unit}, more than its ${fm(range)} ${unit} range.`
                : `The meter shows ${fm(r.reading)} ${unit}. Without it the value is ${fm(r.truth)} ${unit}, so it reads ${fm(-r.error * 100)}% low.`}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Scale from 0 to ${fm(range)} ${unit}. Needle at ${r.over ? 'the end stop' : fm(r.reading)}, true value ${fm(r.truth)}.`} style={{ alignItems: 'center' }}>
              <Dial r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="needle" />
              <LegendItem color={c.warning} mark="|" label="value without the meter" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {amp ? (
              <>
                <T variant="small" testID="mx-w1">{`1. At full scale the coil has ${fm(igMa)} mA × ${fm(rg)} Ω = ${fm((igMa / 1000) * rg)} V across it, and so has the shunt.`}</T>
                <T variant="small" testID="mx-w2">{`2. The shunt carries the rest, ${fm(range - igMa / 1000)} A, so it is ${fm((igMa / 1000) * rg)} ÷ ${fm(range - igMa / 1000)} = ${fm(r.added)} Ω.`}</T>
                <T variant="small" testID="mx-w3">{`3. In the circuit: ${fm(e)} ÷ (${fm(r1)} + ${fm(r2)} + ${fm(r.meterR)}) = ${fm(r.reading)} A instead of ${fm(r.truth)} A.`}</T>
              </>
            ) : (
              <>
                <T variant="small" testID="mx-w1">{`1. At full scale ${fm(range)} V must drive ${fm(igMa)} mA, so the whole meter needs ${fm(r.meterR)} Ω.`}</T>
                <T variant="small" testID="mx-w2">{`2. The coil has ${fm(rg)} Ω of that, so the multiplier is ${fm(r.added)} Ω. Sensitivity: 1 ÷ ${fm(igMa)} mA = ${fm(1000 / igMa)} Ω/V.`}</T>
                <T variant="small" testID="mx-w3">{`3. In the circuit: R2 with the meter in parallel is ${fm((r2 * r.meterR) / (r2 + r.meterR))} Ω, so it reads ${fm(r.reading)} V instead of ${fm(r.truth)} V.`}</T>
              </>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'shunt = Ig·Rg ÷ (I − Ig)\nmultiplier = V ÷ Ig − Rg'}
            </T>
            <T variant="small">{'A good ammeter has a very small resistance, because the current flows through it. A good voltmeter has a very large one, because it should take almost no current.'}</T>
            <T variant="small">{'A coil that needs less current makes a better voltmeter: more ohms per volt and less loading.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: direct current, exact resistors, and no change of the coil resistance with temperature. Real ammeters add a small swamping resistor for that. An ideal source without internal resistance is assumed.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="meterext" />
      </Stack>
    </Screen>
  );
}
