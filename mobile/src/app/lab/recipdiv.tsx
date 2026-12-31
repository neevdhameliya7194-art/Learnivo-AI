import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { RECIPDIV_EXAMPLES, RECIPDIV_SEEDS, fmtRecip, fmtRecipError, parseRecipDiv, solveRecipDiv, type RecipDivFields, type RecipDivResult, type RecipSeed } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 320;
const ROW = 30;
const LEFT = 62;

/** Correct bits after each round, against the number wanted. */
function Bits({ r, step }: { r: RecipDivResult; step: number }) {
  const { c } = useTheme();
  const want = r.input.bits;
  const width = W - LEFT - 40;
  const px = (b: number) => (Math.min(b, want) / want) * width;
  const height = r.rounds.length * ROW + 8;
  return (
    <Svg width={W} height={height}>
      <G>
        {r.rounds.map((q, k) => {
          const shown = k <= step;
          return (
            <G key={k}>
              <SvgText x={LEFT - 8} y={k * ROW + 24} fontSize={12} fontWeight={k === step ? '700' : '400'} textAnchor="end" fill={c.text}>
                {k ? `round ${k}` : 'guess'}
              </SvgText>
              <Rect x={LEFT} y={k * ROW + 8} width={width} height={ROW - 8} rx={4} fill="none" stroke={c.textMuted} strokeWidth={0.8} strokeDasharray="3 3" />
              {shown ? <Rect x={LEFT} y={k * ROW + 8} width={Math.max(2, px(q.bits))} height={ROW - 8} rx={4} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={k === step ? 2 : 1} /> : null}
              {shown ? (
                <SvgText x={LEFT + width + 6} y={k * ROW + 24} fontSize={12} fill={c.text}>
                  {Number.isFinite(q.bits) ? q.bits.toFixed(1) : 'exact'}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <Line x1={LEFT + width} y1={2} x2={LEFT + width} y2={height - 2} stroke={c.warning} strokeWidth={2.5} />
      </G>
    </Svg>
  );
}

const START = RECIPDIV_EXAMPLES[0]!.fields;

export default function RecipDivLab() {
  const { c } = useTheme();
  const [t, setT] = useState<RecipDivFields>(START);
  const parsed = parseRecipDiv(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RecipDivResult>(() => solveRecipDiv(parseRecipDiv(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRecipDiv(parsed.values));
  const r = last;
  const { divisor, dividend, bits, latency, seed } = r.input;
  const s = useStepper(r.rounds.length, JSON.stringify(r.input));
  const now = r.rounds[s.index]!;
  const d = fmtRecip(r.scaled);
  const right = Number.isFinite(now.bits) ? `${now.bits.toFixed(1)} correct bits` : 'exact';
  const note = s.index === 0 ? `First guess for 1 ÷ ${d}: ${fmtRecip(now.x)}. Error ε = 1 − d·x = ${fmtRecipError(now.error)}, ${right}.` : `x = ${fmtRecip(r.rounds[s.index - 1]!.x)} × (2 − ${d} × ${fmtRecip(r.rounds[s.index - 1]!.x)}) = ${fmtRecip(now.x)}. Error ${fmtRecipError(now.error)}, ${right}.`;
  const field = (key: 'dividend' | 'divisor' | 'bits' | 'latency', label: string) => (
    <View style={{ flexBasis: 130, flexGrow: 1 }}>
      <Input label={label} value={t[key]} onChangeText={(x) => setT({ ...t, [key]: x })} keyboardType="decimal-pad" testID={`rcd-${key}`} />
    </View>
  );

  return (
    <Screen title="Dividing by multiplying" subtitle="How a fast processor divides without a divider." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RECIPDIV_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`rcd-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('dividend', 'Dividend N')}
              {field('divisor', 'Divisor D')}
              {field('bits', 'Correct bits wanted')}
              {field('latency', 'Cycles per ×')}
            </Row>
            <T variant="smallStrong">First guess</T>
            <Row wrap gap={space.xs}>
              {(Object.keys(RECIPDIV_SEEDS) as RecipSeed[]).map((k) => (
                <Chip key={k} label={RECIPDIV_SEEDS[k].label} selected={t.seed === k} onPress={() => setT({ ...t, seed: k })} testID={`rcd-seed-${k}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rcd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rcd-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Correct bits double</T>
            <T variant="small" testID="rcd-scale">{`${divisor} = ${d} × 2^${String(r.shift).replace('-', '−')}: only a shift, so d = ${d} lies between 0.5 and 1.`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Correct bits: ${r.rounds.slice(0, s.index + 1).map((q, k) => `${k ? `round ${k}` : 'guess'} ${Number.isFinite(q.bits) ? q.bits.toFixed(1) : 'exact'}`).join(', ')}. Wanted: ${bits}.`} style={{ alignItems: 'center' }}>
              <Bits r={r} step={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="correct bits" />
              <LegendItem color={c.warning} mark="|" label={`${bits} wanted`} />
            </Row>
            <StepControls s={s} note={note} />
            <T variant="small" testID="rcd-last">{`Last multiplication: ${dividend} × ${fmtRecip(r.rounds.at(-1)!.x)}, shifted back, = ${fmtRecip(r.quotient)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Is it faster?</T>
            <T variant="small" testID="rcd-time">
              {`(2 × ${r.needed} + 1) multiplications × ${latency} ${latency === 1 ? 'cycle' : 'cycles'} = ${r.cycles} cycles. Shift-and-subtract finds one bit a cycle: ${r.slowCycles} cycles. ${r.cycles < r.slowCycles ? 'Multiplying wins.' : r.cycles === r.slowCycles ? 'It is a draw.' : 'Here the simple divider wins, but the multiplier is already there and can also be shared.'}`}
            </T>
            <T variant="small" testID="rcd-worst">
              {`With this first guess ${r.worstRounds} ${r.worstRounds === 1 ? 'round is' : 'rounds are'} enough for every divisor (error of the guess at most ${fmtRecipError(RECIPDIV_SEEDS[seed].worst)}). Hardware always does that many.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'x ← x · (2 − d · x)\nε ← ε²: correct bits double\nline: x₀ = 48/17 − 32/17 · d'}
            </T>
            <T variant="small">{'The rule is Newton’s method for 1/x − d = 0. A better first guess saves whole rounds, so real processors use a small table.'}</T>
            <T variant="caption" tone="faint">
              {'Positive numbers, and no rounding inside the rounds. Real units keep a few extra bits and correct the last one, because the result comes out slightly too small. Multiplications of one round depend on each other, so they are counted one after another.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="recipdiv" />
      </Stack>
    </Screen>
  );
}
