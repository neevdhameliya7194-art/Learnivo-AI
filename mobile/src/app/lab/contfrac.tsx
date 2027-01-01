import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { contFracGap, contFracNote, parseContFrac, showPlate, solveContFrac, type ContFracResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = ['45/16', '3.14159265', '√7', '√13', '0.7'];

/** A rectangle as wide as the number and 1 high, cut greedily into squares: the counts are the terms. */
function Squares({ r, step, width }: { r: ContFracResult; step: number; width: number }) {
  const { c } = useTheme();
  const scale = Math.min((width - 4) / r.value, 230);
  const [W, H] = [r.value * scale, scale];
  let [x, y, w, h] = [(width - W) / 2, 2, W, H];
  const cuts: { x: number; y: number; size: number; k: number; label: string | null }[] = [];
  r.steps.forEach((s, k) => {
    const across = k % 2 === 0;
    const size = across ? h : w;
    const n = Number(s.a);
    if (size >= 1.5)
      for (let i = 0; i < n; i++) cuts.push({ x: across ? x + i * size : x, y: across ? y : y + i * size, size, k, label: i === 0 && size > 24 ? `×${n}` : null });
    if (across) [x, w] = [x + n * size, Math.max(0, w - n * size)];
    else [y, h] = [y + n * size, Math.max(0, h - n * size)];
  });
  return (
    <Svg width={width} height={H + 4}>
      <Rect x={(width - W) / 2} y={2} width={W} height={H} fill={c.cardAlt} stroke={c.textMuted} strokeWidth={1.5} />
      {cuts
        .filter((q) => q.k <= step)
        .map((q, i) => {
          const colour = q.k === step ? c.accent : q.k % 2 ? c.warning : c.secondary;
          return (
            <G key={i}>
              <Rect x={q.x} y={q.y} width={q.size} height={q.size} fill={colour} fillOpacity={0.22} stroke={colour} strokeWidth={q.size > 8 ? 1.5 : 0.5} />
              {q.label ? (
                <SvgText x={q.x + q.size / 2} y={q.y + q.size / 2 + 5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {q.label}
                </SvgText>
              ) : null}
            </G>
          );
        })}
    </Svg>
  );
}

export default function ContFracLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!);
  const [width, setWidth] = useState(320);
  const [last, setLast] = useState<{ text: string; r: ContFracResult }>(() => ({ text: EXAMPLES[0]!, r: solveContFrac(parseContFrac(EXAMPLES[0]!).values!) }));
  const parsed = parseContFrac(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  if (parsed.values && text !== last.text) setLast({ text, r: solveContFrac(parsed.values) });
  const r = last.r;
  const s = useStepper(r.steps.length, last.text);
  const now = r.steps[s.index]!;

  return (
    <Screen title="Continued fractions" subtitle="Cut a rectangle into squares, count them, and get the best simple fractions for any number." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x} label={x} selected={x === text} onPress={() => setText(x)} testID={`cf-example-${i}`} />
              ))}
            </Row>
            <Input label="Fraction, decimal or root" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="none" testID="cf-text" />
            <T variant="caption" tone="faint">
              For example 355/113, 1.618 or sqrt 7. A decimal is taken exactly as you type it.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A rectangle ${showPlate(r.value)} wide and 1 high, cut into squares: ${r.steps.slice(0, s.index + 1).map((x) => String(x.a)).join(', then ')}.`}
            >
              <Squares r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark={String(now.a)} label="squares of this term" />
              <LegendItem color={c.secondary} mark="→" label="earlier, side by side" />
              <LegendItem color={c.warning} mark="↓" label="earlier, stacked" />
            </Row>
            <StepControls s={s} note={contFracNote(r, s.index)} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Convergents</T>
            {r.steps.map((x, i) => (
              <Row key={i} gap={space.sm}>
                <T variant={i === s.index ? 'smallStrong' : 'small'} style={{ flex: 1 }} testID="cf-conv">
                  {`${x.a} → ${x.p}/${x.q}`}
                </T>
                <T variant="small" tone="muted">
                  {x.error === 0 ? 'exact' : `too ${x.error > 0 ? 'large' : 'small'} by ${contFracGap(x.error)}`}
                </T>
              </Row>
            ))}
            <T variant="caption" tone="faint">
              Term → fraction when you stop there, and how far it is from the number.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cf-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'x = a₀ + 1/(a₁ + 1/(a₂ + …))\npₖ = aₖpₖ₋₁ + pₖ₋₂\nqₖ = aₖqₖ₋₁ + qₖ₋₂'}
            </T>
            <T variant="small">A fraction has finitely many terms. A square root never ends, but its terms repeat. Any other irrational number, such as π, never repeats.</T>
            <T variant="small">Stop just before a large term to get a very good fraction with small numbers: 355/113 for π comes before the term 292.</T>
            <T variant="caption" tone="faint">
              Fractions with up to 9 digits above and below, and roots of whole numbers up to 999, of which the first 10 terms are drawn. A decimal such as 3.14159265 is itself a fraction, so its last terms describe the rounding and not π. Squares too small to see are left out of the picture.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="contfrac" />
      </Stack>
    </Screen>
  );
}
