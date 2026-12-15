import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { fmtLogicFam, LOGIC_FAMILIES, logicFamFields, parseLogicFam, solveLogicFam, type LogicFamFields, type LogicFamResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const fam = (id: string) => LOGIC_FAMILIES.find((f) => f.id === id)!;

const EXAMPLES: { label: string; f: LogicFamFields }[] = [
  { label: '74LS → 74LS', f: logicFamFields(fam('74LS'), fam('74LS')) },
  { label: 'Standard TTL → TTL', f: logicFamFields(fam('74'), fam('74')) },
  { label: '74HC → 74HC', f: logicFamFields(fam('74HC'), fam('74HC')) },
  { label: '74LS → 74HC (mismatch)', f: logicFamFields(fam('74LS'), fam('74HC')) },
  { label: '74LS → 74HCT', f: logicFamFields(fam('74LS'), fam('74HCT')) },
  { label: '74HC → 74LS', f: logicFamFields(fam('74HC'), fam('74LS')) },
];

type Key = keyof LogicFamFields;
const GROUPS: { title: string; fields: { key: Key; label: string }[] }[] = [
  {
    title: 'Driving gate: output',
    fields: [
      { key: 'voh', label: 'VOH min (V)' },
      { key: 'vol', label: 'VOL max (V)' },
      { key: 'ioh', label: 'IOH, sourced (mA)' },
      { key: 'iol', label: 'IOL, sunk (mA)' },
    ],
  },
  {
    title: 'Driven gate: each input',
    fields: [
      { key: 'vih', label: 'VIH min (V)' },
      { key: 'vil', label: 'VIL max (V)' },
      { key: 'iih', label: 'IIH (mA)' },
      { key: 'iil', label: 'IIL (mA)' },
    ],
  },
  {
    title: 'Driving gate: supply and speed',
    fields: [
      { key: 'vcc', label: 'VCC (V)' },
      { key: 'icch', label: 'ICCH per gate (mA)' },
      { key: 'iccl', label: 'ICCL per gate (mA)' },
      { key: 'tplh', label: 'tPLH (ns)' },
      { key: 'tphl', label: 'tPHL (ns)' },
    ],
  },
];

/** The driver's output levels beside the load's input thresholds, with both noise margins between them. */
function Levels({ r, width }: { r: LogicFamResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 380);
  const i = r.input;
  const top = 30;
  const H = 200;
  const y = (v: number) => top + (1 - v / i.vcc) * H;
  const colW = 64;
  const xOut = 54;
  const xIn = w - 54 - colW;
  const gapL = xOut + colW;
  const gapR = xIn;
  const mid = (gapL + gapR) / 2;
  const band = (from: number, to: number, ok: boolean, label: string, key: string) => {
    const y1 = y(Math.max(from, to));
    const y2 = y(Math.min(from, to));
    const col = ok ? c.success : c.danger;
    return (
      <G key={key}>
        <Rect x={gapL + 6} y={y1} width={gapR - gapL - 12} height={Math.max(2, y2 - y1)} fill={col} fillOpacity={0.2} stroke={col} strokeWidth={1.5} strokeDasharray={ok ? undefined : '4 3'} />
        <SvgText x={mid} y={(y1 + y2) / 2 + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {label}
        </SvgText>
      </G>
    );
  };
  const tick = (x: number, v: number, name: string, anchor: 'end' | 'start', key: string) => (
    <G key={key}>
      <Line x1={anchor === 'end' ? x : x - 4} y1={y(v)} x2={anchor === 'end' ? x + 4 : x} y2={y(v)} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={anchor === 'end' ? x - 2 : x + 2} y={y(v) + 3.5} fontSize={9} textAnchor={anchor} fill={c.text}>
        {`${name} ${fmtLogicFam(v)}`}
      </SvgText>
    </G>
  );
  return (
    <Svg width={w} height={top + H + 22}>
      <SvgText x={xOut + colW / 2} y={14} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Output
      </SvgText>
      <SvgText x={xIn + colW / 2} y={14} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Input
      </SvgText>
      {/* Driver: guaranteed high and low output ranges. */}
      <Rect x={xOut} y={y(i.vcc)} width={colW} height={y(i.voh) - y(i.vcc)} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={1.5} />
      <Rect x={xOut} y={y(i.vol)} width={colW} height={Math.max(1, y(0) - y(i.vol))} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} strokeWidth={1.5} />
      <Rect x={xOut} y={y(i.voh)} width={colW} height={y(i.vol) - y(i.voh)} fill="none" stroke={c.border} strokeWidth={1} strokeDasharray="3 3" />
      {/* Load: read as high, read as low, and the undefined region between. */}
      <Rect x={xIn} y={y(i.vcc)} width={colW} height={Math.max(1, y(i.vih) - y(i.vcc))} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={1.5} />
      <Rect x={xIn} y={y(i.vil)} width={colW} height={Math.max(1, y(0) - y(i.vil))} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} strokeWidth={1.5} />
      <Rect x={xIn} y={y(i.vih)} width={colW} height={y(i.vil) - y(i.vih)} fill={c.warning} fillOpacity={0.18} stroke={c.warning} strokeWidth={1} strokeDasharray="3 3" />
      <SvgText x={xOut + colW / 2} y={(y(i.vcc) + y(i.voh)) / 2 + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        high
      </SvgText>
      <SvgText x={xOut + colW / 2} y={(y(i.vol) + y(0)) / 2 + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        low
      </SvgText>
      <SvgText x={xIn + colW / 2} y={(y(i.vcc) + y(i.vih)) / 2 + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        high
      </SvgText>
      <SvgText x={xIn + colW / 2} y={(y(i.vih) + y(i.vil)) / 2 + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        ?
      </SvgText>
      <SvgText x={xIn + colW / 2} y={(y(i.vil) + y(0)) / 2 + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        low
      </SvgText>
      {band(i.voh, i.vih, r.nmh >= 0, `NMH ${fmtLogicFam(r.nmh)} V`, 'nmh')}
      {band(i.vil, i.vol, r.nml >= 0, `NML ${fmtLogicFam(r.nml)} V`, 'nml')}
      {[
        { v: i.vcc, n: 'VCC' },
        { v: i.voh, n: 'VOH' },
        { v: i.vol, n: 'VOL' },
      ].map((t) => tick(xOut, t.v, t.n, 'end', `o${t.n}`))}
      {[
        { v: i.vih, n: 'VIH' },
        { v: i.vil, n: 'VIL' },
      ].map((t) => tick(xIn + colW, t.v, t.n, 'start', `i${t.n}`))}
      <Line x1={xOut - 4} y1={y(0)} x2={xIn + colW + 4} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={xOut - 2} y={y(0) + 14} fontSize={9} textAnchor="end" fill={c.text}>
        0 V
      </SvgText>
    </Svg>
  );
}

export default function LogicFamLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<LogicFamFields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseLogicFam(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LogicFamResult>(() => solveLogicFam(parseLogicFam(e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLogicFam(parsed.values));
  const r = last;
  const i = r.input;
  const fmt = fmtLogicFam;

  return (
    <Screen title="TTL and CMOS logic families" subtitle="One gate driving others: high and low noise margins, whether the voltage levels of two families match, fan-out from the output and input currents, and the power-delay product." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`lf-example-${k}`} />
              ))}
            </Row>
            {GROUPS.map((g) => (
              <Stack key={g.title} gap={space.xs}>
                <T variant="smallStrong">{g.title}</T>
                <Row wrap gap={space.sm}>
                  {g.fields.map((d) => (
                    <View key={d.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                      <Input label={d.label} value={f[d.key]} onChangeText={(v) => setF({ ...f, [d.key]: v })} keyboardType="decimal-pad" testID={`lf-${d.key}`} />
                    </View>
                  ))}
                </Row>
              </Stack>
            ))}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="lf-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Voltage levels</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Output high from ${fmt(i.voh)} V, low up to ${fmt(i.vol)} V. Input reads high from ${fmt(i.vih)} V and low up to ${fmt(i.vil)} V. High noise margin ${fmt(r.nmh)} V, low noise margin ${fmt(r.nml)} V.`}
              style={{ alignItems: 'center' }}
            >
              <Levels r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="high" />
              <LegendItem color={c.secondary} mark="■" label="low" />
              <LegendItem color={c.warning} mark="?" label="input undefined" />
              <LegendItem color={c.success} mark="■" label="margin" />
              <LegendItem color={c.danger} mark="■" label="negative margin" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Logic family working"
              header={['Quantity', 'Value']}
              rows={[
                ['NMH = VOH − VIH', `${fmt(r.nmh)} V`],
                ['NML = VIL − VOL', `${fmt(r.nml)} V`],
                ['Levels compatible', r.compatible ? 'yes' : 'no'],
                ['Fan-out high ⌊IOH/IIH⌋', String(r.fanHigh)],
                ['Fan-out low ⌊IOL/IIL⌋', String(r.fanLow)],
                ['Fan-out', String(r.fanOut)],
                ['Power VCC(ICCH+ICCL)/2', `${fmt(r.power)} mW`],
                ['tpd = (tPLH+tPHL)/2', `${fmt(r.tpd)} ns`],
                ['Power-delay product', `${fmt(r.pdp)} pJ`],
              ]}
              testID="lf-working"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Use the worst-case datasheet values: the lowest high output VOH(min) against the highest voltage an input needs to call high, VIH(min); the highest low output VOL(max) against VIL(max). Both margins must be at least 0.'}</T>
            <T variant="small">{'A TTL output (VOH about 2.7 V) is too low for a 74HC input (VIH 3.5 V at 5 V). 74HCT parts have TTL-style input thresholds, which is why they are used to join the two families.'}</T>
            <T variant="small">{'Fan-out is limited by whichever state needs more current per input. TTL usually runs out in the low state, because each low input pushes about 0.4 to 1.6 mA back into the driver.'}</T>
            <T variant="small">{'The power-delay product (speed-power product) is the energy per switching; lower is better.'}</T>
            <T variant="caption" tone="faint">{'Static values only. CMOS draws almost no current when idle, so its real power is mostly dynamic (C·V²·f) and its real fan-out is limited by input capacitance slowing the edges, not by the huge current ratio shown here. Family values are typical teaching figures at 5 V and 25 °C; check the datasheet of the exact part.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="logicfam" />
      </Stack>
    </Screen>
  );
}
