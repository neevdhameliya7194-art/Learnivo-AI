import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { THREADMAP_EXAMPLES, parseThreadMap, solveThreadMap, type ThreadMapFields, type ThreadMapResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const LEFT = 30;
const ROW = 34;

/** One row for each thread: running, blocked in a call, or ready and waiting. */
function Gantt({ r }: { r: ThreadMapResult }) {
  const { c } = useTheme();
  const n = r.input.threads.length;
  const unit = (W - LEFT - 10) / r.end;
  const gap = [1, 2, 5, 10, 20].find((g) => r.end / g <= 8) ?? 20;
  const look = { cpu: { col: c.accent, fill: 0.4 }, io: { col: c.warning, fill: 0.25 }, kernel: { col: c.danger, fill: 0.14 }, core: { col: c.textMuted, fill: 0.1 } };
  return (
    <Svg width={W} height={n * ROW + 26}>
      <G>
        {r.input.threads.map((_, i) => (
          <SvgText key={i} x={LEFT - 6} y={i * ROW + 21} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
            {`T${i + 1}`}
          </SvgText>
        ))}
        {r.segments.map((s) => {
          const wide = (s.to - s.from) * unit;
          const l = look[s.kind];
          const wait = s.kind === 'kernel' || s.kind === 'core';
          const name = s.kind === 'cpu' ? 'run' : s.kind === 'io' ? 'I/O' : s.kind === 'kernel' ? 'K?' : 'C?';
          return (
            <G key={`${s.thread}-${s.from}`}>
              <Rect x={LEFT + s.from * unit} y={s.thread * ROW + 4} width={wide} height={ROW - 9} rx={wait ? 0 : 4} fill={l.col} fillOpacity={l.fill} stroke={l.col} strokeWidth={wait ? 1 : 1.6} strokeDasharray={wait ? '3 3' : undefined} />
              {wide >= 24 ? (
                <SvgText x={LEFT + s.from * unit + wide / 2} y={s.thread * ROW + 21} fontSize={11} textAnchor="middle" fill={c.text}>
                  {name}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        {Array.from({ length: Math.floor(r.end / gap) + 1 }, (_, i) => i * gap).map((v) => (
          <G key={v}>
            <Line x1={LEFT + v * unit} y1={n * ROW + 1} x2={LEFT + v * unit} y2={n * ROW + 7} stroke={c.textMuted} strokeWidth={1.2} />
            <SvgText x={LEFT + v * unit} y={n * ROW + 20} fontSize={11} textAnchor="middle" fill={c.text}>
              {String(v)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}


const SAY = { cpu: 'runs', io: 'is blocked in a call', kernel: 'waits for a kernel thread', core: 'waits for a core' } as const;

const START = THREADMAP_EXAMPLES[0]!.fields;

export default function ThreadMapLab() {
  const { c } = useTheme();
  const [t, setT] = useState<ThreadMapFields>(START);
  const parsed = parseThreadMap(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ThreadMapResult>(() => solveThreadMap(parseThreadMap(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveThreadMap(parsed.values));
  const r = last;

  return (
    <Screen title="Thread models" subtitle="Your program has many threads. How many of them does the kernel know about?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {THREADMAP_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`thr-example-${i}`} />
              ))}
            </Row>
            <Input label="Threads: CPU, I/O, CPU, … one thread on each line" value={t.threads} onChangeText={(threads) => setT({ ...t, threads })} multiline numberOfLines={4} autoCorrect={false} testID="thr-threads" />
            <Row wrap gap={space.xs}>
              <Chip label="Many-to-one" selected={t.model === 'one'} onPress={() => setT({ ...t, model: 'one' })} testID="thr-one" />
              <Chip label="Many-to-many" selected={t.model === 'pool'} onPress={() => setT({ ...t, model: 'pool' })} testID="thr-pool" />
              <Chip label="One-to-one" selected={t.model === 'each'} onPress={() => setT({ ...t, model: 'each' })} testID="thr-each" />
            </Row>
            {t.model === 'pool' ? <Input label="Kernel threads in the pool" value={t.pool} onChangeText={(pool) => setT({ ...t, pool })} keyboardType="number-pad" testID="thr-size" /> : null}
            <Row wrap gap={space.xs}>
              {[1, 2, 3, 4].map((n) => (
                <Chip key={n} label={n === 1 ? '1 core' : `${n} cores`} selected={t.cores === n} onPress={() => setT({ ...t, cores: n })} testID={`thr-cores-${n}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="thr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="thr-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who runs when</T>
            <View accessible accessibilityRole="image" accessibilityLabel={r.segments.map((s) => `Thread ${s.thread + 1} ${SAY[s.kind]} from ${s.from} to ${s.to}.`).join(' ')} style={{ alignItems: 'center' }}>
              <Gantt r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="run" label="on a core" />
              <LegendItem color={c.warning} mark="I/O" label="blocked in a call" />
              <LegendItem color={c.danger} mark="K?" label="ready, no kernel thread" />
              <LegendItem color={c.textMuted} mark="C?" label="ready, no core" />
            </Row>
            <T variant="small" testID="thr-finish">{`Finished at: ${r.finish.map((v, i) => `T${i + 1} ${v}`).join(', ')}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The three models for these threads</T>
            <MonoTable label="Finishing time and use of the cores in each model" header={['model', 'end', 'cores busy', 'wasted']} rows={r.rows.map((q) => [q.label, String(q.run.end), `${q.run.busy.toFixed(0)}%`, String(q.run.wasted)])} testID="thr-table" />
            <T variant="small">{'"Wasted" counts core time that stood idle although a thread was ready.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"many-to-one   all threads, 1 kernel thread\nmany-to-many  all threads, a pool of K\none-to-one    a kernel thread for each"}
            </T>
            <T variant="small">{"The kernel schedules only the threads it knows. In many-to-one it sees one thread, so one blocking call stops the whole program and a second core is of no use."}</T>
            <T variant="small">{"One-to-one avoids this. Linux and Windows work this way. The price is a system call to create each thread, and memory in the kernel."}</T>
            <T variant="small">{"Many-to-many needs fewer kernel threads, but when all of the pool are blocked, the rest must wait again. Languages with light threads move blocking calls out of the way, so that the pool stays free."}</T>
            <T variant="small">{"Threads that only compute gain nothing from more kernel threads than cores."}</T>
            <T variant="caption" tone="faint">
              {"Every I/O call blocks. Creating and switching threads costs nothing here, which flatters one-to-one. Bursts are not interrupted, so a real system with time slices would mix the threads more finely."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="threadmap" />
      </Stack>
    </Screen>
  );
}
