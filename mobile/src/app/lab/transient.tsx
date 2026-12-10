import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseTransient, showAmps, showMs, sig, solveTransient, type TransientCircuit, type TransientMode, type TransientResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; circuit: TransientCircuit; mode: TransientMode; volts: string; ohms: string; store: string; ms: string }[] = [
  { label: 'RC charging', circuit: 'rc', mode: 'rise', volts: '10', ohms: '1000', store: '100', ms: '100' },
  { label: 'RC discharging', circuit: 'rc', mode: 'decay', volts: '5', ohms: '10000', store: '10', ms: '200' },
  { label: 'RL current building up', circuit: 'rl', mode: 'rise', volts: '12', ohms: '100', store: '500', ms: '10' },
  { label: 'RL current dying away', circuit: 'rl', mode: 'decay', volts: '12', ohms: '100', store: '500', ms: '5' },
];

const PAD = 28;

/** The curve from 0 to 5τ, with the chosen time marked. */
function Curve({ r, width }: { r: TransientResult; width: number }) {
  const { c } = useTheme();
  const h = 150;
  const span = Math.max(5 * r.tauMs, r.input.ms);
  const top = r.input.mode === 'rise' ? r.table[5]!.value / (1 - Math.exp(-5)) : r.table[0]!.value;
  const x = (t: number) => PAD + (t / span) * (width - 2 * PAD);
  const y = (v: number) => h - 18 - (v / top) * (h - 36);
  const points = Array.from({ length: 81 }, (_, i) => {
    const t = (i / 80) * span;
    const v = top * (r.input.mode === 'rise' ? 1 - Math.exp(-t / r.tauMs) : Math.exp(-t / r.tauMs));
    return `${x(t).toFixed(1)},${y(v).toFixed(1)}`;
  }).join(' ');
  return (
    <Svg width={width} height={h}>
      <Line x1={PAD} y1={y(0)} x2={width - PAD} y2={y(0)} stroke={c.textFaint} strokeWidth={1.5} />
      <Line x1={PAD} y1={y(top)} x2={width - PAD} y2={y(top)} stroke={c.textFaint} strokeWidth={1} strokeDasharray="4 4" />
      {[1, 2, 3, 4, 5].map((k) =>
        k * r.tauMs <= span ? (
          <SvgText key={k} x={x(k * r.tauMs)} y={h - 4} fontSize={10} fill={c.textMuted} textAnchor="middle">
            {`${k}τ`}
          </SvgText>
        ) : null,
      )}
      <Polyline points={points} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
      <Line x1={x(r.input.ms)} y1={y(0)} x2={x(r.input.ms)} y2={y(r.value)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="3 3" />
      <Circle cx={x(r.input.ms)} cy={y(r.value)} r={5} fill={c.secondary} />
    </Svg>
  );
}

export default function TransientLab() {
  const [ex, setEx] = useState(0);
  const [circuit, setCircuit] = useState<TransientCircuit>(EXAMPLES[0]!.circuit);
  const [mode, setMode] = useState<TransientMode>(EXAMPLES[0]!.mode);
  const [volts, setVolts] = useState(EXAMPLES[0]!.volts);
  const [ohms, setOhms] = useState(EXAMPLES[0]!.ohms);
  const [store, setStore] = useState(EXAMPLES[0]!.store);
  const [ms, setMs] = useState(EXAMPLES[0]!.ms);
  const [width, setWidth] = useState(320);
  const parsed = parseTransient(circuit, mode, volts, ohms, store, ms);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TransientResult>(() => solveTransient(parseTransient('rc', 'rise', '10', '1000', '100', '100').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTransient(parsed.values));
  const r = last;
  const rc = r.input.circuit === 'rc';
  const load = (i: number) => {
    const e = EXAMPLES[i]!;
    setEx(i);
    setCircuit(e.circuit);
    setMode(e.mode);
    setVolts(e.volts);
    setOhms(e.ohms);
    setStore(e.store);
    setMs(e.ms);
  };
  const shown = (v: number) => (rc ? `${sig(v)} V` : showAmps(v));

  return (
    <Screen title="RC and RL transients" subtitle="What happens after the switch: a capacitor charging or discharging, an inductor's current building up or dying away." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={ex === i && circuit === e.circuit && mode === e.mode && volts === e.volts && ohms === e.ohms && store === e.store && ms === e.ms} onPress={() => load(i)} testID={`tr-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="RC circuit" selected={circuit === 'rc'} onPress={() => setCircuit('rc')} testID="tr-rc" />
              <Chip label="RL circuit" selected={circuit === 'rl'} onPress={() => setCircuit('rl')} testID="tr-rl" />
              <Chip label={circuit === 'rc' ? 'Charging' : 'Current building up'} selected={mode === 'rise'} onPress={() => setMode('rise')} testID="tr-rise" />
              <Chip label={circuit === 'rc' ? 'Discharging' : 'Current dying away'} selected={mode === 'decay'} onPress={() => setMode('decay')} testID="tr-decay" />
            </Row>
            <Input label={mode === 'rise' ? 'Supply voltage V (volts)' : circuit === 'rc' ? 'Starting capacitor voltage V₀ (volts)' : 'Voltage that set the starting current V (volts)'} value={volts} onChangeText={setVolts} keyboardType="decimal-pad" testID="tr-volts" />
            <Input label="Resistance R (ohms)" value={ohms} onChangeText={setOhms} keyboardType="decimal-pad" testID="tr-ohms" />
            <Input label={circuit === 'rc' ? 'Capacitance C (microfarads, µF)' : 'Inductance L (millihenries, mH)'} value={store} onChangeText={setStore} keyboardType="decimal-pad" testID="tr-store" />
            <Input label="Time after the switch t (milliseconds)" value={ms} onChangeText={setMs} keyboardType="decimal-pad" testID="tr-ms" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted" testID="tr-tau">
              {`Time constant τ = ${showMs(r.tauMs)}. After about 5τ (${showMs(5 * r.tauMs)}) the circuit has practically settled.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${rc ? 'Capacitor voltage' : 'Inductor current'} against time from 0 to 5 time constants, ${r.input.mode === 'rise' ? 'rising towards' : 'falling from'} ${shown(r.input.mode === 'rise' ? r.table[5]!.value / (1 - Math.exp(-5)) : r.table[0]!.value)}. At ${showMs(r.input.ms)} it is ${shown(r.value)}.`}>
              <Curve r={r} width={width} />
            </View>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="tr-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every time constant</T>
            <MonoTable
              label={`${rc ? 'Capacitor voltage' : 'Inductor current'} at 0 to 5 time constants`}
              header={['t', 'time', rc ? 'v_C' : 'i_L', '% of ' + (r.input.mode === 'rise' ? 'final' : 'start')]}
              rows={r.table.map((row) => [row.k === 0 ? '0' : `${row.k}τ`, showMs(row.ms), shown(row.value), `${sig(row.percent)}%`])}
              testID="tr-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A capacitor resists sudden changes of voltage; an inductor resists sudden changes of current. Both approach their new steady value along e^(−t/τ).'}</T>
            <T variant="small">{'τ = RC for a capacitor and τ = L/R for an inductor. After one τ a rise has covered 63.2% of the way and a decay has 36.8% left; after 5τ it is within 1%.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal parts, one resistor and one capacitor or inductor, a step change at t = 0, and the capacitor or inductor starting empty when charging. Values to 4 significant figures. Second-order (RLC) circuits are in the second-order systems lab.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="transient" />
      </Stack>
    </Screen>
  );
}
