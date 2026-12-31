import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { RANKMET_EXAMPLES, fmtRankMet, parseRankMet, solveRankMet, type RankMetFields, type RankMetResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 320;
const H = 170;

/** What each place adds to DCG: this order beside the best order. */
function Bars({ r }: { r: RankMetResult }) {
  const { c } = useTheme();
  const n = r.rows.length;
  const slot = (W - 12) / n;
  const bar = Math.min(18, slot / 2 - 2);
  const top = Math.max(...r.rows.map((x) => x.idealPart), ...r.rows.map((x) => x.part));
  const h = (v: number) => (v / top) * 110;
  const base = 130;
  const cut = 6 + r.input.k * slot;
  return (
    <Svg width={W} height={H}>
      <G>
        {r.rows.map((x, i) => {
          const mid = 6 + (i + 0.5) * slot;
          return (
            <G key={x.place}>
              <Rect x={mid - bar - 1} y={base - h(x.part)} width={bar} height={h(x.part)} fill={c.accent} fillOpacity={0.75} />
              <Rect x={mid + 1} y={base - h(x.idealPart)} width={bar} height={h(x.idealPart)} fill={c.secondary} fillOpacity={0.2} stroke={c.secondary} strokeWidth={1.5} />
              <SvgText x={mid} y={146} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                {x.place}
              </SvgText>
              <SvgText x={mid} y={163} fontSize={11} textAnchor="middle" fill={c.text}>
                {`${x.grade}|${x.idealGrade}`}
              </SvgText>
            </G>
          );
        })}
        <Line x1={6} y1={base} x2={W - 6} y2={base} stroke={c.textMuted} strokeWidth={1.5} />
        {r.input.k < n ? <Line x1={cut} y1={8} x2={cut} y2={H - 4} stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" /> : null}
      </G>
    </Svg>
  );
}

const START = RANKMET_EXAMPLES[0]!.fields;

export default function RankMetLab() {
  const { c } = useTheme();
  const [t, setT] = useState<RankMetFields>(START);
  const parsed = parseRankMet(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RankMetResult>(() => solveRankMet(parseRankMet(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRankMet(parsed.values));
  const r = last;
  const { k, grades } = r.input;
  const f = fmtRankMet;

  return (
    <Screen title="Search results: is the order good?" subtitle="Ten good results are worth little if the best one is last." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RANKMET_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`rkm-example-${i}`} />
              ))}
            </Row>
            <Input label="Grade of each result, in the order shown (0 to 4)" value={t.grades} onChangeText={(x) => setT({ ...t, grades: x })} autoCorrect={false} testID="rkm-grades" />
            <Input label="Look at the top k" value={t.k} onChangeText={(x) => setT({ ...t, k: x })} keyboardType="number-pad" testID="rkm-k" />
            <Row wrap gap={space.xs}>
              <Chip label="Gain = 2^grade − 1" selected={t.gain === 'power'} onPress={() => setT({ ...t, gain: 'power' })} testID="rkm-power" />
              <Chip label="Gain = grade" selected={t.gain === 'linear'} onPress={() => setT({ ...t, gain: 'linear' })} testID="rkm-linear" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rkm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rkm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rkm-swap">
              {r.swap ? `Best single repair: exchange places ${r.swap.a} and ${r.swap.b}. That gives nDCG@${k} = ${f(r.swap.ndcg)}.` : 'No exchange of two results can improve this order.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What each place adds</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Gain after discount at places 1 to ${grades.length}. This order: ${r.rows.map((x) => f(x.part)).join(', ')}. Best order: ${r.rows.map((x) => f(x.idealPart)).join(', ')}.`} style={{ alignItems: 'center' }}>
              <Bars r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="this order" />
              <LegendItem color={c.secondary} mark="□" label="best order" />
              {k < grades.length ? <LegendItem color={c.warning} mark="¦" label={`cut after ${k}`} /> : null}
            </Row>
            <T variant="caption" tone="muted">{'Under each place: grade now | grade in the best order.'}</T>
            <T variant="small" testID="rkm-dcg">{`DCG@${k} = ${f(r.dcg)}, best possible ${f(r.ideal)}. nDCG = ${f(r.dcg)} ÷ ${f(r.ideal)} = ${f(r.ndcg)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Place by place</T>
            <MonoTable label="Table of places" header={['place', 'gain', 'log₂', 'adds', 'P@i']} rows={r.rows.map((x) => [String(x.place), String(x.gain), (1 / x.discount).toFixed(3), x.place > k ? '–' : x.part.toFixed(3), x.precision.toFixed(3)])} testID="rkm-table" />
            <T variant="small" testID="rkm-ap">
              {`Average precision = mean of P@i at the ${r.relevant === 1 ? 'one relevant result' : `${r.relevant} relevant results`} = ${f(r.averagePrecision)}. The first relevant result is at place ${Math.round(1 / r.reciprocal)}, so the reciprocal rank is ${f(r.reciprocal)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'DCG = Σ gain / log₂(place + 1)\nnDCG = DCG / best DCG\nP@k = relevant in top k / k'}
            </T>
            <T variant="small">{'Precision@k ignores the order inside the top k and how good each result is. nDCG sees both. MAP and MRR are the means of average precision and reciprocal rank over many searches.'}</T>
            <T variant="caption" tone="faint">
              {'All relevant results are taken to be in the list you type. Average precision and reciprocal rank use the whole list, not only the top k. Books use both kinds of gain: say which one when you report a score.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rankmet" />
      </Stack>
    </Screen>
  );
}
