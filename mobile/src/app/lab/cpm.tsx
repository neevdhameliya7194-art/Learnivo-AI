import { useState } from 'react';
import { deadlineChance, parseActivities, showTime, solveCpm, type CpmResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Six activities', text: 'A 3\nB 4\nC 2 A\nD 5 A\nE 1 B C\nF 2 D E', deadline: '' },
  { label: 'Two critical paths', text: 'A 2\nB 3 A\nC 3 A\nD 4 B C', deadline: '' },
  { label: 'PERT with a deadline', text: 'A 1-2-3\nB 2-5-8 A\nC 1-1-7 A\nD 3-6-9 B C', deadline: '15' },
  { label: 'Software project', text: 'Spec 5\nDesign 8 Spec\nBackend 15 Design\nApp 12 Design\nTestPlan 4 Spec\nTesting 6 Backend App TestPlan\nRelease 2 Testing', deadline: '' },
] as const;

interface Shown {
  key: string;
  r: CpmResult;
}
const solve = (text: string): { shown?: Shown; error?: string } => {
  const p = parseActivities(text);
  if (!p.activities) return { error: p.error };
  const out = solveCpm(p.activities);
  if (!out.result) return { error: out.error };
  return { shown: { key: p.activities.map((a) => `${a.id}:${a.estimates ? a.estimates.join('-') : a.duration}:${a.preds.join(',')}`).join('|'), r: out.result } };
};

export default function CpmLab() {
  const [text, setText] = useState<string>(EXAMPLES[0].text);
  const [deadline, setDeadline] = useState<string>(EXAMPLES[0].deadline);
  const now = solve(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].text).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const d = deadline.trim();
  const dOk = /^\d+(\.\d+)?$/.test(d);
  const chance = r.pert && d !== '' && dOk ? deadlineChance(r, Number(d)) : null;
  const deadlineError = d !== '' && !dOk ? 'Type the deadline as a number, like 15, or leave it empty.' : d !== '' && !r.pert ? 'A deadline chance needs three estimates for each activity, like 2-4-6.' : chance && 'error' in chance ? chance.error : null;

  return (
    <Screen title="Critical path" subtitle="CPM and PERT: earliest and latest times, float, the critical path and the chance of meeting a deadline." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && deadline === e.deadline}
                  onPress={() => {
                    setText(e.text);
                    setDeadline(e.deadline);
                  }}
                  testID={`cpm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Activities: name, duration, then the activities it follows" value={text} onChangeText={setText} multiline numberOfLines={7} autoCorrect={false} autoCapitalize="none" testID="cpm-text" />
            <Input label="Deadline (optional, PERT only)" value={deadline} onChangeText={setDeadline} keyboardType="decimal-pad" testID="cpm-deadline" />
            {now.error ? (
              <T variant="small" tone="danger" testID="cpm-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            {deadlineError ? (
              <T variant="small" tone="danger" testID="cpm-deadline-error" accessibilityLiveRegion="polite">
                {deadlineError}
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'One activity per line, up to 20, in any order: C 4 A B means C takes 4 and can start only after A and B. For PERT, write three estimates as optimistic-likely-pessimistic, like 2-4-6, for every activity.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cpm-answer" accessibilityLiveRegion="polite">
              {r.pert ? 'Expected project time' : 'Project duration'}: {showTime(r.duration)}
            </T>
            <T variant="small" testID="cpm-path">
              {r.pathLine}
            </T>
            {r.varianceLine ? (
              <T variant="small" testID="cpm-variance">
                {r.varianceLine}
              </T>
            ) : null}
            {chance && !('error' in chance) ? (
              <T variant="small" testID="cpm-chance">
                {chance.line}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Schedule</T>
            <MonoTable
              header={['Activity', 'Time', 'ES', 'EF', 'LS', 'LF', 'Float', 'Free', 'Critical']}
              rows={r.activities.map((a) => [a.id, showTime(a.duration), showTime(a.es), showTime(a.ef), showTime(a.ls), showTime(a.lf), showTime(a.totalFloat), showTime(a.freeFloat), a.critical ? 'yes' : 'no'])}
              label="Each activity with its time, earliest start and finish, latest start and finish, total float, free float and whether it is critical"
              testID="cpm-table"
            />
            <T variant="caption" tone="muted">
              {'ES and EF: earliest start and finish. LS and LF: latest start and finish that do not delay the project. Float = LS − ES.'}
            </T>
          </Stack>
        </Card>

        {r.pert ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Expected times</T>
              {r.activities.map((a, i) => (
                <T key={a.id} variant="small" testID={`cpm-te-${i}`}>
                  {a.teLine}
                </T>
              ))}
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">How the passes work</T>
            <T variant="small">{'Forward pass: ES is the largest EF among the activities it follows (0 if none), and EF = ES + time. The project time is the largest EF.'}</T>
            <T variant="small">{'Backward pass: LF is the smallest LS among the activities that follow it (the project time if none), and LS = LF − time.'}</T>
            <T variant="small">{'Activities with zero float are critical: any delay to one of them delays the whole project. Free float is the delay that does not push back any later activity.'}</T>
            <T variant="caption" tone="faint">
              {'The PERT chance treats the project time as normally distributed with the mean and variance of the critical path, and ignores the other paths. When another path is nearly as long, the real chance is lower. Crashing, resource levelling and network drawing are not here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cpm" />
      </Stack>
    </Screen>
  );
}
