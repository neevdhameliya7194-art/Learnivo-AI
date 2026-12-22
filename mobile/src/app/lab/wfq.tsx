import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseWfq, showWfq, solveWfq, type WfqResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'A big and a small flow', rate: '1', weights: 'A 1 B 1', packets: 'A 0 4\nA 0 4\nA 0 4\nB 0 2\nB 0 2' },
  { label: 'Video gets weight 3', rate: '2', weights: 'V 3 D 1', packets: 'D 0 12\nD 0 12\nV 1 6\nV 3 6\nV 5 6\nD 6 12' },
  { label: 'Late arrivals', rate: '1', weights: 'A 1 B 1 C 2', packets: 'A 0 6\nB 0 3\nA 1 6\nC 4 4\nB 5 3\nC 6 4' },
];

/** Three time lines: arrivals, fair queuing, and first come first served. */
function Timeline({ r, step, width }: { r: WfqResult; step: number; width: number }) {
  const { c } = useTheme();
  const colours = [c.accent, c.secondary, c.warning, c.danger];
  const colour = (flow: string) => colours[r.input.weights.findIndex((w) => w.flow === flow)]!;
  const end = r.fifo[r.fifo.length - 1]!.end;
  const X = (t: number) => 4 + (t / end) * (width - 8);
  const ticks = [0, 1, 2, 3, 4].map((i) => (end * i) / 4);
  return (
    <Svg width={width} height={152}>
      {[
        { name: 'Weighted fair queuing', y: 0, slots: r.wfq },
        { name: 'First come, first served', y: 62, slots: r.fifo },
      ].map((lane, k) => (
        <G key={lane.name}>
          <SvgText x={4} y={lane.y + 13} fontSize={12} fontWeight="700" fill={c.text}>
            {lane.name}
          </SvgText>
          <Rect x={X(0)} y={lane.y + 20} width={width - 8} height={32} fill={c.bgElevated} stroke={c.border} strokeWidth={1} />
          {lane.slots.map((x, i) => {
            const now = k === 0 && i === step;
            const hidden = k === 0 && i > step;
            const w = X(x.end) - X(x.start);
            return hidden ? null : (
              <G key={x.id}>
                <Rect x={X(x.start) + 0.5} y={lane.y + 20} width={Math.max(1, w - 1)} height={32} rx={3} fill={colour(x.flow)} fillOpacity={0.25} stroke={colour(x.flow)} strokeWidth={now ? 3 : 1} />
                {w > 17 ? (
                  <SvgText x={X(x.start) + w / 2} y={lane.y + 40} fontSize={12} fontWeight="700" fill={c.text} textAnchor="middle">
                    {x.id}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
        </G>
      ))}
      {ticks.map((t, i) => (
        <G key={i}>
          <Line x1={X(t)} y1={116} x2={X(t)} y2={122} stroke={c.textMuted} strokeWidth={1} />
          <SvgText x={X(t)} y={136} fontSize={12} fill={c.text} textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}>
            {`${showWfq(Number(t.toFixed(1)))}${i === 4 ? ' ms' : ''}`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function WfqLab() {
  const { c } = useTheme();
  const [f, setF] = useState({ rate: EXAMPLES[0]!.rate, weights: EXAMPLES[0]!.weights, packets: EXAMPLES[0]!.packets });
  const [width, setWidth] = useState(320);
  const parsed = parseWfq(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WfqResult>(() => solveWfq(parseWfq(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWfq(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const colours = [c.accent, c.secondary, c.warning, c.danger];
  const endOf = (slots: WfqResult['wfq'], id: string) => showWfq(slots.find((x) => x.id === id)!.end);

  return (
    <Screen title="Weighted fair queuing" subtitle="A router that keeps one greedy flow from starving the others." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.rate === x.rate && f.weights === x.weights && f.packets === x.packets} onPress={() => setF(x)} testID={`wq-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Link rate, Mb/s" value={f.rate} onChangeText={(v) => setF({ ...f, rate: v })} keyboardType="decimal-pad" testID="wq-rate" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Flows and weights" value={f.weights} onChangeText={(v) => setF({ ...f, weights: v })} autoCorrect={false} testID="wq-weights" />
              </View>
            </Row>
            <Input label="Packets: flow, arrival in ms, length in kb" value={f.packets} onChangeText={(v) => setF({ ...f, packets: v })} multiline numberOfLines={5} autoCorrect={false} testID="wq-packets" />
            <T variant="caption" tone="faint">
              1 Mb/s sends 1 kb in 1 ms.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Time lines. Fair queuing so far: ${r.wfq.slice(0, s.index + 1).map((x) => `${x.id} until ${showWfq(x.end)}`).join(', ')}. First come, first served: ${r.fifo.map((x) => `${x.id} until ${showWfq(x.end)}`).join(', ')} ms.`}
            >
              <Timeline r={r} step={s.index} width={width} />
            </View>
            <StepControls s={s} note={r.steps[s.index]!.note} />
            <Row wrap gap={space.sm}>
              {r.input.weights.map((w, i) => (
                <LegendItem key={w.flow} color={colours[i]!} mark={w.flow} label={`flow ${w.flow}, weight ${showWfq(w.weight)}`} />
              ))}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Tags and finishing times</T>
            <MonoTable
              label="Tags and finishing times of every packet"
              header={['', 'S', 'F', 'ideal', 'WFQ', 'FCFS']}
              divider={3}
              rows={r.rows.map((x) => [x.packet.id, showWfq(x.startTag), showWfq(x.finishTag), showWfq(x.ideal), endOf(r.wfq, x.packet.id), endOf(r.fifo, x.packet.id)])}
              testID="wq-table"
            />
            <T variant="caption" tone="muted">
              The last three columns are in ms. “Ideal” shares the link bit by bit, which no real router can do.
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="wq-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'S = max(F of the flow’s last packet, V)\nF = S + length/weight\nsend the smallest F first'}
            </T>
            <T variant="small">V is virtual time. It grows at rate/(sum of the weights of the busy flows), so it runs faster when fewer flows share the link.</T>
            <T variant="small">A flow that was silent starts from V, not from its old tag. So it cannot save up credit while it sends nothing.</T>
            <T variant="small">Every packet leaves at most one longest-packet time after the ideal finish. That is why the scheme can promise a delay.</T>
            <T variant="caption" tone="faint">
              A packet on the wire is never interrupted. “Busy” means busy under ideal sharing. Equal tags go to the packet that arrived first, then to the one typed first. Fast routers often use deficit round robin instead, which needs no tags.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="wfq" />
      </Stack>
    </Screen>
  );
}
