import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { CMOSPOWER_EXAMPLES, fmtPower, parseCmosPower, powerChangeWords, solveCmosPower, type CmosPowerResult, type CmosPowerText } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Two bars, A and B, each split into switching and leakage. */
function Bars({ rows, unit, width }: { rows: { name: string; dynamic: number; leakage: number }[]; unit: string; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const [left, right] = [22, 78];
  const top = Math.max(...rows.map((r) => r.dynamic + r.leakage));
  const len = (v: number) => (v / top) * (w - left - right);
  return (
    <Svg width={w} height={rows.length * 34 + 4}>
      <G>
        {rows.map((r, i) => (
          <G key={r.name}>
            <SvgText x={2} y={i * 34 + 22} fontSize={14} fontWeight="700" fill={c.text}>
              {r.name}
            </SvgText>
            <Rect x={left} y={i * 34 + 5} width={len(r.dynamic)} height={24} fill={c.accent} fillOpacity={0.6} />
            <Rect x={left + len(r.dynamic)} y={i * 34 + 5} width={len(r.leakage)} height={24} fill={c.warning} fillOpacity={0.75} />
            <SvgText x={left + len(r.dynamic + r.leakage) + 6} y={i * 34 + 22} fontSize={13} fontWeight="700" fill={c.text}>
              {`${fmtPower(r.dynamic + r.leakage)} ${unit}`}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: CmosPowerText): CmosPowerText => ({ activity: e.activity, cap: e.cap, leak: e.leak, cycles: e.cycles, av: e.av, af: e.af, bv: e.bv, bf: e.bf });
const START = pickFields(CMOSPOWER_EXAMPLES[0]);
const solve = (f: CmosPowerText) => {
  const v = parseCmosPower(f);
  return v.values ? { r: solveCmosPower(v.values) } : { error: v.error };
};
const INPUTS: { key: keyof CmosPowerText; label: string }[] = [
  { key: 'activity', label: 'Activity factor α' },
  { key: 'cap', label: 'Capacitance C (nF)' },
  { key: 'leak', label: 'Leakage current (A)' },
  { key: 'cycles', label: 'Job (billion cycles)' },
  { key: 'av', label: 'A: voltage (V)' },
  { key: 'af', label: 'A: clock (GHz)' },
  { key: 'bv', label: 'B: voltage (V)' },
  { key: 'bf', label: 'B: clock (GHz)' },
];

export default function CmosPowerLab() {
  const { c } = useTheme();
  const [f, setF] = useState<CmosPowerText>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CmosPowerResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { activity, cap, leak, cycles } = r.input;
  const fm = fmtPower;
  const [a, b] = [r.a, r.b];
  const slowerNoGain = b.f < a.f && r.energyChange > 1e-9;

  return (
    <Screen title="Chip power" subtitle="Where the watts go, and what a lower voltage or a slower clock really saves." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CMOSPOWER_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`cp-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="decimal-pad" autoCorrect={false} testID={`cp-${x.key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="cp-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cp-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Power</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Power: A ${fm(a.total)} watts, B ${fm(b.total)} watts.`} style={{ alignItems: 'center' }}>
              <Bars rows={[{ name: 'A', ...a }, { name: 'B', ...b }]} unit="W" width={width} />
            </View>
            <T variant="h3">Energy for the job</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Energy: A ${fm(a.energy)} joules, B ${fm(b.energy)} joules.`} style={{ alignItems: 'center' }}>
              <Bars rows={[{ name: 'A', dynamic: a.dynamicE, leakage: a.leakageE }, { name: 'B', dynamic: b.dynamicE, leakage: b.leakageE }]} unit="J" width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="switching (dynamic)" />
              <LegendItem color={c.warning} mark="■" label="leakage" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <T variant="small" testID="cp-step-1">{`1. Dynamic power at A = αCV²f = ${fm(activity)} × ${fm(cap)} × ${fm(a.v)}² × ${fm(a.f)} = ${fm(a.dynamic)} W. At B it is ${fm(b.dynamic)} W.`}</T>
            <T variant="small" testID="cp-step-2">{`2. Leakage power = V × I = ${fm(a.v)} × ${fm(leak)} = ${fm(a.leakage)} W at A and ${fm(b.leakage)} W at B.`}</T>
            <T variant="small" testID="cp-step-3">{`3. ${fm(cycles)} billion cycles take ${fm(a.time)} s at A and ${fm(b.time)} s at B. Energy = power × time.`}</T>
            <T variant="small" testID="cp-change">{`From A to B the power ${powerChangeWords(r.powerChange)}, the time ${powerChangeWords(r.timeChange)} and the energy ${powerChangeWords(r.energyChange)}.${slowerNoGain ? ' The slower clock leaves the chip leaking for longer.' : ''}`}</T>
            <MonoTable label="The two settings compared" header={['', 'A', 'B']} rows={[['Power, W', fm(a.total), fm(b.total)], ['Time, s', fm(a.time), fm(b.time)], ['Energy, J', fm(a.energy), fm(b.energy)], ['Energy × time', fm(a.edp), fm(b.edp)]]} testID="cp-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'P = α·C·V²·f + V·I(leak)'}
            </T>
            <T variant="small">{'Lowering the voltage saves the most, because it is squared. A slower clock by itself cuts the power but not the switching energy of a job: the same number of transitions still happens.'}</T>
            <T variant="small">{'Voltage and clock usually fall together, since gates switch more slowly at a lower voltage. Then dynamic power falls roughly with the cube.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: the leakage current is taken as the same at both voltages (it really falls a little, and rises with heat), and short-circuit current is left out. The page does not check that a chip can reach a clock at a given voltage.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cmospower" />
      </Stack>
    </Screen>
  );
}
