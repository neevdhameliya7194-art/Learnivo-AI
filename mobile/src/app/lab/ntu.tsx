import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { NTU_EXAMPLES, NTU_FLOWS, fmtNtu, ntuEffectiveness, parseNtu, solveNtu, type NtuFlow, type NtuResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { flow: NtuFlow; ch: string; cc: string; u: string; area: string; hotIn: string; coldIn: string };

/** Effectiveness against NTU for the three arrangements at this capacity ratio. */
function EffChart({ r, width }: { r: NtuResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const H = 210;
  const [left, right, top, bottom] = [40, 10, 12, 32];
  const maxN = Math.max(5, Math.ceil(r.ntu * 1.15));
  const x = (n: number) => left + (n / maxN) * (w - left - right);
  const y = (e: number) => H - bottom - e * (H - top - bottom);
  const tone: Record<NtuFlow, string> = { counter: c.accent, parallel: c.warning, shell: c.secondary };
  const dash: Record<NtuFlow, string | undefined> = { counter: undefined, parallel: '3 3', shell: '8 4' };
  return (
    <Svg width={w} height={H}>
      <G>
        {[0, 0.25, 0.5, 0.75, 1].map((e) => (
          <G key={e}>
            <Line x1={left} y1={y(e)} x2={w - right} y2={y(e)} stroke={c.border} strokeWidth={1} />
            <SvgText x={left - 5} y={y(e) + 4} fontSize={10} textAnchor="end" fill={c.textMuted}>
              {`${e * 100}%`}
            </SvgText>
          </G>
        ))}
        {NTU_FLOWS.map((f) => (
          <Polyline key={f.id} points={Array.from({ length: 101 }, (_, i) => `${x((i / 100) * maxN)},${y(ntuEffectiveness(f.id, (i / 100) * maxN, r.ratio))}`).join(' ')} fill="none" stroke={tone[f.id]} strokeWidth={f.id === r.input.flow ? 3 : 1.5} strokeDasharray={dash[f.id]} />
        ))}
        <Line x1={x(r.ntu)} y1={y(0)} x2={x(r.ntu)} y2={y(r.eff)} stroke={c.textFaint} strokeWidth={1} />
        <Circle cx={x(r.ntu)} cy={y(r.eff)} r={5} fill={tone[r.input.flow]} stroke={c.text} strokeWidth={1.5} />
        <SvgText x={left} y={H - 18} fontSize={10} textAnchor="middle" fill={c.textMuted}>
          0
        </SvgText>
        <SvgText x={w - right} y={H - 18} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {String(maxN)}
        </SvgText>
        <SvgText x={(left + w - right) / 2} y={H - 5} fontSize={10} textAnchor="middle" fill={c.textMuted}>
          NTU = U·A / Cmin
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ flow: e.flow, ch: e.ch, cc: e.cc, u: e.u, area: e.area, hotIn: e.hotIn, coldIn: e.coldIn });
const START = pickFields(NTU_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseNtu(f);
  return v.values ? { r: solveNtu(v.values) } : { error: v.error };
};
const INPUTS: { key: Exclude<keyof Fields, 'flow'>; label: string }[] = [
  { key: 'ch', label: 'Hot stream ṁ·cp (W/K)' },
  { key: 'cc', label: 'Cold stream ṁ·cp (W/K)' },
  { key: 'u', label: 'U (W/m²K)' },
  { key: 'area', label: 'Area (m²)' },
  { key: 'hotIn', label: 'Hot stream in (°C)' },
  { key: 'coldIn', label: 'Cold stream in (°C)' },
];
const FORMULA: Record<NtuFlow, string> = {
  counter: 'ε = (1 − e^(−NTU(1 − C))) ÷ (1 − C·e^(−NTU(1 − C)))',
  parallel: 'ε = (1 − e^(−NTU(1 + C))) ÷ (1 + C)',
  shell: 'ε = 2 ÷ (1 + C + s·(1 + e^(−NTU·s)) ÷ (1 − e^(−NTU·s))), with s = √(1 + C²)',
};

export default function NtuLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NtuResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtNtu;
  const { flow, ch, cc, u, area, hotIn, coldIn } = r.input;

  return (
    <Screen title="Effectiveness–NTU method" subtitle="Find the outlet temperatures of a heat exchanger from its size, with no trial and error." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {NTU_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`nt-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Arrangement</T>
            <Row wrap gap={space.xs}>
              {NTU_FLOWS.map((x) => (
                <Chip key={x.id} label={x.name} selected={f.flow === x.id} onPress={() => setF({ ...f, flow: x.id })} testID={`nt-flow-${x.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} autoCorrect={false} testID={`nt-${x.key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="nt-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="nt-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Step by step</T>
            <T variant="small" testID="nt-step-c">{`1. Cmin = ${fm(r.cmin)} W/K (${r.minSide === 'both' ? 'both streams' : `the ${r.minSide} stream`}), so C = ${fm(r.cmin)} ÷ ${fm(r.cmax)} = ${fm(r.ratio)}.`}</T>
            <T variant="small" testID="nt-step-ntu">{`2. NTU = U·A ÷ Cmin = ${fm(u)} × ${fm(area)} ÷ ${fm(r.cmin)} = ${fm(r.ntu)}.`}</T>
            <T variant="small" testID="nt-step-eff">{flow === 'counter' && r.minSide === 'both' ? `3. With C = 1, ε = NTU ÷ (1 + NTU) = ${fm(r.eff)}.` : `3. ${FORMULA[flow]} = ${fm(r.eff)}.`}</T>
            <T variant="small" testID="nt-step-q">{`4. Q = ε·Cmin·(${fm(hotIn)} − ${fm(coldIn)}) = ${fm(r.eff)} × ${fm(r.qmax / 1000)} kW = ${fm(r.q / 1000)} kW.`}</T>
            <T variant="small" testID="nt-step-out">{`5. Hot out = ${fm(hotIn)} − Q ÷ ${fm(ch)} = ${fm(r.hotOut)} °C. Cold out = ${fm(coldIn)} + Q ÷ ${fm(cc)} = ${fm(r.coldOut)} °C.`}</T>
            {r.crossed ? (
              <T variant="small" testID="nt-cross">
                The cold stream leaves hotter than the hot stream leaves. Parallel flow can never do that.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Effectiveness at C = ${fm(r.ratio)}`}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Effectiveness against NTU for three arrangements. At NTU ${fm(r.ntu)}: ${r.all.map((a) => `${a.name} ${fm(a.eff * 100)} percent`).join(', ')}.`}
              style={{ alignItems: 'center' }}
            >
              <EffChart r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="counter-flow" />
              <LegendItem color={c.secondary} mark="– –" label="shell, 2 tube passes" />
              <LegendItem color={c.warning} mark="···" label="parallel flow" />
            </Row>
            <MonoTable label="Effectiveness and heat moved by each arrangement" header={['Arrangement', 'ε', 'Q (kW)']} rows={r.all.map((a) => [a.name, fm(a.eff), fm((a.eff * r.qmax) / 1000)])} testID="nt-table" />
            <T variant="small" testID="nt-limit">{`However large the area, this arrangement cannot pass ε = ${fm(r.limit)} at this C.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Effectiveness compares the heat moved with the most that could be moved, Cmin × (hot in − cold in). The stream with the smaller ṁ·cp changes temperature most, so it sets the limit.'}</T>
            <T variant="small">{'Use this method when the outlets are unknown. Use the LMTD method when all four temperatures are known and you want the area. Both give the same answer.'}</T>
            <T variant="small">{'The curves flatten: going from NTU 1 to 2 gains much more than going from 4 to 5, so a very large exchanger is rarely worth its cost.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: steady flow, constant U and specific heats, no heat lost outside, and no boiling or condensing (then C = 0 and ε = 1 − e^(−NTU) for every arrangement). The shell type has one shell pass and two tube passes.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ntu" />
      </Stack>
    </Screen>
  );
}
