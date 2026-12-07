import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { CIRCUIT_EXAMPLES, describe, parseCircuit, si, solveCircuit, type CircuitFrame, type CircuitSolution, type Net } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space } from '@/theme/tokens';

const START = CIRCUIT_EXAMPLES[2];

function solve(text: string, voltsText: string): { net?: Net; sol?: CircuitSolution; error?: string } {
  const p = parseCircuit(text);
  if (!p.net) return { error: p.error };
  const volts = Number(voltsText.replace(/\s*V$/i, ''));
  const r = solveCircuit(p.net, volts);
  return 'error' in r ? { net: p.net, error: r.error } : { net: p.net, sol: r };
}

export default function CircuitsLab() {
  const [text, setText] = useState<string>(START.text);
  const [volts, setVolts] = useState(String(START.volts));
  // The last network that solved, so the picture stays while the student is mid-edit.
  const [good, setGood] = useState(() => solve(START.text, String(START.volts)) as { net: Net; sol: CircuitSolution });
  const [error, setError] = useState<{ text?: string; volts?: string }>({});

  const update = (t: string, v: string) => {
    setText(t);
    setVolts(v);
    const p = parseCircuit(t);
    if (!p.net) return setError({ text: p.error });
    const r = solve(t, v);
    if (!r.sol) return setError({ volts: r.error });
    setError({});
    setGood({ net: r.net!, sol: r.sol });
  };

  return (
    <Screen title="DC circuits" subtitle="Resistors in series and parallel, solved step by step with Ohm’s law" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <T variant="smallStrong">Examples</T>
            <Row wrap gap={space.xs}>
              {CIRCUIT_EXAMPLES.map((ex) => (
                <Chip key={ex.label} label={ex.label} selected={text === ex.text && volts === String(ex.volts)} onPress={() => update(ex.text, String(ex.volts))} testID={`circuit-ex-${ex.label.toLowerCase()}`} />
              ))}
            </Row>
            <Input
              label="Resistor network (ohms)"
              hint="Use + for series and || for parallel, with brackets. Parallel is worked out first. 4.7k = 4700 Ω, 1M = one million Ω. Up to 12 resistors."
              value={text}
              onChangeText={(t) => update(t, volts)}
              autoCapitalize="none"
              autoCorrect={false}
              error={error.text}
              testID="circuit-net"
            />
            <Input label="Source voltage (V)" value={volts} onChangeText={(v) => update(text, v)} keyboardType="decimal-pad" error={error.volts} testID="circuit-volts" />
          </Stack>
        </Card>
        <Solution key={`${describe(good.net)}|${good.sol.totalOhms}|${good.sol.totalAmps}`} net={good.net} sol={good.sol} />
        <T variant="small" tone="muted">
          This is an ideal model: a perfect voltage source and exact resistances, with no wire resistance or tolerance. Real parts differ by their tolerance (often ±1% or ±5%).
        </T>
      </Stack>
    </Screen>
  );
}

function Solution({ net, sol }: { net: Net; sol: CircuitSolution }) {
  const { c } = useTheme();
  const s = useStepper(sol.frames.length, sol);
  const f = sol.frames[Math.min(s.index, sol.frames.length - 1)]!;
  const done = s.index === sol.frames.length - 1;
  return (
    <>
      <Card>
        <Stack gap={space.md}>
          <T variant="smallStrong" testID="circuit-summary">
            {`${describe(net)}: total ${si(sol.totalOhms, 'Ω')}, ${si(sol.totalAmps, 'A')} from the source`}
          </T>
          <ScrollView horizontal tabIndex={0} accessibilityLabel="Circuit diagram. Scroll sideways if it is wider than the screen." contentContainerStyle={{ paddingVertical: space.xs }}>
            <View accessible accessibilityRole="image" accessibilityLabel={`Circuit: ${describe(net)}, connected across the source. Highlighted now: ${f.focus.join(', ')}.`}>
              <Row gap={space.xs} style={{ alignItems: 'center' }}>
                <Terminal label="+" />
                <Block net={net} frame={f} />
                <Terminal label="−" />
              </Row>
            </View>
          </ScrollView>
          <Row wrap gap={space.md}>
            <LegendItem color={c.warning} mark="●" label="This step" />
            <LegendItem color={c.accent} mark="✓" label="Values known" />
          </Row>
          <StepControls s={s} note={f.note} />
        </Stack>
      </Card>
      {done ? (
        <Card testID="circuit-results">
          <Stack gap={space.sm}>
            <T variant="h3">Results</T>
            <Row style={{ justifyContent: 'space-between' }}>
              {['Resistor', 'Voltage', 'Current', 'Power'].map((h) => (
                <T key={h} variant="caption" tone="muted" style={{ flex: 1 }}>
                  {h}
                </T>
              ))}
            </Row>
            {sol.results.map((r) => (
              <View key={r.id} testID={`circuit-row-${r.id}`} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T variant="smallStrong" style={{ flex: 1 }}>
                  {`${r.id} ${si(r.ohms, 'Ω')}`}
                </T>
                <T variant="small" style={{ flex: 1 }}>
                  {si(r.volts, 'V')}
                </T>
                <T variant="small" style={{ flex: 1 }}>
                  {si(r.amps, 'A')}
                </T>
                <T variant="small" style={{ flex: 1 }}>
                  {si(r.watts, 'W')}
                </T>
              </View>
            ))}
            <T variant="smallStrong" style={{ marginTop: space.sm }}>
              Check it yourself
            </T>
            {sol.checks.map((ch) => (
              <T key={ch} variant="small" tone="muted">
                {`• ${ch}`}
              </T>
            ))}
          </Stack>
        </Card>
      ) : null}
    </>
  );
}

function Terminal({ label }: { label: string }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: c.text, alignItems: 'center', justifyContent: 'center' }}>
      <T variant="smallStrong">{label}</T>
    </View>
  );
}

/** Series parts sit in a row joined by wires; parallel parts stack between two rails. */
function Block({ net, frame }: { net: Net; frame: CircuitFrame }) {
  const { c } = useTheme();
  if (net.kind === 'R') {
    const hot = frame.focus.includes(net.id);
    const k = frame.known[net.id];
    return (
      <View style={{ minWidth: 72, borderWidth: hot ? 3 : 1.5, borderColor: hot ? c.warning : k ? c.accent : c.border, borderRadius: radius.sm, paddingHorizontal: space.sm, paddingVertical: 4, alignItems: 'center', backgroundColor: c.card }} testID={`circuit-r-${net.id}`}>
        <T variant="smallStrong" style={{ fontFamily: fonts.bodySemi }}>
          {net.id}
        </T>
        <T variant="caption" tone="muted">
          {si(net.ohms, 'Ω')}
        </T>
        {k?.volts !== undefined ? (
          <T variant="caption" style={{ color: c.accent }}>
            {`${si(k.volts, 'V')} · ${si(k.amps!, 'A')}`}
          </T>
        ) : null}
      </View>
    );
  }
  if (net.kind === 'series') {
    return (
      <Row style={{ alignItems: 'center' }}>
        {net.parts.map((p, i) => (
          <Row key={i} style={{ alignItems: 'center' }}>
            {i > 0 ? <Wire /> : null}
            <Block net={p} frame={frame} />
          </Row>
        ))}
      </Row>
    );
  }
  return (
    <Row style={{ alignItems: 'stretch' }}>
      <View style={{ width: 2, backgroundColor: c.text, marginVertical: 18 }} />
      <View style={{ gap: space.xs }}>
        {net.parts.map((p, i) => (
          <Row key={i} style={{ alignItems: 'center' }}>
            <Wire />
            <Block net={p} frame={frame} />
            <Wire />
          </Row>
        ))}
      </View>
      <View style={{ width: 2, backgroundColor: c.text, marginVertical: 18 }} />
    </Row>
  );
}

function Wire() {
  const { c } = useTheme();
  return <View style={{ width: 14, height: 2, backgroundColor: c.text }} />;
}
