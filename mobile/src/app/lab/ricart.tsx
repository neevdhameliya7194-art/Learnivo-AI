import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseRicart, solveRicart, type RicartEntry, type RicartResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  n: string;
  reqs: string;
}

const EXAMPLES: Example[] = [
  { label: 'Tie on timestamp 3', n: '5', reqs: 'P2:3 P4:1 P1:3' },
  { label: 'One request alone', n: '4', reqs: 'P3:2' },
  { label: 'Everyone at once', n: '4', reqs: 'P1:4 P2:2 P3:5 P4:2' },
];

const list = (xs: number[]) => (xs.length ? xs.map((p) => `P${p}`).join(' ') : '—');

/** Processes on a ring; arrows carry the replies the current requester needs. */
function Ring({ r, e, width }: { r: RicartResult; e: RicartEntry; width: number }) {
  const { c } = useTheme();
  const n = r.input.n;
  const h = 250;
  const cx = width / 2;
  const cy = h / 2;
  const ring = Math.min(width / 2 - 34, h / 2 - 30);
  const rad = 18;
  const pos = (p: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * (p - 1)) / n;
    return { x: cx + ring * Math.cos(a), y: cy + ring * Math.sin(a) };
  };
  const done = r.entries.filter((x) => x.turn < e.turn).map((x) => x.proc);
  const waiting = r.entries.filter((x) => x.turn > e.turn).map((x) => x.proc);
  const colour = (p: number) => (p === e.proc ? c.accent : done.includes(p) ? c.textFaint : waiting.includes(p) ? c.secondary : c.text);
  const procs = Array.from({ length: n }, (_, i) => i + 1);
  return (
    <Svg width={width} height={h}>
      <G>
        {procs
          .filter((p) => p !== e.proc)
          .map((p) => {
            const a = pos(p);
            const b = pos(e.proc);
            const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            const ux = (b.x - a.x) / len;
            const uy = (b.y - a.y) / len;
            const x1 = a.x + ux * rad;
            const y1 = a.y + uy * rad;
            const x2 = b.x - ux * (rad + 2);
            const y2 = b.y - uy * (rad + 2);
            const late = e.deferredBy.includes(p);
            const col = late ? c.warning : c.accent;
            const head = `${x2},${y2} ${x2 - 9 * ux - 4.5 * uy},${y2 - 9 * uy + 4.5 * ux} ${x2 - 9 * ux + 4.5 * uy},${y2 - 9 * uy - 4.5 * ux}`;
            return (
              <G key={p}>
                <Line x1={x1} y1={y1} x2={x2 - 6 * ux} y2={y2 - 6 * uy} stroke={col} strokeWidth={2} strokeDasharray={late ? '5 4' : undefined} />
                <Polygon points={head} fill={col} />
              </G>
            );
          })}
        {procs.map((p) => {
          const { x, y } = pos(p);
          const req = r.input.requests.find((q) => q.proc === p);
          return (
            <G key={p}>
              <Circle cx={x} cy={y} r={rad} fill={colour(p)} fillOpacity={0.22} stroke={colour(p)} strokeWidth={2} />
              <SvgText x={x} y={y + 4} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {`P${p}`}
              </SvgText>
              {req ? (
                <SvgText x={x} y={y + rad + 13} fontSize={11} fill={c.text} textAnchor="middle">
                  {`ts ${req.ts}${done.includes(p) ? ' ✓' : ''}`}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function RicartLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [reqs, setReqs] = useState(e0.reqs);
  const [width, setWidth] = useState(320);
  const parsed = parseRicart(n, reqs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RicartResult>(() => solveRicart(parseRicart(e0.n, e0.reqs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRicart(parsed.values));
  const r = last;
  const s = useStepper(r.entries.length, JSON.stringify(r.input));
  const e = r.entries[s.index]!;

  return (
    <Screen title="Ricart–Agrawala mutual exclusion" subtitle="No coordinator: a process enters the critical section when all N − 1 others have replied, and a process ahead of it defers its reply." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={n === x.n && reqs === x.reqs}
                  onPress={() => {
                    setN(x.n);
                    setReqs(x.reqs);
                  }}
                  testID={`rc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Number of processes N (2 to 8)" value={n} onChangeText={setN} keyboardType="number-pad" testID="rc-n" />
            <Input label="Requests as process:timestamp, such as P2:3 P4:1" value={reqs} onChangeText={setReqs} autoCapitalize="characters" autoCorrect={false} testID="rc-reqs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rc-compare">
              {`For the same entries, Lamport's algorithm sends 3(N − 1) each = ${r.lamport} messages, and a central coordinator 3 each = ${r.central}.`}
            </T>
            <StepControls s={s} note={`${e.turn}. ${e.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Replies to {`P${e.proc}`}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`P${e.proc} is entering the critical section in turn ${e.turn}. Replies at once from ${list(e.immediate)}; deferred replies from ${list(e.deferredBy)}.`}
            >
              <Ring r={r} e={e} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="Reply at once" />
              <LegendItem color={c.warning} mark="⇢" label="Deferred reply" />
              <LegendItem color={c.secondary} mark="…" label="Still waiting" />
              <LegendItem color={c.textFaint} mark="✓" label="Already used the CS" />
            </Row>
            <MonoTable
              label="Critical-section order with the replies each request gets"
              header={['Turn', 'Proc', 'ts', 'At once', 'Deferred by']}
              rows={r.entries.map((x) => [String(x.turn), `P${x.proc}`, String(x.ts), list(x.immediate), list(x.deferredBy)])}
              testID="rc-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'On receiving REQUEST(ts, j): reply at once unless you are in the critical section or you are requesting with a smaller (timestamp, process number); then queue the reply and send it when you leave.'}</T>
            <T variant="small">{'Every entry costs 2(N − 1) messages: N − 1 requests and N − 1 replies. Lamport’s algorithm needs 3(N − 1) because it also sends release messages; Ricart–Agrawala folds the release into the deferred reply.'}</T>
            <T variant="small">{'Ties in timestamps are broken by the process number, so the order is total and two processes can never both collect all replies: mutual exclusion, no deadlock and no starvation (first come, first served by timestamp).'}</T>
            <T variant="caption" tone="faint">
              {'Here all requests are outstanding together and messages are never lost, so the order is simply the (timestamp, process) order. The algorithm needs every process to answer: one crashed process blocks everyone, which is why it has N points of failure.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ricart" />
      </Stack>
    </Screen>
  );
}
