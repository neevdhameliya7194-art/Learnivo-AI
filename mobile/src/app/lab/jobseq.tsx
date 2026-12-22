import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseJobSeq, solveJobSeq, type JobSeqResult, type JobSeqStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Seven jobs', jobs: 'A 35 3\nB 30 4\nC 25 4\nD 20 2\nE 15 3\nF 12 1\nG 5 2' },
  { label: 'Textbook four', jobs: 'J1 100 2\nJ2 10 1\nJ3 15 2\nJ4 27 1' },
  { label: 'Every job fits', jobs: 'P 40 1\nQ 10 3\nR 25 2\nS 60 5' },
];

/** The slots after a step, with the slots just tried and the deadline of the job marked. */
function Slots({ r, step, width }: { r: JobSeqResult; step: JobSeqStep; width: number }) {
  const { c } = useTheme();
  const left = 6;
  const w = Math.min(70, (width - 12) / r.size);
  const top = 30;
  const h = 46;
  const dead = left + step.job.deadline * w;
  return (
    <Svg width={width} height={110}>
      {step.slots.map((name, i) => {
        const slot = i + 1;
        const now = step.slot === slot;
        const hit = step.tried.includes(slot) && !now;
        const col = now ? c.accent : hit ? c.warning : name ? c.secondary : c.border;
        return (
          <G key={slot}>
            <Rect x={left + i * w + 1.5} y={top} width={w - 3} height={h} rx={6} fill={name ? col : c.cardAlt} fillOpacity={now ? 0.4 : name ? 0.18 : 1} stroke={col} strokeWidth={now || hit ? 2.4 : 1.2} strokeDasharray={hit ? '4 3' : undefined} />
            <SvgText x={left + (i + 0.5) * w} y={top + h / 2 + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {name ?? '–'}
            </SvgText>
            <SvgText x={left + (i + 0.5) * w} y={top + h + 17} fontSize={11} textAnchor="middle" fill={c.text}>
              {`slot ${slot}`}
            </SvgText>
          </G>
        );
      })}
      <Line x1={dead} y1={top - 10} x2={dead} y2={top + h + 6} stroke={c.danger} strokeWidth={2.4} />
      <SvgText x={Math.max(46, Math.min(width - 46, dead))} y={top - 15} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`${step.job.name} due here`}
      </SvgText>
    </Svg>
  );
}

export default function JobSeqLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [jobs, setJobs] = useState(e0.jobs);
  const [width, setWidth] = useState(320);
  const parsed = parseJobSeq(jobs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<JobSeqResult>(() => solveJobSeq(parseJobSeq(e0.jobs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveJobSeq(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Job sequencing with deadlines" subtitle="One machine, one hour for each job. Which jobs should you take to earn the most?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={jobs === x.jobs} onPress={() => setJobs(x.jobs)} testID={`jq-example-${i}`} />
              ))}
            </Row>
            <Input label="Jobs, one on each line: name, profit, deadline" value={jobs} onChangeText={setJobs} multiline numberOfLines={7} autoCorrect={false} autoCapitalize="characters" testID="jq-jobs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="jq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="jq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Slots after this step: ${step.slots.map((n, i) => `slot ${i + 1} ${n ?? 'empty'}`).join(', ')}.`}
            >
              <Slots r={r} step={step} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Placed now" />
              <LegendItem color={c.secondary} mark="■" label="Placed before" />
              <LegendItem color={c.warning} mark="┄" label="Tried, but taken" />
              <LegendItem color={c.danger} mark="┃" label="Deadline" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every job, most profitable first</T>
            <MonoTable label="Jobs in greedy order" header={['job', 'profit', 'deadline', 'slot', 'total']} rows={r.steps.map((x) => [x.job.name, String(x.job.profit), String(x.job.deadline), x.slot === null ? 'dropped' : String(x.slot), String(x.total)])} testID="jq-table" />
            <T variant="small" testID="jq-compare">
              {r.byDeadline < r.profit
                ? `Taking the jobs by earliest deadline instead, and skipping any that would be late, earns only ${r.byDeadline}.`
                : `Taking the jobs by earliest deadline also earns ${r.byDeadline} here, but that is not always so.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Sort by profit, largest first. Put each job in the latest free slot at or before its deadline, and drop it if there is none. Going late leaves the early slots for jobs that need them.</T>
            <T variant="small">Taking the best job first is safe: if some best plan leaves it out, it can replace a job in that plan without losing profit. A set of jobs fits exactly when, for every t, at most t of them are due by time t.</T>
            <T variant="small">Looking for a free slot one by one takes O(n·d) time for n jobs and latest deadline d, after sorting in O(n log n). A disjoint-set structure that jumps to the next free slot makes the search almost constant.</T>
            <T variant="caption" tone="faint">
              Every job takes one unit of time, all are ready at the start, and there is one machine. With jobs of different lengths this greedy method can fail. Jobs with equal profit are taken in the order you typed them, so another book may choose different jobs with the same total.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="jobseq" />
      </Stack>
    </Screen>
  );
}
