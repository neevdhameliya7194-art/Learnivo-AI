import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseAhp, showAhp, showJudgement, solveAhp, type AhpResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Pick a database', criteria: 'Cost Speed Support', judgements: '3 5\n2', options: 'Alpha 7 8 6\nBeta 9 5 7\nGamma 5 9 9' },
  { label: 'Four criteria', criteria: 'Security Cost Speed Ease', judgements: '3 4 5\n2 3\n2', options: 'Buy 8 4 7 9\nBuild 6 7 8 5\nReuse 7 9 5 6' },
  { label: 'Contradiction', criteria: 'Cost Speed Support', judgements: '3 1/3\n3', options: 'Alpha 7 8 6\nBeta 9 5 7' },
];

/** One bar for each option, best first, split into what every criterion gives. */
function Scores({ r, width }: { r: AhpResult; width: number }) {
  const { c } = useTheme();
  const colours = [c.accent, c.secondary, c.warning, c.danger, c.textMuted, c.success];
  const right = width - 46;
  return (
    <Svg width={width} height={r.ranking.length * 46 + 4}>
      {r.ranking.map((k, i) => {
        const o = r.input.options[k]!;
        const parts = o.scores.map((s, j) => ((s * r.weights[j]!) / 10) * right);
        const y = i * 46;
        return (
          <G key={o.name}>
            <SvgText x={2} y={y + 14} fontSize={12} fontWeight={i === 0 ? '700' : '400'} fill={c.text}>
              {o.name}
            </SvgText>
            <Rect x={2} y={y + 19} width={right} height={18} rx={3} fill={c.bgElevated} stroke={c.border} strokeWidth={1} />
            {parts.map((w, j) => (
              <Rect key={j} x={2 + parts.slice(0, j).reduce((a, b) => a + b, 0)} y={y + 19} width={w} height={18} fill={colours[j]!} fillOpacity={0.75} stroke={c.bgElevated} strokeWidth={1} />
            ))}
            <SvgText x={right + 8} y={y + 33} fontSize={13} fontWeight="700" fill={c.text}>
              {String(Number(r.totals[k]!.toFixed(2)))}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function AhpLab() {
  const { c } = useTheme();
  const [f, setF] = useState({ criteria: EXAMPLES[0]!.criteria, judgements: EXAMPLES[0]!.judgements, options: EXAMPLES[0]!.options });
  const [width, setWidth] = useState(320);
  const parsed = parseAhp(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AhpResult>(() => solveAhp(parseAhp(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAhp(parsed.values));
  const r = last;
  const { criteria, matrix } = r.input;
  const colours = [c.accent, c.secondary, c.warning, c.danger, c.textMuted, c.success];

  return (
    <Screen title="Choosing a technology: AHP" subtitle="Compare the criteria two at a time, and let the arithmetic turn that into weights." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.criteria === x.criteria && f.judgements === x.judgements && f.options === x.options} onPress={() => setF(x)} testID={`ah-example-${i}`} />
              ))}
            </Row>
            <Input label="Criteria" value={f.criteria} onChangeText={(v) => setF({ ...f, criteria: v })} autoCorrect={false} testID="ah-criteria" />
            <Input label="Judgements: each criterion against the ones after it" value={f.judgements} onChangeText={(v) => setF({ ...f, judgements: v })} multiline numberOfLines={3} autoCorrect={false} testID="ah-judgements" />
            <T variant="caption" tone="faint">
              1 means equally important, 3 a little more, 5 clearly more, 7 much more, 9 extremely more. Write 1/3 when the later criterion matters more.
            </T>
            <Input label="Options: a name and a score out of 10 for every criterion" value={f.options} onChangeText={(v) => setF({ ...f, options: v })} multiline numberOfLines={4} autoCorrect={false} testID="ah-options" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ah-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ah-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong">Score out of 10, by criterion</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Weighted scores, best first. ${r.ranking.map((k) => `${r.input.options[k]!.name} ${showAhp(r.totals[k]!)}`).join('; ')}.`}
            >
              <Scores r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              {criteria.map((x, i) => (
                <LegendItem key={x} color={colours[i]!} mark={String(i + 1)} label={`${x}, weight ${showAhp(r.weights[i]!)}`} />
              ))}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable label="Judgement matrix with the weights" header={['', ...criteria, 'weight']} divider={criteria.length + 1} rows={matrix.map((row, i) => [criteria[i]!, ...row.map(showJudgement), showAhp(r.weights[i]!)])} testID="ah-table" />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ah-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'A·w = λmax·w\nCI = (λmax − n)/(n − 1)     CR = CI/RI'}
            </T>
            <T variant="small">Only the judgements above the diagonal are asked for. Below it stand their reciprocals. The weights are the main eigenvector of that table, scaled to add up to 1.</T>
            <T variant="small">If A is 3 times B and B is 2 times C, then A should be 6 times C. People rarely manage that exactly. CR measures how far off they are, and up to 0.1 is usually accepted.</T>
            <T variant="caption" tone="faint">
              Many books average the normalised columns instead, which gives nearly the same weights. In full AHP the options are also compared in pairs; here you score them directly. The result is only as good as the judgements behind it.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ahp" />
      </Stack>
    </Screen>
  );
}
