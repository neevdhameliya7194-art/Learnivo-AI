import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseAttention, showAttention, solveAttention, type AttentionResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'the cat sat', tokens: 'the cat sat', q: '1 0; 0 1; 1 1', k: '1 0; 0 3; 1 1', v: '1 0; 0 1; 1 1', causal: false, scaled: true },
  { label: 'With a causal mask', tokens: 'the cat sat', q: '1 0; 0 1; 1 1', k: '1 0; 0 3; 1 1', v: '1 0; 0 1; 1 1', causal: true, scaled: true },
  { label: 'Large scores, no scaling', tokens: 'I like tea', q: '2 2 2 2; 1 2 1 2; 2 1 2 1', k: '2 1 2 1; 1 1 1 1; 2 2 1 2', v: '1 0; 0 1; 1 1', causal: false, scaled: false },
];

/** The weights as a grid: one row per query, one column per key, darker for a larger weight. */
function WeightGrid({ r, index, width }: { r: AttentionResult; index: number; width: number }) {
  const { c } = useTheme();
  const n = r.rows.length;
  const left = 66;
  const top = 34;
  const cell = Math.min(72, (width - left - 4) / n);
  const h = Math.min(44, cell);
  return (
    <Svg width={width} height={top + n * h + 6}>
      <G>
        <SvgText x={left + (n * cell) / 2} y={12} fontSize={11} textAnchor="middle" fill={c.text}>
          looks at (key)
        </SvgText>
        {r.input.tokens.map((t, j) => (
          <SvgText key={`k${j}`} x={left + (j + 0.5) * cell} y={28} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
            {t}
          </SvgText>
        ))}
        {r.rows.map((row, i) => (
          <G key={`q${i}`}>
            <SvgText x={left - 8} y={top + (i + 0.5) * h + 4} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
              {row.token}
            </SvgText>
            {row.weights.map((w, j) => {
              const hidden = row.scores[j] === null;
              return (
                <G key={j}>
                  <Rect x={left + j * cell + 1} y={top + i * h + 1} width={cell - 2} height={h - 2} rx={4} fill={hidden ? c.textMuted : c.accent} fillOpacity={hidden ? 0.08 : 0.04 + 0.42 * w} stroke={c.border} strokeWidth={1} />
                  <SvgText x={left + (j + 0.5) * cell} y={top + (i + 0.5) * h + 4} fontSize={12} textAnchor="middle" fill={c.text}>
                    {hidden ? 'masked' : w.toFixed(3)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        ))}
        <Rect x={left - 1} y={top + index * h - 1} width={n * cell + 2} height={h + 2} rx={5} fill="none" stroke={c.secondary} strokeWidth={2.5} />
      </G>
    </Svg>
  );
}

export default function AttentionLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [tokens, setTokens] = useState(e0.tokens);
  const [q, setQ] = useState(e0.q);
  const [k, setK] = useState(e0.k);
  const [v, setV] = useState(e0.v);
  const [causal, setCausal] = useState(e0.causal);
  const [scaled, setScaled] = useState(e0.scaled);
  const [width, setWidth] = useState(320);
  const parsed = parseAttention(tokens, q, k, v, causal, scaled);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AttentionResult>(() => solveAttention(parseAttention(e0.tokens, e0.q, e0.k, e0.v, e0.causal, e0.scaled).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAttention(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const field = (label: string, value: string, set: (x: string) => void, id: string) => <Input label={label} value={value} onChangeText={set} autoCapitalize="none" autoCorrect={false} testID={id} />;

  return (
    <Screen title="Self-attention" subtitle="The step inside every transformer: softmax(QKᵀ/√d_k)·V, one token at a time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={tokens === x.tokens && q === x.q && k === x.k && v === x.v && causal === x.causal && scaled === x.scaled}
                  onPress={() => {
                    setTokens(x.tokens);
                    setQ(x.q);
                    setK(x.k);
                    setV(x.v);
                    setCausal(x.causal);
                    setScaled(x.scaled);
                  }}
                  testID={`att-example-${i}`}
                />
              ))}
            </Row>
            {field('Tokens (2 to 5 words)', tokens, setTokens, 'att-tokens')}
            {field('Q: one query row per token, rows split by ;', q, setQ, 'att-q')}
            {field('K: one key row per token', k, setK, 'att-k')}
            {field('V: one value row per token', v, setV, 'att-v')}
            <Row wrap gap={space.xs}>
              <Chip label="Causal mask" selected={causal} onPress={() => setCausal(!causal)} testID="att-causal" />
              <Chip label="Divide by √d_k" selected={scaled} onPress={() => setScaled(!scaled)} testID="att-scaled" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="att-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="att-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="att-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Attention weights</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A grid of attention weights. ${r.rows.map((x) => `${x.token} looks at ${r.input.tokens.map((t, j) => `${t} ${x.weights[j]!.toFixed(3)}`).join(', ')}`).join('. ')}.`}
            >
              <WeightGrid r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Stronger tint, larger weight" />
              <LegendItem color={c.secondary} mark="□" label={`Working on “${row.token}”`} />
            </Row>
            <StepControls s={s} note={row.note} />
            <MonoTable
              label={`Working for the token ${row.token}`}
              header={['Key', 'q·k', r.input.scaled ? '÷√d_k' : 'as is', 'Weight']}
              rows={r.input.tokens.map((t, j) => [t, row.scores[j] === null ? '−∞' : showAttention(row.scores[j]!), row.scaledScores[j] === null ? '−∞' : showAttention(row.scaledScores[j]!), showAttention(row.weights[j]!)])}
              testID="att-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'scores  = Q·Kᵀ\nweights = softmax(scores / √d_k), row by row\noutput  = weights · V'}
            </T>
            <T variant="small">{'A query asks “what am I looking for?”, a key says “what do I offer?”, and the value is what gets passed on. A big dot product means a good match.'}</T>
            <T variant="small">{'Dot products grow with d_k. Without the division the softmax saturates: one weight gets close to 1 and the gradients nearly vanish. Text generators also need the causal mask, so that no token sees the future.'}</T>
            <T variant="caption" tone="faint">
              {'One head with Q, K and V typed in directly. In a real transformer they come from learned matrices (Q = X·W_Q and so on), several heads run side by side, and positions are encoded separately.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="attention" />
      </Stack>
    </Screen>
  );
}
