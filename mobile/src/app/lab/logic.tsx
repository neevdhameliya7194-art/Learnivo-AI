import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { fullAdder, gate, GATE_EXPRESSION, GATES, rippleAdd, truthTable, type Gate } from '@learnivo/shared';
import { Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Mode = 'gates' | 'adder' | 'ripple';
type Bit = 0 | 1;

export default function LogicLab() {
  const [mode, setMode] = useState<Mode>('gates');
  return (
    <Screen title="Logic circuits" subtitle="Flip the inputs and watch the outputs change" back>
      <Stack gap={space.md}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'gates', label: 'Gates' },
            { value: 'adder', label: 'Full adder' },
            { value: 'ripple', label: '4-bit adder' },
          ]}
        />
        {mode === 'gates' ? <Gates /> : mode === 'adder' ? <Adder /> : <Ripple />}
      </Stack>
    </Screen>
  );
}

/** A big 0/1 switch, announced as a switch with its value. */
function BitSwitch({ name, value, onChange }: { name: string; value: Bit; onChange: (b: Bit) => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={`Input ${name}`}
      accessibilityState={{ checked: value === 1 }}
      aria-checked={value === 1}
      onPress={() => onChange(value ? 0 : 1)}
      testID={`bit-${name}`}
      style={{ minWidth: 64, minHeight: 48, borderRadius: radius.md, borderWidth: 2, borderColor: value ? c.accent : c.border, backgroundColor: value ? c.accentSoft : c.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md }}>
      <T variant="smallStrong" tone={value ? 'accent' : 'muted'}>
        {name} = {value}
      </T>
    </Pressable>
  );
}

function Output({ name, value, testID }: { name: string; value: Bit; testID?: string }) {
  const { c } = useTheme();
  return (
    <View testID={testID} accessible accessibilityLabel={`${name} is ${value}`} style={{ minWidth: 64, minHeight: 48, borderRadius: radius.md, backgroundColor: value ? c.accent : c.cardAlt, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md }}>
      <T variant="bodyStrong" style={{ color: value ? c.accentText : c.text }}>
        {name} = {value}
      </T>
    </View>
  );
}

function Gates() {
  const { c } = useTheme();
  const [g, setG] = useState<Gate>('AND');
  const [a, setA] = useState<Bit>(1);
  const [b, setB] = useState<Bit>(0);
  const unary = g === 'NOT';
  const out = gate(g, a, b);
  return (
    <>
      <Card>
        <Row wrap gap={space.xs}>
          {GATES.map((x) => (
            <Chip key={x} label={x} selected={g === x} onPress={() => setG(x)} testID={`gate-${x}`} />
          ))}
        </Row>
      </Card>
      <Card>
        <Stack gap={space.md}>
          <Row wrap gap={space.md}>
            <BitSwitch name="A" value={a} onChange={setA} />
            {unary ? null : <BitSwitch name="B" value={b} onChange={setB} />}
            <T variant="h3">→ {g} →</T>
            <Output name="Out" value={out} testID="gate-out" />
          </Row>
          <T variant="small">Expression: Out = {GATE_EXPRESSION[g]}</T>
          <View accessibilityRole="none" style={{ gap: 2 }}>
            <T variant="smallStrong">Truth table (◀ = your inputs)</T>
            {truthTable(g).map((r) => {
              const mine = r.a === a && (unary || r.b === b);
              return (
                <View key={`${r.a}${r.b ?? ''}`} style={{ flexDirection: 'row', gap: space.lg, paddingVertical: 4, paddingHorizontal: space.sm, borderRadius: 6, backgroundColor: mine ? c.accentSoft : 'transparent' }}>
                  <T variant="mono">A={r.a}</T>
                  {unary ? null : <T variant="mono">B={r.b}</T>}
                  <T variant="mono">Out={r.out}</T>
                  {mine ? <T variant="mono">◀</T> : null}
                </View>
              );
            })}
          </View>
          <T variant="small" tone="muted">
            NAND and NOR are “universal”: any circuit can be built from just one of them.
          </T>
        </Stack>
      </Card>
    </>
  );
}

function Adder() {
  const [a, setA] = useState<Bit>(1);
  const [b, setB] = useState<Bit>(1);
  const [cin, setCin] = useState<Bit>(0);
  const r = fullAdder(a, b, cin);
  return (
    <Card>
      <Stack gap={space.md}>
        <Row wrap gap={space.md}>
          <BitSwitch name="A" value={a} onChange={setA} />
          <BitSwitch name="B" value={b} onChange={setB} />
          <BitSwitch name="Cin" value={cin} onChange={setCin} />
        </Row>
        <Row wrap gap={space.md}>
          <Output name="Sum" value={r.sum} testID="adder-sum" />
          <Output name="Carry" value={r.carry} testID="adder-carry" />
        </Row>
        <Stack gap={2}>
          {r.steps.map((s) => (
            <T key={s} variant="mono">
              {s}
            </T>
          ))}
        </Stack>
        <T variant="small" tone="muted">
          Check: {a} + {b} + {cin} = {a + b + cin} = binary {r.carry}
          {r.sum} (carry {r.carry}, sum {r.sum}). A full adder is two half adders plus an OR gate.
        </T>
      </Stack>
    </Card>
  );
}

function Ripple() {
  const [xText, setXText] = useState('11');
  const [yText, setYText] = useState('6');
  const parse = (t: string) => {
    const v = Number(t);
    return t.trim() !== '' && Number.isInteger(v) && v >= 0 && v <= 15 ? v : null;
  };
  const x = parse(xText);
  const y = parse(yText);
  const r = x !== null && y !== null ? rippleAdd(x, y, 4) : null;
  const bin = (v: number) => v.toString(2).padStart(4, '0');
  return (
    <Card>
      <Stack gap={space.md}>
        <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Input label="X (0–15)" value={xText} onChangeText={setXText} keyboardType="number-pad" error={x === null ? 'Use 0 to 15.' : null} testID="ripple-x" />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Y (0–15)" value={yText} onChangeText={setYText} keyboardType="number-pad" error={y === null ? 'Use 0 to 15.' : null} testID="ripple-y" />
          </View>
        </Row>
        {r && x !== null && y !== null ? (
          <>
            <Stack gap={2}>
              <T variant="mono">{`  X = ${bin(x)}  (${x})`}</T>
              <T variant="mono">{`+ Y = ${bin(y)}  (${y})`}</T>
              <T variant="mono" testID="ripple-result">{`= ${r.carryOut}${[...r.sumBits].reverse().join('')}  (${r.value})`}</T>
            </Stack>
            <Stack gap={2}>
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
            <T variant="small" tone="muted">
              {r.carryOut
                ? `The final carry is 1: the answer ${r.value} doesn’t fit in 4 bits (max 15), so a 4-bit register would overflow and keep only ${r.value - 16}.`
                : 'Each bit waits for the carry from the bit before it, which is why ripple-carry adders get slow for wide numbers (carry-lookahead fixes this).'}
            </T>
          </>
        ) : null}
      </Stack>
    </Card>
  );
}
