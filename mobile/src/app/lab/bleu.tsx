import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { bleuShow, parseBleu, solveBleu, type BleuResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  cand: string;
  refs: string;
  n: number;
}
const EXAMPLES: { label: string; form: Form }[] = [
  { label: 'A close translation', form: { cand: 'the cat sat on a mat by the door', refs: 'the cat sat on the mat by the door | a cat was sitting on the mat near the door', n: 4 } },
  { label: 'Why counts are clipped', form: { cand: 'the the the the the the the', refs: 'the cat is on the mat | there is a cat on the mat', n: 1 } },
  { label: 'Correct but too short', form: { cand: 'the cat', refs: 'the cat is on the mat', n: 2 } },
  { label: 'Right words, wrong order', form: { cand: 'mat the on is cat the', refs: 'the cat is on the mat', n: 2 } },
];
const show = bleuShow;
const read = (f: Form) => parseBleu(f.cand, f.refs, f.n);

/** Words of the translation inside an n-gram that is counted at this level. */
function covered(r: BleuResult, at: number): boolean[] {
  const { cand } = r.input;
  const n = at + 1;
  const left = new Map(r.levels[at]!.grams.map((g) => [g.gram, g.clipped]));
  const on = cand.map(() => false);
  for (let i = 0; i + n <= cand.length; i++) {
    const g = cand.slice(i, i + n).join(' ');
    const k = left.get(g) ?? 0;
    if (k < 1) continue;
    left.set(g, k - 1);
    for (let j = i; j < i + n; j++) on[j] = true;
  }
  return on;
}

/** Boxes for the words, wrapped like text. */
function wrapWords(list: readonly string[], w: number) {
  let x = 2;
  let y = 2;
  return list.map((word) => {
    const bw = Math.min(w - 4, word.length * 7.4 + 14);
    if (x + bw > w - 2) {
      x = 2;
      y += 32;
    }
    const b = { word, x, y, bw };
    x += bw + 6;
    return b;
  });
}

function Picture({ r, width, at }: { r: BleuResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 560));
  const on = covered(r, at);
  const boxes = wrapWords(r.input.cand, w);
  const top = boxes[boxes.length - 1]!.y + 48;
  const bars = [...r.levels.map((l) => ({ name: `p${l.n}`, v: l.precision, col: c.accent })), { name: 'Mean', v: r.geoMean, col: c.secondary }, { name: 'Brevity', v: r.bp, col: c.secondary }, { name: `BLEU-${r.input.n}`, v: r.score, col: c.warning }];
  const [left, right] = [58, w - 52];
  return (
    <Svg width={w} height={top + bars.length * 24 + 4}>
      <G>
        {boxes.map((b, i) => (
          <G key={i}>
            <Rect x={b.x} y={b.y} width={b.bw} height={26} rx={6} fill={on[i] ? c.accent : c.danger} fillOpacity={on[i] ? 0.2 : 0.08} stroke={on[i] ? c.accent : c.danger} strokeDasharray={on[i] ? undefined : '4,3'} strokeWidth={1.4} />
            <SvgText x={b.x + b.bw / 2} y={b.y + 17} fontSize={12} textAnchor="middle" fill={c.text}>
              {b.word.length > 34 ? `${b.word.slice(0, 33)}…` : b.word}
            </SvgText>
          </G>
        ))}
        {bars.map((b, k) => (
          <G key={b.name}>
            <SvgText x={left - 8} y={top + k * 24 + 13} fontSize={11} fontWeight={k === at || k === bars.length - 1 ? '700' : '400'} textAnchor="end" fill={c.text}>
              {b.name}
            </SvgText>
            <Line x1={left} y1={top + k * 24 + 9} x2={right} y2={top + k * 24 + 9} stroke={c.border} />
            <Rect x={left} y={top + k * 24 + 1} width={Math.max(1, b.v * (right - left))} height={16} rx={3} fill={b.col} fillOpacity={0.35} stroke={b.col} />
            <SvgText x={right + 6} y={top + k * 24 + 13} fontSize={11} fill={c.text}>
              {show(b.v)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function BleuLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(EXAMPLES[0]!.form);
  const [width, setWidth] = useState(320);
  const parsed = read(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BleuResult>(() => solveBleu(read(EXAMPLES[0]!.form).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBleu(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const at = Math.min(s.index, r.levels.length - 1);
  const level = r.levels[at]!;

  return (
    <Screen title="BLEU score" subtitle="How close is a machine’s translation to a human one? Count the word sequences they share." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={JSON.stringify(form) === JSON.stringify(ex.form)} onPress={() => setForm(ex.form)} testID={`bl-example-${i}`} />
              ))}
            </Row>
            <Input label="Machine translation" value={form.cand} onChangeText={(t) => setForm({ ...form, cand: t })} autoCorrect={false} testID="bl-cand" />
            <Input label="Human references, | between them" value={form.refs} onChangeText={(t) => setForm({ ...form, refs: t })} autoCorrect={false} testID="bl-refs" />
            <Row wrap gap={space.xs}>
              {[1, 2, 3, 4].map((n) => (
                <Chip key={n} label={n === 1 ? 'Single words' : `Up to ${n} words`} selected={form.n === n} onPress={() => setForm({ ...form, n })} testID={`bl-n-${n}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Precisions: ${r.levels.map((l) => `p${l.n} ${show(l.precision)}`).join(', ')}. Brevity penalty ${show(r.bp)}. BLEU ${show(r.score)}. Words inside a counted ${level.n === 1 ? 'word' : `${level.n}-word sequence`}: ${r.input.cand.filter((_, i) => covered(r, at)[i]).join(', ') || 'none'}.`}
            >
              <Picture r={r} width={width} at={at} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label={level.n === 1 ? 'Word counted as a match' : `In a counted ${level.n}-word sequence`} />
              <LegendItem color={c.danger} mark="- -" label="Not counted" />
            </Row>
            <MonoTable label={`Sequences of ${level.n} in the translation`} header={['Sequence', 'Times', 'Most in a reference', 'Counted']} rows={level.grams.map((g) => [g.gram, String(g.count), String(g.maxRef), String(g.clipped)])} testID="bl-grams" />
            <StepControls s={s} note={r.steps[s.index]!} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'pₙ = counted n-word sequences / all of them\nBP = 1 if c ≥ r, else e^(1 − r/c)\nBLEU = BP × (p1 · p2 · … · pN)^(1/N)'}
            </T>
            <T variant="small">{"Clipping stops a translation from scoring by repeating a common word: a sequence counts no more often than it appears in any one reference."}</T>
            <T variant="small">{"Precision alone would favour very short output, so the brevity penalty lowers the score when the translation (c words) is shorter than the closest reference (r words)."}</T>
            <T variant="small">{"BLEU compares wording, not meaning. A good translation that uses other words can score low."}</T>
            <T variant="caption" tone="faint">
              {"One sentence, no smoothing, so one missing sequence length makes the score 0. Published BLEU scores add up the counts over a whole test set first, use sequences of up to 4 words, and depend on how the text is split into words. Capital letters and punctuation are ignored here."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bleu" />
      </Stack>
    </Screen>
  );
}
