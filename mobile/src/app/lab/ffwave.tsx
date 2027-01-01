import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { FFWAVE_EXAMPLES, ffWaveInputNames, parseFfWave, showFfLevel, solveFfWave, type FfWaveKind, type FfWaveTrigger, type FfWaveResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const KINDS: FfWaveKind[] = ['D', 'T', 'JK', 'SR'];
const TRIGGERS: { id: FfWaveTrigger; label: string }[] = [
  { id: 'rise', label: 'Rising edge' },
  { id: 'fall', label: 'Falling edge' },
  { id: 'level', label: 'Latch (CLK = 1)' },
];

/** A timing diagram: one square wave per signal, active edges or enabled slots marked, unknown Q shaded. */
function Timing({ r, index, width }: { r: FfWaveResult; index: number; width: number }) {
  const { c } = useTheme();
  const { kind, trigger, clk, a, b } = r.input;
  const [an, bn] = ffWaveInputNames(kind);
  const rows: { name: string; v: (0 | 1 | null)[]; color: string }[] = [
    { name: 'CLK', v: clk, color: c.secondary },
    { name: an, v: a, color: c.text },
    ...(bn ? [{ name: bn, v: b, color: c.text }] : []),
    { name: 'Q', v: r.slots.map((s) => s.q), color: c.accent },
  ];
  const w = Math.min(Math.max(width, 280), 640);
  const x0 = 38;
  const n = clk.length;
  const sw = (w - x0 - 6) / n;
  const rh = 38;
  const amp = 20;
  const top = 8;
  const h = top + rows.length * rh + 18;
  const x = (t: number) => x0 + t * sw;
  const base = (i: number) => top + i * rh + amp + 6;
  return (
    <Svg width={w} height={h}>
      {trigger === 'level'
        ? clk.map((v, t) => (v ? <Rect key={`en${t}`} x={x(t)} y={top} width={sw} height={rows.length * rh} fill={c.accent} fillOpacity={0.08} /> : null))
        : r.slots.map((s) => (s.active ? <Line key={`e${s.t}`} x1={x(s.t)} y1={top} x2={x(s.t)} y2={top + rows.length * rh} stroke={c.accent} strokeWidth={1} strokeDasharray="4 3" /> : null))}
      <Rect x={x(index)} y={top} width={sw} height={rows.length * rh} fill="none" stroke={c.warning} strokeWidth={2} />
      {rows.map((row, i) => {
        const y0 = base(i);
        const pts: string[] = [];
        row.v.forEach((v, t) => {
          const y = v === 1 ? y0 - amp : v === null ? y0 - amp / 2 : y0;
          pts.push(`${x(t)},${y}`, `${x(t + 1)},${y}`);
        });
        return (
          <G key={row.name}>
            <SvgText x={4} y={y0 - 6} fontSize={11} fontWeight="bold" fill={c.text}>
              {row.name}
            </SvgText>
            {row.v.map((v, t) => (v === null ? <Rect key={`u${t}`} x={x(t)} y={y0 - amp} width={sw} height={amp} fill={c.danger} fillOpacity={0.25} /> : null))}
            <Polyline points={pts.join(' ')} fill="none" stroke={row.color} strokeWidth={2} />
          </G>
        );
      })}
      {clk.map((_, t) =>
        sw >= 14 || t % 2 === 0 ? (
          <SvgText key={`t${t}`} x={x(t) + sw / 2} y={h - 4} fontSize={9} textAnchor="middle" fill={c.text}>
            {String(t)}
          </SvgText>
        ) : null,
      )}
    </Svg>
  );
}

const solve = (kind: FfWaveKind, trigger: FfWaveTrigger, clk: string, a: string, b: string, q0: string) => {
  const p = parseFfWave(kind, trigger, clk, a, b, q0);
  return p.values ? { r: solveFfWave(p.values) } : { error: p.error };
};

const first = FFWAVE_EXAMPLES[0];

export default function FfWaveLab() {
  const { c } = useTheme();
  const [kind, setKind] = useState<FfWaveKind>(first.kind);
  const [trigger, setTrigger] = useState<FfWaveTrigger>(first.trigger);
  const [clk, setClk] = useState<string>(first.clk);
  const [a, setA] = useState<string>(first.a);
  const [b, setB] = useState<string>(first.b);
  const [q0, setQ0] = useState<string>(first.q0);
  const [width, setWidth] = useState(320);
  const now = solve(kind, trigger, clk, a, b, q0);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FfWaveResult>(() => solve(first.kind, first.trigger, first.clk, first.a, first.b, first.q0).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.slots.length, JSON.stringify(r.input));
  const step = r.slots[s.index]!;
  const [an, bn] = ffWaveInputNames(kind);
  const [ran, rbn] = ffWaveInputNames(r.input.kind);

  return (
    <Screen title="Latch and flip-flop waveforms" subtitle="Draw Q from the clock and input waveforms: edge-triggered flip-flops change only at an edge, latches follow while the clock is high." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FFWAVE_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && trigger === e.trigger && clk === e.clk && a === e.a && b === e.b && q0 === e.q0}
                  onPress={() => {
                    setKind(e.kind);
                    setTrigger(e.trigger);
                    setClk(e.clk);
                    setA(e.a);
                    setB(e.b);
                    setQ0(e.q0);
                  }}
                  testID={`fw-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k} label={`${k}`} selected={kind === k} onPress={() => setKind(k)} testID={`fw-kind-${k.toLowerCase()}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {TRIGGERS.map((t) => (
                <Chip key={t.id} label={t.label} selected={trigger === t.id} onPress={() => setTrigger(t.id)} testID={`fw-trigger-${t.id}`} />
              ))}
            </Row>
            <Input label="CLK, one 0 or 1 per time slot" value={clk} onChangeText={setClk} autoCapitalize="none" autoCorrect={false} keyboardType="number-pad" style={{ fontFamily: 'monospace' }} testID="fw-clk" />
            <Input label={an} value={a} onChangeText={setA} autoCapitalize="none" autoCorrect={false} keyboardType="number-pad" style={{ fontFamily: 'monospace' }} testID="fw-a" />
            {bn ? <Input label={bn} value={b} onChangeText={setB} autoCapitalize="none" autoCorrect={false} keyboardType="number-pad" style={{ fontFamily: 'monospace' }} testID="fw-b" /> : null}
            <Input label="Starting Q₀" value={q0} onChangeText={setQ0} keyboardType="number-pad" testID="fw-q0" />
            {now.error ? (
              <T variant="small" tone="danger" testID="fw-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              2 to 32 slots. Each digit is the level during one equal time slot; every waveform has the same length.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fw-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Timing diagram</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Q over time: ${r.slots.map((x) => showFfLevel(x.q)).join(' ')}. Slot ${step.t} is marked.`}>
              <Timing r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark={r.input.trigger === 'level' ? '▮' : '┆'} label={r.input.trigger === 'level' ? 'latch enabled' : 'active edge'} />
              <LegendItem color={c.warning} mark="▢" label="this slot" />
              {r.unknownFrom !== null ? <LegendItem color={c.danger} mark="▮" label="Q unknown" /> : null}
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.input.trigger === 'level' ? 'Every slot with CLK = 1' : 'Every active edge'}</T>
            <MonoTable
              label="Active slots"
              header={['t', ...(rbn ? [ran, rbn] : [ran]), 'Q']}
              rows={r.slots
                .filter((x) => x.active)
                .map((x) => {
                  const at = r.input.trigger === 'level' ? x.t : x.t - 1;
                  return [String(x.t), String(r.input.a[at]), ...(rbn ? [String(r.input.b[at])] : []), showFfLevel(x.q)];
                })}
              testID="fw-table"
            />
            <T variant="caption" tone="faint">
              {r.input.trigger === 'level' ? 'The inputs in the same slot are used while the latch is transparent.' : 'The inputs are read in the slot just before each edge.'}
              {r.setupWarnings.length ? ` Inputs change right at the edge at t = ${r.setupWarnings.join(', ')}.` : ''}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Characteristic equations: D: Q⁺ = D.  T: Q⁺ = T ⊕ Q.  JK: Q⁺ = JQ′ + K′Q.  SR: Q⁺ = S + R′Q with S·R = 0.'}</T>
            <T variant="small">{'A flip-flop samples its inputs only at the active clock edge, so changes between edges are ignored. A latch is transparent while enabled, so Q follows D at once and a glitch passes straight through.'}</T>
            <T variant="small">{'A JK or T latch with J = K = 1 (or T = 1) keeps toggling while the clock stays high: the race-around condition. Edge triggering or a master–slave pair fixes it.'}</T>
            <T variant="caption" tone="faint">
              {'Time is in whole slots with no propagation delay, and an input that changes at the edge is taken at its old value. Real circuits need setup and hold time around the edge, or the output can go metastable.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ffwave" />
      </Stack>
    </Screen>
  );
}
