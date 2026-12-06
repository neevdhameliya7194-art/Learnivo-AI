import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { activate, neuronForward, trainPerceptron, truthTable, type Activation, type Gate } from '@learnivo/shared';
import { StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Mode = 'forward' | 'train';
const TRAINABLE: Exclude<Gate, 'NOT'>[] = ['AND', 'OR', 'NAND', 'NOR', 'XOR'];
const ACTS: { value: Activation; label: string }[] = [
  { value: 'step', label: 'Step' },
  { value: 'sigmoid', label: 'Sigmoid' },
  { value: 'relu', label: 'ReLU' },
];

export default function NeuronLab() {
  const [mode, setMode] = useState<Mode>('forward');
  return (
    <Screen title="A single neuron" subtitle="The building block of neural networks" back>
      <Stack gap={space.md}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'forward', label: 'Forward pass' },
            { value: 'train', label: 'Perceptron learning' },
          ]}
        />
        {mode === 'forward' ? <Forward /> : <Train />}
      </Stack>
    </Screen>
  );
}

const num = (t: string) => {
  const v = Number(t);
  return t.trim() !== '' && Number.isFinite(v) && Math.abs(v) <= 1000 ? v : null;
};

function Forward() {
  const [f, setF] = useState<Activation>('sigmoid');
  const [vals, setVals] = useState({ x1: '1', x2: '0.5', w1: '0.8', w2: '-0.4', b: '0.1' });
  const parsed = { x1: num(vals.x1), x2: num(vals.x2), w1: num(vals.w1), w2: num(vals.w2), b: num(vals.b) };
  const ok = Object.values(parsed).every((v) => v !== null);
  const r = ok ? neuronForward([parsed.x1!, parsed.x2!], [parsed.w1!, parsed.w2!], parsed.b!, f) : null;
  const field = (k: keyof typeof vals, label: string) => (
    <View style={{ flexBasis: 90, flexGrow: 1 }}>
      <Input label={label} value={vals[k]} onChangeText={(t) => setVals({ ...vals, [k]: t })} keyboardType="numbers-and-punctuation" error={parsed[k] === null ? 'Number' : null} testID={`neuron-${k}`} />
    </View>
  );
  return (
    <Card>
      <Stack gap={space.md}>
        <Row wrap gap={space.sm} style={{ alignItems: 'flex-start' }}>
          {field('x1', 'Input x₁')}
          {field('x2', 'Input x₂')}
        </Row>
        <Row wrap gap={space.sm} style={{ alignItems: 'flex-start' }}>
          {field('w1', 'Weight w₁')}
          {field('w2', 'Weight w₂')}
          {field('b', 'Bias b')}
        </Row>
        <Row wrap gap={space.xs}>
          <T variant="smallStrong">Activation</T>
          {ACTS.map((a) => (
            <Chip key={a.value} label={a.label} selected={f === a.value} onPress={() => setF(a.value)} testID={`act-${a.value}`} />
          ))}
        </Row>
        {r ? (
          <Stack gap={space.xs}>
            <T variant="mono" testID="neuron-working">
              {r.working}
            </T>
            <T variant="small" tone="muted">
              {f === 'step' ? 'Step outputs 1 when z ≥ 0, else 0: a hard yes/no.' : f === 'sigmoid' ? 'Sigmoid squashes z into (0, 1), so the output can be read as a probability.' : 'ReLU passes positive z through and outputs 0 otherwise; it is the default in deep networks.'}
            </T>
          </Stack>
        ) : null}
      </Stack>
    </Card>
  );
}

function Train() {
  const { c } = useTheme();
  const [g, setG] = useState<Exclude<Gate, 'NOT'>>('AND');
  const epochs = useMemo(() => trainPerceptron(g, 0.1, 20), [g]);
  const s = useStepper(epochs.length + 1, g);
  const e = s.index === 0 ? null : epochs[s.index - 1]!;
  const w = e?.weights ?? [0, 0];
  const bias = e?.bias ?? 0;
  const converged = epochs.at(-1)!.errors === 0;
  const note = e ? e.note : `Start with weights 0, 0 and bias 0. Each epoch goes through the 4 rows of the ${g} table and nudges the weights after every mistake: w ← w + 0.1 × (target − output) × x.`;
  return (
    <>
      <Card>
        <Row wrap gap={space.xs}>
          {TRAINABLE.map((x) => (
            <Chip key={x} label={x} selected={g === x} onPress={() => setG(x)} testID={`train-${x}`} />
          ))}
        </Row>
      </Card>
      <Card>
        <Stack gap={space.md}>
          <T variant="smallStrong" testID="train-weights">
            Weights w₁ = {w[0]}, w₂ = {w[1]}, bias = {bias}
            {e ? ` · ${e.errors} wrong this epoch` : ''}
          </T>
          <View style={{ gap: 2 }}>
            {truthTable(g).map((r) => {
              const y = activate(w[0] * r.a + w[1] * (r.b ?? 0) + bias, 'step');
              const right = y === r.out;
              return (
                <View key={`${r.a}${r.b}`} style={{ flexDirection: 'row', gap: space.lg, paddingVertical: 4, paddingHorizontal: space.sm, borderRadius: 6, backgroundColor: right ? c.accentSoft : c.dangerSoft }}>
                  <T variant="mono">
                    {r.a}, {r.b}
                  </T>
                  <T variant="mono">target {r.out}</T>
                  <T variant="mono">output {y}</T>
                  <T variant="mono" tone={right ? 'accent' : 'danger'}>
                    {right ? '✓ right' : '✗ wrong'}
                  </T>
                </View>
              );
            })}
          </View>
          <StepControls s={s} note={note} />
        </Stack>
      </Card>
      <T variant="small" tone="muted" testID="train-verdict">
        {converged
          ? `${g} is linearly separable: one straight line splits the 1s from the 0s, so the perceptron converges in ${epochs.length} epoch${epochs.length === 1 ? '' : 's'}.`
          : `${g} is not linearly separable: no single straight line splits its 1s from its 0s, so a single perceptron never gets all four rows right (stopped after ${epochs.length} epochs). A hidden layer fixes this — the reason multi-layer networks exist.`}
      </T>
    </>
  );
}
