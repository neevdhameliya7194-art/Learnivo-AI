import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { STABLE_EXAMPLES, parseStable, showMatching, solveStable, type StableResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Proposers on the left, receivers on the right: engagements solid, this step's proposal dashed. */
function Pairs({ r, index, width }: { r: StableResult; index: number; width: number }) {
  const { c } = useTheme();
  const { proposers: P, receivers: R } = r.input;
  const w = Math.min(Math.max(width, 260), 420);
  const gap = 46;
  const top = 42;
  const h = top + gap * (P.length - 1) + 26;
  const xl = 40;
  const xr = w - 40;
  const step = r.steps[index]!;
  const y = (i: number) => top + gap * i;
  const ok = step.outcome !== 'rejects';
  return (
    <Svg width={w} height={h}>
      <SvgText x={xl} y={12} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Proposers
      </SvgText>
      <SvgText x={xr} y={12} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Receivers
      </SvgText>
      {Object.entries(step.engaged).map(([rec, p]) => (
        <Line key={`e${rec}`} x1={xl + 16} y1={y(P.indexOf(p))} x2={xr - 16} y2={y(R.indexOf(rec))} stroke={c.accent} strokeWidth={3} />
      ))}
      {ok ? null : <Line x1={xl + 16} y1={y(P.indexOf(step.proposer))} x2={xr - 16} y2={y(R.indexOf(step.receiver))} stroke={c.danger} strokeWidth={2} strokeDasharray="6 4" />}
      {step.dumped ? <Line x1={xl + 16} y1={y(P.indexOf(step.dumped))} x2={xr - 16} y2={y(R.indexOf(step.receiver))} stroke={c.warning} strokeWidth={2} strokeDasharray="2 4" /> : null}
      {P.map((p, i) => (
        <G key={p}>
          <Circle cx={xl} cy={y(i)} r={16} fill={c.accent} fillOpacity={p === step.proposer ? 0.35 : 0.12} stroke={p === step.proposer ? c.accent : c.border} strokeWidth={p === step.proposer ? 2 : 1} />
          <SvgText x={xl} y={y(i) + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {p}
          </SvgText>
        </G>
      ))}
      {R.map((x, i) => (
        <G key={x}>
          <Circle cx={xr} cy={y(i)} r={16} fill={c.secondary} fillOpacity={x === step.receiver ? 0.35 : 0.12} stroke={x === step.receiver ? c.secondary : c.border} strokeWidth={x === step.receiver ? 2 : 1} />
          <SvgText x={xr} y={y(i) + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {x}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

const solve = (a: string, b: string) => {
  const p = parseStable(a, b);
  return p.values ? { r: solveStable(p.values) } : { error: p.error };
};

export default function StableLab() {
  const { c } = useTheme();
  const [props, setProps] = useState<string>(STABLE_EXAMPLES[0].proposers);
  const [recs, setRecs] = useState<string>(STABLE_EXAMPLES[0].receivers);
  const [width, setWidth] = useState(320);
  const now = solve(props, recs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StableResult>(() => solve(STABLE_EXAMPLES[0].proposers, STABLE_EXAMPLES[0].receivers).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const P = r.input.proposers;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Stable matching" subtitle="Gale–Shapley deferred acceptance: proposers ask in order of preference, receivers hold on to the best offer so far, and nobody is left wanting to swap." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {STABLE_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={props === e.proposers && recs === e.receivers}
                  onPress={() => {
                    setProps(e.proposers);
                    setRecs(e.receivers);
                  }}
                  testID={`sb-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Proposers, one per line: name: best … worst" value={props} onChangeText={setProps} multiline autoCapitalize="characters" autoCorrect={false} style={{ minHeight: 100, fontFamily: 'monospace' }} testID="sb-proposers" />
            <Input label="Receivers, one per line: name: best … worst" value={recs} onChangeText={setRecs} multiline autoCapitalize="characters" autoCorrect={false} style={{ minHeight: 100, fontFamily: 'monospace' }} testID="sb-receivers" />
            {now.error ? (
              <T variant="small" tone="danger" testID="sb-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              2 to 6 on each side; everyone ranks everyone on the other side.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Proposal by proposal</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`After proposal ${s.index + 1}: ${Object.entries(step.engaged)
                .map(([x, p]) => `${p} with ${x}`)
                .join(', ')}.`}
            >
              <Pairs r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="engaged" />
              <LegendItem color={c.danger} mark="┅" label="rejected proposal" />
              <LegendItem color={c.warning} mark="┈" label="just let go" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every proposal</T>
            <MonoTable label="Proposals" header={['#', 'Who', 'To', 'Result']} rows={r.steps.map((x, i) => [String(i + 1), x.proposer, x.receiver, x.outcome === 'swaps' ? `accepts, drops ${x.dumped}` : x.outcome])} testID="sb-table" />
            <T variant="smallStrong">How happy is everyone? (1 = first choice)</T>
            <T variant="small" testID="sb-ranks">
              {[...P, ...r.input.receivers].map((n) => `${n}: ${r.rank[n]}`).join('   ')}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`All ${r.allStable.length} stable matching${r.allStable.length === 1 ? '' : 's'}`}</T>
            {r.allStable.map((m, i) => (
              <T key={i} variant="small" style={{ fontFamily: 'monospace' }} testID={`sb-stable-${i}`}>
                {`${showMatching(P, m)}${i === 0 ? '   (proposers propose)' : ''}${showMatching(P, m) === showMatching(P, r.reversed) ? '   (receivers propose)' : ''}`}
              </T>
            ))}
            <T variant="caption" tone="faint">
              Found by checking all {String([1, 1, 2, 6, 24, 120, 720][P.length])} ways to pair them for a blocking pair.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A matching is stable when no proposer and receiver both prefer each other to the partners they have (no blocking pair).'}</T>
            <T variant="small">{'Gale–Shapley always ends with a stable matching after at most n² − n + 1 proposals. Every proposer gets the best partner it has in any stable matching, and every receiver gets its worst.'}</T>
            <T variant="small">{'The order in which free proposers go does not change the result, only the number of steps shown.'}</T>
            <T variant="caption" tone="faint">
              {'Here everyone ranks everyone, with no ties and equal numbers on each side. Hospital–resident matching with capacities, ties and incomplete lists needs extensions not shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stable" />
      </Stack>
    </Screen>
  );
}
