import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseOcc, solveOcc, type OccResult, type OccRules } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Read of a fresh write', text: 'T1 1 4 6 R:A,B W:A\nT2 2 7 9 R:A W:B', rules: 'two' as OccRules },
  { label: 'All three commit', text: 'T1 1 3 5 R:A W:A\nT2 2 6 8 R:B W:B\nT3 6 9 10 R:A W:C', rules: 'two' as OccRules },
  { label: 'Overlapping writes (test 3)', text: 'T1 1 3 8 R:A W:A\nT2 2 5 7 R:B W:B', rules: 'three' as OccRules },
  { label: 'Rollback is ignored', text: 'T1 1 3 5 R:A W:A\nT2 2 6 7 R:A W:B\nT3 3 8 9 R:B W:C', rules: 'two' as OccRules },
];

/** One row per transaction in validation order: read phase, validation mark and write phase on a time axis. */
function Timeline({ r, width }: { r: OccResult; width: number }) {
  const { c } = useTheme();
  const left = 40;
  const right = 92;
  const rowH = 34;
  const top = 10;
  const ts = r.input.txns;
  const t0 = Math.min(...ts.map((t) => t.start));
  const t1 = Math.max(...ts.map((t) => t.finish), t0 + 1);
  const X = (t: number) => left + ((t - t0) / (t1 - t0)) * (width - left - right);
  const height = top + r.verdicts.length * rowH + 30;
  const ticks = Array.from(new Set([...ts.flatMap((t) => [t.start, t.validation, t.finish])])).sort((a, b) => a - b);
  return (
    <Svg width={width} height={height}>
      <G>
        <Line x1={left} y1={height - 22} x2={width - right} y2={height - 22} stroke={c.text} strokeWidth={1} />
        {ticks.map((t) => (
          <G key={t}>
            <Line x1={X(t)} y1={top} x2={X(t)} y2={height - 18} stroke={c.border} strokeWidth={1} strokeDasharray="2 4" />
            <SvgText x={X(t)} y={height - 6} fontSize={10} fill={c.text} textAnchor="middle">
              {String(t)}
            </SvgText>
          </G>
        ))}
        {r.verdicts.map((v, i) => {
          const y = top + i * rowH;
          const t = v.txn;
          const tone = v.commit ? c.accent : c.danger;
          return (
            <G key={t.name}>
              <SvgText x={left - 8} y={y + 19} fontSize={13} fontWeight="bold" fill={c.text} textAnchor="end">
                {t.name}
              </SvgText>
              <Rect x={X(t.start)} y={y + 6} width={Math.max(2, X(t.validation) - X(t.start))} height={18} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1} rx={3} />
              {t.finish > t.validation ? (
                <Rect
                  x={X(t.validation)}
                  y={y + 6}
                  width={Math.max(2, X(t.finish) - X(t.validation))}
                  height={18}
                  fill={v.commit ? c.accent : 'none'}
                  fillOpacity={0.3}
                  stroke={tone}
                  strokeWidth={1.5}
                  strokeDasharray={v.commit ? undefined : '4 3'}
                  rx={3}
                />
              ) : null}
              <Line x1={X(t.validation)} y1={y + 2} x2={X(t.validation)} y2={y + 28} stroke={tone} strokeWidth={3} />
              <SvgText x={X(t.finish) + 6} y={y + 19} fontSize={11} fontWeight="bold" fill={tone}>
                {v.commit ? 'commits' : 'rolled back'}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function OccLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [rules, setRules] = useState<OccRules>(e0.rules);
  const [width, setWidth] = useState(320);
  const parsed = parseOcc(text, rules);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OccResult>(() => solveOcc(parseOcc(e0.text, e0.rules).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveOcc(parsed.values));
  const r = last;

  return (
    <Screen title="Optimistic concurrency control" subtitle="Validation-based protocol: read phase, validation and write phase on a timeline, each transaction checked against the earlier ones by tests 1, 2 and 3, and who is rolled back." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && rules === e.rules}
                  onPress={() => {
                    setText(e.text);
                    setRules(e.rules);
                  }}
                  testID={`oc-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Tests 1 and 2 (Silberschatz)" selected={rules === 'two'} onPress={() => setRules('two')} testID="oc-two" />
              <Chip label="Tests 1, 2 and 3 (Kung–Robinson)" selected={rules === 'three'} onPress={() => setRules('three')} testID="oc-three" />
            </Row>
            <Input
              label="Transactions, one per line: name start validation finish R:reads W:writes"
              value={text}
              onChangeText={setText}
              multiline
              autoCapitalize="characters"
              autoCorrect={false}
              style={{ minHeight: 90, fontFamily: 'monospace' }}
              testID="oc-txns"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="oc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="oc-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Timeline, in validation order</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.verdicts.map((v) => `${v.txn.name}: reads from ${v.txn.start} to ${v.txn.validation}, validated at ${v.txn.validation}, writes until ${v.txn.finish}, ${v.commit ? 'commits' : 'rolled back'}.`).join(' ')}
            >
              <Timeline r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▬" label="Read phase (private copies)" />
              <LegendItem color={c.accent} mark="▬" label="Write phase after a successful validation" />
              <LegendItem color={c.danger} mark="┆" label="Validation that failed" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Validation, one transaction at a time</T>
            {r.verdicts.map((v, i) => (
              <Stack key={v.txn.name} gap={2}>
                <T variant="smallStrong" testID={`oc-verdict-${i}`}>
                  {v.text}
                </T>
                {v.checks.map((ch, j) => (
                  <T key={ch.other} variant="small" tone={ch.test ? undefined : 'danger'} testID={`oc-check-${i}-${j}`}>
                    {`• ${ch.text}`}
                  </T>
                ))}
              </Stack>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each transaction reads into private copies, is validated, and only then writes to the database. Its timestamp is its validation time, so the equivalent serial order is the validation order.'}</T>
            <T variant="small">{'Ti passes against an earlier Tj if: (1) Tj finished before Ti started; or (2) Tj finished before Ti validated and wrote nothing Ti read; or (3, Kung–Robinson) Tj is still writing but writes nothing Ti reads or writes.'}</T>
            <T variant="small">{'No locks and no waiting, so it suits workloads with few conflicts; with many conflicts, work is wasted on rollbacks. A rolled-back transaction never wrote anything, so later transactions ignore it.'}</T>
            <T variant="caption" tone="faint">
              {'Times are given, not simulated; a transaction rolled back here would restart later with new times. A finish time equal to another’s start time counts as finishing before it.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="occ" />
      </Stack>
    </Screen>
  );
}
