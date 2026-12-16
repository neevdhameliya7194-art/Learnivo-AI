import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { SOFTMAX_LIMITS, parseSoftmax, showSoftmax, solveSoftmax, type SoftmaxResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; logits: string; target: string; t: string }[] = [
  { label: 'Textbook 2, 1, 0.1', logits: '2, 1, 0.1', target: '1', t: '1' },
  { label: 'Wrong guess', logits: '1.5, 3, −0.5, 0.2', target: '1', t: '1' },
  { label: 'High temperature', logits: '2, 1, 0.1', target: '1', t: '5' },
  { label: 'Low temperature', logits: '2, 1, 0.1', target: '1', t: '0.2' },
];

/** Probability of each class as a bar, the true class outlined at 1 (the one-hot target). */
function Probs({ r, width }: { r: SoftmaxResult; width: number }) {
  const { c } = useTheme();
  const n = r.classes.length;
  const top = 18;
  const h = 130;
  const left = 30;
  const slot = Math.max(30, (width - left - 8) / n);
  const bw = Math.min(46, slot * 0.6);
  const y = (p: number) => top + h * (1 - p);
  return (
    <Svg width={width} height={top + h + 40}>
      {[0, 0.5, 1].map((g) => (
        <G key={g}>
          <Line x1={left} y1={y(g)} x2={width - 4} y2={y(g)} stroke={c.text} strokeOpacity={0.15} strokeWidth={1} />
          <SvgText x={left - 4} y={y(g) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {String(g)}
          </SvgText>
        </G>
      ))}
      {r.classes.map((cl, i) => {
        const x = left + i * slot + (slot - bw) / 2;
        const isTrue = cl.k === r.input.target;
        const col = cl.k === r.predicted ? c.accent : c.secondary;
        return (
          <G key={cl.k}>
            {isTrue ? <Rect x={x - 3} y={y(1)} width={bw + 6} height={h} fill="none" stroke={c.warning} strokeWidth={2} strokeDasharray="5 3" /> : null}
            <Rect x={x} y={y(cl.p)} width={bw} height={Math.max(1, h * cl.p)} fill={col} fillOpacity={0.35} stroke={col} strokeWidth={1.5} />
            <SvgText x={x + bw / 2} y={y(cl.p) - 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
              {showSoftmax(cl.p)}
            </SvgText>
            <SvgText x={x + bw / 2} y={top + h + 15} fontSize={11} textAnchor="middle" fill={c.text}>
              {`class ${cl.k}`}
            </SvgText>
            <SvgText x={x + bw / 2} y={top + h + 30} fontSize={10} textAnchor="middle" fill={c.text}>
              {`z = ${showSoftmax(cl.z)}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** The gradient p − y for each logit: the true class is pushed up, every other class down. */
function Grads({ r, width }: { r: SoftmaxResult; width: number }) {
  const { c } = useTheme();
  const n = r.classes.length;
  const left = 30;
  const slot = Math.max(30, (width - left - 8) / n);
  const bw = Math.min(46, slot * 0.6);
  const mid = 64;
  const scale = 52 / Math.max(1e-9, ...r.classes.map((cl) => Math.abs(cl.grad)));
  return (
    <Svg width={width} height={mid * 2 + 4}>
      <Line x1={left} y1={mid} x2={width - 4} y2={mid} stroke={c.text} strokeOpacity={0.4} strokeWidth={1} />
      {r.classes.map((cl, i) => {
        const x = left + i * slot + (slot - bw) / 2;
        const hgt = Math.abs(cl.grad) * scale;
        const col = cl.grad < 0 ? c.success : c.danger;
        const yTop = cl.grad < 0 ? mid : mid - hgt;
        return (
          <G key={cl.k}>
            <Rect x={x} y={yTop} width={bw} height={Math.max(1, hgt)} fill={col} fillOpacity={0.3} stroke={col} strokeWidth={1.5} />
            <SvgText x={x + bw / 2} y={cl.grad < 0 ? mid + hgt + 12 : mid - hgt - 4} fontSize={10} textAnchor="middle" fill={c.text}>
              {showSoftmax(cl.grad)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function SoftmaxLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [logits, setLogits] = useState(e0.logits);
  const [target, setTarget] = useState(e0.target);
  const [temp, setTemp] = useState(e0.t);
  const [width, setWidth] = useState(320);
  const parsed = parseSoftmax(logits, target, temp);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SoftmaxResult>(() => solveSoftmax(parseSoftmax(e0.logits, e0.target, e0.t).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSoftmax(parsed.values));
  const r = last;

  return (
    <Screen title="Softmax and cross-entropy" subtitle="Turn a classifier's raw scores into probabilities, then score them against the true class." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={logits === e.logits && target === e.target && temp === e.t}
                  onPress={() => {
                    setLogits(e.logits);
                    setTarget(e.target);
                    setTemp(e.t);
                  }}
                  testID={`sm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Logits (raw scores), one per class" value={logits} onChangeText={setLogits} autoCapitalize="none" autoCorrect={false} testID="sm-logits" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="True class (1, 2, …)" value={target} onChangeText={setTarget} keyboardType="number-pad" testID="sm-target" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Temperature T" value={temp} onChangeText={setTemp} keyboardType="decimal-pad" testID="sm-temp" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="sm-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Probabilities</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.classes.map((cl) => `Class ${cl.k}: logit ${showSoftmax(cl.z)}, probability ${showSoftmax(cl.p)}, gradient ${showSoftmax(cl.grad)}`).join('. ')}. The true class is ${r.input.target}.`}
            >
              <Probs r={r} width={width} />
              <T variant="smallStrong">Gradient of the loss for each logit</T>
              <Grads r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Predicted class" />
              <LegendItem color={c.secondary} mark="■" label="Other classes" />
              <LegendItem color={c.warning} mark="┄" label="True class (target 1)" />
              <LegendItem color={c.success} mark="▼" label="Negative gradient (logit goes up)" />
              <LegendItem color={c.danger} mark="▲" label="Positive gradient (logit goes down)" />
            </Row>
            <T variant="caption" tone="faint">
              Gradient descent moves each logit against its gradient: the true class’s score rises and the others fall, by how wrong each probability is.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Softmax: pᵢ = e^(zᵢ/T) ÷ Σ e^(zⱼ/T). The probabilities are positive and add to 1; adding the same number to every logit changes nothing, so subtract the largest first to avoid overflow.'}</T>
            <T variant="small">{'Cross-entropy with a one-hot target is just −ln p of the true class: 0 when the model is sure and right, large when it is sure and wrong. With uniform guessing it is ln n.'}</T>
            <T variant="small">{'The gradient for each logit is pᵢ − yᵢ (divided by T): softmax and cross-entropy together give this simple form, which is why they are used as a pair.'}</T>
            <T variant="small">{'A high temperature flattens the probabilities, a low one sharpens them toward the largest logit; the predicted class never changes.'}</T>
            <T variant="caption" tone="faint">
              {`${SOFTMAX_LIMITS.minClasses} to ${SOFTMAX_LIMITS.maxClasses} classes, logits between −${SOFTMAX_LIMITS.maxLogit} and ${SOFTMAX_LIMITS.maxLogit}, temperature ${SOFTMAX_LIMITS.minT} to ${SOFTMAX_LIMITS.maxT}. One example with a hard (one-hot) label; label smoothing, batches and averaging over examples are not shown. Natural logarithms (nats) unless stated.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="softmax" />
      </Stack>
    </Screen>
  );
}
