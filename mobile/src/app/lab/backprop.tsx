import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseBackprop, sig4, solveBackprop, type BackpropResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  x: string;
  t: string;
  h1: string;
  h2: string;
  out: string;
  eta: string;
}

const EXAMPLES: Example[] = [
  { label: 'Textbook: x = (0.35, 0.9)', x: '0.35 0.9', t: '0.5', h1: '0.1 0.8 0', h2: '0.4 0.6 0', out: '0.3 0.9 0', eta: '1' },
  { label: 'With biases, target 1', x: '1 0', t: '1', h1: '0.5 -0.5 0.1', h2: '0.3 0.2 -0.1', out: '0.7 -0.4 0.2', eta: '0.5' },
  { label: 'XOR network, input (1, 1)', x: '1 1', t: '0', h1: '2 2 -1', h2: '-2 -2 3', out: '5 5 -7', eta: '2' },
];

type View2 = 'before' | 'after';

/** Inputs, hidden units and the output with every weight; edges coloured by how the step changed them. */
function Network({ r, width, show }: { r: BackpropResult; width: number; show: View2 }) {
  const { c } = useTheme();
  const h = 230;
  const xs = [Math.max(34, width * 0.14), width * 0.5, Math.min(width - 34, width * 0.86)];
  const yIn = [70, 170];
  const yOut = 120;
  const f = show === 'before' ? r.before : r.after;
  const w1 = show === 'before' ? r.input.h1 : r.newH1;
  const w2 = show === 'before' ? r.input.h2 : r.newH2;
  const v = show === 'before' ? r.input.out : r.newOut;
  const changes = [
    [r.newH1[0] - r.input.h1[0], r.newH1[1] - r.input.h1[1]],
    [r.newH2[0] - r.input.h2[0], r.newH2[1] - r.input.h2[1]],
  ];
  const colour = (d: number) => (Math.abs(d) < 1e-12 ? c.text : d > 0 ? c.accent : c.warning);
  const node = (x: number, y: number, name: string, value: number, fill: string) => (
    <G key={name}>
      <Circle cx={x} cy={y} r={24} fill={fill} fillOpacity={0.2} stroke={c.text} strokeOpacity={0.6} />
      <SvgText x={x} y={y - 3} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
        {name}
      </SvgText>
      <SvgText x={x} y={y + 11} fontSize={10} fill={c.text} textAnchor="middle">
        {sig4(value)}
      </SvgText>
    </G>
  );
  const label = (x1: number, y1: number, x2: number, y2: number, t: number, text: string, key: string) => (
    <SvgText key={key} x={x1 + (x2 - x1) * t} y={y1 + (y2 - y1) * t - 5} fontSize={10} fill={c.text} textAnchor="middle">
      {text}
    </SvgText>
  );
  return (
    <Svg width={width} height={h}>
      <G>
        {[0, 1].map((i) =>
          [0, 1].map((j) => (
            <Line key={`w${i}${j}`} x1={xs[0]! + 24} y1={yIn[i]} x2={xs[1]! - 24} y2={yIn[j]} stroke={colour(changes[j]![i]!)} strokeWidth={2} />
          )),
        )}
        {[0, 1].map((j) => (
          <Line key={`v${j}`} x1={xs[1]! + 24} y1={yIn[j]} x2={xs[2]! - 24} y2={yOut} stroke={colour(r.newOut[j]! - r.input.out[j]!)} strokeWidth={2.5} />
        ))}
        {[0, 1].map((i) => [0, 1].map((j) => label(xs[0]! + 24, yIn[i]!, xs[1]! - 24, yIn[j]!, i === j ? 0.5 : 0.25, sig4((j === 0 ? w1 : w2)[i]!), `lw${i}${j}`)))}
        {[0, 1].map((j) => label(xs[1]! + 24, yIn[j]!, xs[2]! - 24, yOut, 0.5, sig4(v[j]!), `lv${j}`))}
        {node(xs[0]!, yIn[0]!, 'x1', r.input.x[0], c.secondary)}
        {node(xs[0]!, yIn[1]!, 'x2', r.input.x[1], c.secondary)}
        {node(xs[1]!, yIn[0]!, 'h1', f.h[0], c.accent)}
        {node(xs[1]!, yIn[1]!, 'h2', f.h[1], c.accent)}
        {node(xs[2]!, yOut, 'o', f.o, c.warning)}
        <SvgText x={xs[2]!} y={yOut + 44} fontSize={10} fill={c.text} textAnchor="middle">
          {`t = ${sig4(r.input.target)}`}
        </SvgText>
        <SvgText x={xs[1]!} y={h - 6} fontSize={10} fill={c.text} textAnchor="middle">
          {`E = ${sig4(f.error)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function BackpropLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [x, setX] = useState(e0.x);
  const [t, setT] = useState(e0.t);
  const [h1, setH1] = useState(e0.h1);
  const [h2, setH2] = useState(e0.h2);
  const [out, setOut] = useState(e0.out);
  const [eta, setEta] = useState(e0.eta);
  const [show, setShow] = useState<View2>('before');
  const [width, setWidth] = useState(320);
  const parsed = parseBackprop(x, t, h1, h2, out, eta);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BackpropResult>(() => solveBackprop(parseBackprop(e0.x, e0.t, e0.h1, e0.h2, e0.out, e0.eta).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBackprop(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setX(e.x);
    setT(e.t);
    setH1(e.h1);
    setH2(e.h2);
    setOut(e.out);
    setEta(e.eta);
  };
  const arrow = (a: number, b: number) => `${sig4(a)} → ${sig4(b)}`;

  return (
    <Screen title="Backpropagation: one training step" subtitle="A 2-2-1 network of sigmoid units: the forward pass, the output and hidden deltas, every weight update, and the error before and after." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={x === e.x && t === e.t && h1 === e.h1 && h2 === e.h2 && out === e.out && eta === e.eta} onPress={() => apply(e)} testID={`bp-example-${i}`} />
              ))}
            </Row>
            <Input label="Inputs x1 x2" value={x} onChangeText={setX} autoCapitalize="none" testID="bp-x" />
            <Input label="Target t (0 to 1)" value={t} onChangeText={setT} keyboardType="decimal-pad" testID="bp-t" />
            <Input label="h1: weight from x1, weight from x2, bias" value={h1} onChangeText={setH1} autoCapitalize="none" testID="bp-h1" />
            <Input label="h2: weight from x1, weight from x2, bias" value={h2} onChangeText={setH2} autoCapitalize="none" testID="bp-h2" />
            <Input label="Output: weight from h1 (v1), from h2 (v2), bias" value={out} onChangeText={setOut} autoCapitalize="none" testID="bp-out" />
            <Input label="Learning rate η" value={eta} onChangeText={setEta} keyboardType="decimal-pad" testID="bp-eta" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="bp-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The network</T>
            <Row wrap gap={space.xs}>
              <Chip label="Before the step" selected={show === 'before'} onPress={() => setShow('before')} testID="bp-before" />
              <Chip label="After the step" selected={show === 'after'} onPress={() => setShow('after')} testID="bp-after" />
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${show === 'before' ? 'Before' : 'After'} the step: h1 = ${sig4((show === 'before' ? r.before : r.after).h[0])}, h2 = ${sig4((show === 'before' ? r.before : r.after).h[1])}, output ${sig4((show === 'before' ? r.before : r.after).o)}, error ${sig4((show === 'before' ? r.before : r.after).error)}.`}
            >
              <Network r={r} width={width} show={show} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Weight went up" />
              <LegendItem color={c.warning} mark="━" label="Weight went down" />
              <LegendItem color={c.textMuted} mark="━" label="Unchanged" />
            </Row>
            <T variant="small" testID="bp-weights">
              {`x1→h1 ${arrow(r.input.h1[0], r.newH1[0])}; x2→h1 ${arrow(r.input.h1[1], r.newH1[1])}; x1→h2 ${arrow(r.input.h2[0], r.newH2[0])}; x2→h2 ${arrow(r.input.h2[1], r.newH2[1])}; h1→o ${arrow(r.input.out[0], r.newOut[0])}; h2→o ${arrow(r.input.out[1], r.newOut[1])}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'σ′(net) = σ(1 − σ), which is why every delta has an o(1 − o) or h(1 − h) factor. Near 0 or 1 that factor is tiny, so a saturated unit learns slowly.'}</T>
            <T variant="small">{'Each weight moves by η × (delta of the unit it feeds) × (the signal on the weight). The hidden deltas use the output weights before they were updated.'}</T>
            <T variant="small">{'One step with a small η lowers the error for this example; a large η can overshoot. Real training repeats this over many examples and epochs.'}</T>
            <T variant="caption" tone="faint">
              {'One example, squared error E = ½(t − o)², sigmoid everywhere, and the update w ← w + η·δ·input (the same as w − η ∂E/∂w). Other losses (cross-entropy) and activations (ReLU) change the deltas.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="backprop" />
      </Stack>
    </Screen>
  );
}
