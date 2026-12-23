import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseSuzuki, solveSuzuki, type SuzukiResult, type SuzukiRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'One after another', n: '4', delay: '1', cs: '3', req: 'P2@0, P3@1, P4@2' },
  { label: 'Queue in the token', n: '4', delay: '1', cs: '10', req: 'P1@0, P4@1, P2@3' },
  { label: 'Asking again', n: '3', delay: '2', cs: '4', req: 'P2@0, P3@3, P2@14, P2@20' },
];

/** One lane for each process: waiting, inside the critical section, and the token between them. */
function Lanes({ r, row, width }: { r: SuzukiResult; row: SuzukiRow; width: number }) {
  const { c } = useTheme();
  const [x0, x1, top, gap] = [34, width - 12, 14, 38];
  const n = r.input.n;
  const X = (t: number) => x0 + ((x1 - x0) * t) / r.end;
  const Y = (p: number) => top + (p - 1) * gap + gap / 2;
  const bottom = top + n * gap;
  const step = [1, 2, 5, 10, 20, 50].find((k) => r.end / k <= 8) ?? 100;
  const ticks = Array.from({ length: Math.floor(r.end / step) + 1 }, (_, i) => i * step);
  return (
    <Svg width={width} height={bottom + 26}>
      {Array.from({ length: n }, (_, i) => (
        <G key={i}>
          <SvgText x={4} y={Y(i + 1) + 5} fontSize={14} fontWeight="700" fill={c.text}>
            {`P${i + 1}`}
          </SvgText>
          <Line x1={x0} y1={Y(i + 1)} x2={x1} y2={Y(i + 1)} stroke={c.border} strokeWidth={1.5} />
        </G>
      ))}
      {r.visits.map((v, i) => (
        <G key={i}>
          <Rect x={X(v.asked)} y={Y(v.proc) - 5} width={X(v.enter) - X(v.asked)} height={10} fill={c.warning} fillOpacity={0.45} />
          <Rect x={X(v.enter)} y={Y(v.proc) - 11} width={X(v.leave) - X(v.enter)} height={22} rx={4} fill={c.accent} />
        </G>
      ))}
      {r.moves.map((m, i) => {
        const down = m.to > m.from ? 1 : -1;
        const [ax, ay] = [X(m.arrives), Y(m.to) - down * 12];
        return (
          <G key={i}>
            <Line x1={X(m.sent)} y1={Y(m.from) + down * 11} x2={ax} y2={ay - down * 6} stroke={c.secondary} strokeWidth={2.5} />
            <Polygon points={`${ax},${ay} ${ax - 5},${ay - down * 9} ${ax + 5},${ay - down * 9}`} fill={c.secondary} />
          </G>
        );
      })}
      <Line x1={X(row.t)} y1={top - 6} x2={X(row.t)} y2={bottom} stroke={c.text} strokeWidth={1.5} strokeDasharray="4 3" />
      {row.holder ? <Circle cx={X(row.t)} cy={Y(row.holder)} r={7} fill={c.secondary} stroke={c.card} strokeWidth={2} /> : null}
      {ticks.map((t) => (
        <SvgText key={t} x={X(t)} y={bottom + 18} fontSize={12} textAnchor="middle" fill={c.text}>
          {String(t)}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function SuzukiLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSuzuki(f.n, f.delay, f.cs, f.req);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SuzukiResult>(() => solveSuzuki(parseSuzuki(e0.n, e0.delay, e0.cs, e0.req).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSuzuki(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const all = Array.from({ length: r.input.n }, (_, i) => `P${i + 1}`);
  const field = (key: 'n' | 'delay' | 'cs', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="number-pad" testID={`sk-${key}`} />
    </View>
  );

  return (
    <Screen title="Suzuki–Kasami token" subtitle="One token goes round. Only the process that has it may enter the critical section." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`sk-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('n', 'Processes')}
              {field('delay', 'Message time')}
              {field('cs', 'Time inside')}
            </Row>
            <Input label="Who asks, and when" value={f.req} onChangeText={(req) => setF({ ...f, req })} autoCapitalize="characters" autoCorrect={false} testID="sk-req" />
            <T variant="caption" tone="faint">
              P2@0 means that P2 wants to enter at time 0. P1 has the token at the start.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Time chart. ${r.visits.map((v) => `P${v.proc} asks at ${v.asked} and is inside from ${v.enter} to ${v.leave}.`).join(' ')}`}
            >
              <Lanes r={r} row={row} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="–" label="waiting" />
              <LegendItem color={c.accent} mark="■" label="inside the critical section" />
              <LegendItem color={c.secondary} mark="●" label="the token, and its way" />
            </Row>
            <StepControls s={s} note={`Time ${row.t}: ${row.note}`} />
            <T variant="small" testID="sk-token">
              {`${row.holder ? `Token at P${row.holder}` : 'Token on its way'}. Queue in the token: ${row.queue.map((x) => `P${x}`).join(', ') || 'empty'}.`}
            </T>
            <MonoTable
              label="Request numbers known to each process, and the numbers in the token"
              header={['', ...all]}
              rows={[...row.rn.map((x, i) => [`RN of P${i + 1}`, ...x.map(String)]), ['LN in token', ...row.ln.map(String)]]}
              testID="sk-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every visit</T>
            <MonoTable label="Visits to the critical section" header={['Who', 'Asked', 'In', 'Out', 'Waited', 'Messages']} rows={r.visits.map((v) => [`P${v.proc}`, v.asked, v.enter, v.leave, v.enter - v.asked, v.messages].map(String))} testID="sk-visits" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'visit without the token: (N − 1) requests + 1 token = N messages\nvisit with the token: 0 messages\nPj is waiting when RN[j] = LN[j] + 1'}
            </T>
            <T variant="small">RN is what a process has heard: the highest request number of every other process. LN travels in the token: the last request of every process that was served.</T>
            <T variant="small">Comparing the two tells a new request from an old one. Without the numbers, a late message could send the token to a process that no longer wants it.</T>
            <T variant="small">Ricart–Agrawala needs 2(N − 1) messages for every visit. The token needs at most N, but if it is lost, nobody can enter until a new one is made.</T>
            <T variant="caption" tone="faint">
              The leaving process adds waiting processes in the order of their numbers, starting at P1, so the queue is not always first come, first served. Every message takes the same time here, and nothing fails. At one moment messages arrive first, then a visit ends, then new requests are made.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="suzuki" />
      </Stack>
    </Screen>
  );
}
