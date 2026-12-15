import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { ROC_EXAMPLES, parseRoc, sig4, solveRoc, type RocResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The ROC curve with the area under it, the chance diagonal, Youden's point and the chosen threshold. */
function RocPlot({ r, width }: { r: RocResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(Math.max(width, 240), 340);
  const left = 40;
  const top = 12;
  const side = size - left - 14;
  const X = (f: number) => left + f * side;
  const Y = (t: number) => top + (1 - t) * side;
  const pts = r.points.map((p) => `${X(p.fpr)},${Y(p.tpr)}`).join(' ');
  const area = `${X(0)},${Y(0)} ${pts} ${X(1)},${Y(0)}`;
  return (
    <Svg width={size} height={side + top + 40}>
      <Polygon points={area} fill={c.accent} fillOpacity={0.15} />
      <Rect x={X(0)} y={Y(1)} width={side} height={side} fill="none" stroke={c.textMuted} strokeWidth={1} />
      <Line x1={X(0)} y1={Y(0)} x2={X(1)} y2={Y(1)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4 4" />
      <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={2.5} />
      {r.points.map((p, i) => (
        <Circle key={i} cx={X(p.fpr)} cy={Y(p.tpr)} r={3} fill={c.accent} />
      ))}
      <Circle cx={X(r.best.fpr)} cy={Y(r.best.tpr)} r={8} fill="none" stroke={c.secondary} strokeWidth={2} />
      <Circle cx={X(r.at.fpr)} cy={Y(r.at.tpr)} r={5} fill={c.warning} stroke={c.text} strokeWidth={1} />
      {[0, 0.5, 1].map((v) => (
        <G key={v}>
          <SvgText x={X(v)} y={Y(0) + 15} fontSize={11} textAnchor="middle" fill={c.text}>
            {String(v)}
          </SvgText>
          <SvgText x={left - 6} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {String(v)}
          </SvgText>
        </G>
      ))}
      <SvgText x={X(0.5)} y={Y(0) + 32} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
        False positive rate (FPR)
      </SvgText>
      <SvgText x={X(0.62)} y={Y(0.3)} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`AUC = ${sig4(r.auc)}`}
      </SvgText>
      <SvgText x={16} y={Y(0.75)} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
        TPR
      </SvgText>
    </Svg>
  );
}

/** Every score on a number line: positives above, negatives below, and the threshold. */
function ScoreStrip({ r, width }: { r: RocResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const ex = r.input.examples;
  const lo = Math.min(...ex.map((e) => e.score), r.input.threshold);
  const hi = Math.max(...ex.map((e) => e.score), r.input.threshold);
  const span = hi - lo || 1;
  const X = (v: number) => 20 + ((v - lo) / span) * (w - 40);
  const mid = 70;
  const seen = new Map<string, number>();
  const marks = ex.map((e) => {
    const key = `${e.score}|${e.label}`;
    const k = seen.get(key) ?? 0;
    seen.set(key, k + 1);
    return { ...e, y: e.label ? mid - 16 - k * 12 : mid + 16 + k * 12 };
  });
  const tx = X(r.input.threshold);
  return (
    <Svg width={w} height={150}>
      <Rect x={tx} y={6} width={Math.max(w - 20 - tx, 0)} height={124} fill={c.warning} fillOpacity={0.1} />
      <Line x1={20} y1={mid} x2={w - 20} y2={mid} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={tx} y1={6} x2={tx} y2={130} stroke={c.warning} strokeWidth={2} />
      <SvgText x={Math.min(tx + 4, w - 70)} y={144} fontSize={11} fill={c.text}>
        {`threshold ${sig4(r.input.threshold)}`}
      </SvgText>
      {marks.map((m, i) =>
        m.label ? (
          <Circle key={i} cx={X(m.score)} cy={m.y} r={5} fill={c.accent} />
        ) : (
          <Rect key={i} x={X(m.score) - 5} y={m.y - 5} width={10} height={10} fill="none" stroke={c.secondary} strokeWidth={2} />
        ),
      )}
      <SvgText x={20} y={14} fontSize={11} fill={c.text}>
        {sig4(lo)}
      </SvgText>
      <SvgText x={w - 20} y={14} fontSize={11} textAnchor="end" fill={c.text}>
        {sig4(hi)}
      </SvgText>
    </Svg>
  );
}

type Form = { data: string; threshold: string };
const first: Form = { data: ROC_EXAMPLES[0].data, threshold: ROC_EXAMPLES[0].threshold };
const solve = (f: Form) => {
  const p = parseRoc(f.data, f.threshold);
  return p.values ? { r: solveRoc(p.values) } : { error: p.error };
};

export default function RocLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RocResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const a = r.at;

  return (
    <Screen title="ROC curve and AUC" subtitle="Move the threshold of a scoring classifier and see how true and false positives trade off." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ROC_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={form.data === e.data && form.threshold === e.threshold} onPress={() => setForm({ data: e.data, threshold: e.threshold })} testID={`ro-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Examples: a score and the true label (1 positive, 0 negative), separated by commas"
              value={form.data}
              onChangeText={(v) => setForm((f) => ({ ...f, data: v }))}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ minHeight: 80 }}
              testID="ro-data"
            />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Input label="Threshold (positive when score ≥ it)" value={form.threshold} onChangeText={(v) => setForm((f) => ({ ...f, threshold: v }))} keyboardType="numbers-and-punctuation" testID="ro-threshold" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label={`Use Youden’s best (${sig4(r.best.threshold)})`} onPress={() => setForm((f) => ({ ...f, threshold: String(r.best.threshold) }))} testID="ro-best" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="ro-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ro-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">ROC curve</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`ROC curve through ${r.points.length} points with area ${sig4(r.auc)}. Your threshold sits at false positive rate ${sig4(a.fpr)} and true positive rate ${sig4(a.tpr)}.`}
            >
              <RocPlot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="ROC curve" />
              <LegendItem color={c.textMuted} mark="┄" label="chance (AUC 0.5)" />
              <LegendItem color={c.secondary} mark="○" label="Youden’s best" />
              <LegendItem color={c.warning} mark="●" label="your threshold" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Scores and the threshold</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${r.P} positives and ${r.N} negatives on a line of scores; ${a.tp + a.fp} are at or above the threshold ${sig4(r.input.threshold)}.`}>
              <ScoreStrip r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="positive (above the line)" />
              <LegendItem color={c.secondary} mark="□" label="negative (below the line)" />
              <LegendItem color={c.warning} mark="▮" label="predicted positive" />
            </Row>
            <T variant="small" testID="ro-matrix">
              {`TP ${a.tp} · FP ${a.fp} · FN ${a.fn} · TN ${a.tn}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`ro-step-${i}`}>
                {`${i + 1}. ${x}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'One classifier gives a whole ROC curve, one point per threshold. Lowering the threshold catches more positives (TPR up) but also lets in more negatives (FPR up).'}</T>
            <T variant="small">{'AUC is the chance that a random positive scores higher than a random negative: 1 is perfect ranking, 0.5 is guessing, below 0.5 the scores are upside down. It does not depend on the threshold.'}</T>
            <T variant="caption" tone="faint">
              {'AUC ignores how many positives there are; with very rare positives also look at precision. The labels “good” and “fair” are a common rule of thumb, not a standard.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="roc" />
      </Stack>
    </Screen>
  );
}
