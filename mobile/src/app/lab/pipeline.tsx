import { useState } from 'react';
import { View } from 'react-native';
import { amdahl, parseDelays, pipelineSpeedup, stallSpeedup, type PipelineResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Tab = 'speedup' | 'stalls' | 'amdahl';
type Out = PipelineResult | { error: string };
const num = (text: string) => {
  const t = text.trim();
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};
const ok = (r: Out) => r as PipelineResult;

/** The answer card. A mistake keeps the last answer that worked on screen. */
function Answer({ out, first }: { out: Out; first: PipelineResult }) {
  const [last, setLast] = useState<PipelineResult>(first);
  if (!('error' in out) && (out.answer !== last.answer || out.steps.join() !== last.steps.join())) setLast(out);
  const r = 'error' in out ? last : out;
  return (
    <Card accent>
      <Stack gap={space.sm}>
        {'error' in out ? (
          <T variant="small" tone="danger" testID="pipe-error" accessibilityLiveRegion="polite">
            {out.error} Showing the last answer that worked.
          </T>
        ) : null}
        <T variant="h3" testID="pipe-answer" accessibilityLiveRegion="polite">
          {r.answer}
        </T>
        {r.steps.map((s, i) => (
          <T key={i} variant="small" testID="pipe-step">
            {i + 1}. {s}
          </T>
        ))}
        {r.notes.map((n) => (
          <T key={n} variant="small" tone="muted" testID="pipe-note">
            {n}
          </T>
        ))}
      </Stack>
    </Card>
  );
}

function Half({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, minWidth: 130 }}>{children}</View>;
}

function SpeedupTab() {
  const [delays, setDelays] = useState('10, 8, 10, 10, 7');
  const [latch, setLatch] = useState('1');
  const [n, setN] = useState('100');
  const examples = [
    { label: '5 stages, 1 ns latch', v: ['10, 8, 10, 10, 7', '1', '100'] },
    { label: '4 equal stages', v: ['2, 2, 2, 2', '0', '1000'] },
    { label: 'One slow stage', v: ['1, 1, 6, 1', '0.2', '50'] },
  ];
  const parsed = parseDelays(delays);
  const out: Out = parsed.error ? { error: parsed.error } : pipelineSpeedup(parsed.delays!, num(latch), num(n));
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {examples.map((x, i) => (
              <Chip
                key={x.label}
                label={x.label}
                selected={[delays, latch, n].join('|') === x.v.join('|')}
                onPress={() => {
                  setDelays(x.v[0]!);
                  setLatch(x.v[1]!);
                  setN(x.v[2]!);
                }}
                testID={`pipe-example-${i}`}
              />
            ))}
          </Row>
          <Input label="Delay of each stage, in ns" value={delays} onChangeText={setDelays} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="pipe-delays" />
          <Row wrap gap={space.sm}>
            <Half>
              <Input label="Latch (register) delay, ns" value={latch} onChangeText={setLatch} keyboardType="numbers-and-punctuation" testID="pipe-latch" />
            </Half>
            <Half>
              <Input label="Number of instructions" value={n} onChangeText={setN} keyboardType="number-pad" testID="pipe-n" />
            </Half>
          </Row>
        </Stack>
      </Card>
      <Answer out={out} first={ok(pipelineSpeedup([10, 8, 10, 10, 7], 1, 100))} />
    </>
  );
}

function StallsTab() {
  const [k, setK] = useState('5');
  const [f, setF] = useState('20');
  const [pen, setPen] = useState('3');
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.sm}>
            <Half>
              <Input label="Pipeline stages" value={k} onChangeText={setK} keyboardType="number-pad" testID="stall-stages" />
            </Half>
            <Half>
              <Input label="Instructions that stall (%)" value={f} onChangeText={setF} keyboardType="numbers-and-punctuation" testID="stall-fraction" />
            </Half>
            <Half>
              <Input label="Penalty (cycles each)" value={pen} onChangeText={setPen} keyboardType="numbers-and-punctuation" testID="stall-penalty" />
            </Half>
          </Row>
          <T variant="small" tone="muted">
            For branch penalties or load-use stalls. For several causes, add up fraction × penalty for each and enter the total as one percentage with a penalty of 1.
          </T>
        </Stack>
      </Card>
      <Answer out={stallSpeedup(num(k), num(f), num(pen))} first={ok(stallSpeedup(5, 20, 3))} />
    </>
  );
}

function AmdahlTab() {
  const [f, setF] = useState('40');
  const [s, setS] = useState('10');
  return (
    <>
      <Card>
        <Row wrap gap={space.sm}>
          <Half>
            <Input label="Part of the time improved (%)" value={f} onChangeText={setF} keyboardType="numbers-and-punctuation" testID="amdahl-fraction" />
          </Half>
          <Half>
            <Input label="That part becomes … times faster" value={s} onChangeText={setS} keyboardType="numbers-and-punctuation" testID="amdahl-factor" />
          </Half>
        </Row>
      </Card>
      <Answer out={amdahl(num(f), num(s))} first={ok(amdahl(40, 10))} />
    </>
  );
}

export default function PipelineLab() {
  const [tab, setTab] = useState<Tab>('speedup');
  return (
    <Screen title="Pipelining and speedup" subtitle="Cycle time, speedup, throughput, the cost of stalls and Amdahl’s law, with the working." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="Pipeline speedup" selected={tab === 'speedup'} onPress={() => setTab('speedup')} testID="pipe-tab-speedup" />
          <Chip label="Stalls and CPI" selected={tab === 'stalls'} onPress={() => setTab('stalls')} testID="pipe-tab-stalls" />
          <Chip label="Amdahl’s law" selected={tab === 'amdahl'} onPress={() => setTab('amdahl')} testID="pipe-tab-amdahl" />
        </Row>
        {tab === 'speedup' ? <SpeedupTab /> : tab === 'stalls' ? <StallsTab /> : <AmdahlTab />}
        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">The clock must fit the slowest stage plus the latch. k stages and n instructions take k + n − 1 cycles. Speedup = time without the pipeline ÷ time with it; it can never pass k.</T>
            <T variant="small">Amdahl: speedup = 1 ÷ ((1 − f) + f ÷ s), where f is the part improved and s how much faster it gets.</T>
            <T variant="caption" tone="faint">
              Without a pipeline an instruction is taken to need the sum of the stage delays, with no latches. Some questions give a separate non-pipelined time; use that instead of the sum if so.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pipeline" />
      </Stack>
    </Screen>
  );
}
