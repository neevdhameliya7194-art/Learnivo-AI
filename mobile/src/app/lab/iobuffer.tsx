import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { fmtIoBuf, IOBUF_EXAMPLES, IOBUF_NAMES, parseIoBuf, solveIoBuf, type IoBufResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { read: string; copy: string; work: string; buffers: string };

/** Two lanes against time: the device above, the process below. */
function Lanes({ r, width }: { r: IoBufResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 640);
  const end = Math.max(...r.runs.map((x) => x.total));
  const X = (t: number) => 4 + (t / end) * (w - 12);
  const box = (key: string, from: number, to: number, y: number, color: string, label: string) =>
    to > from ? (
      <G key={key}>
        <Rect x={X(from)} y={y} width={Math.max(1, X(to) - X(from))} height={30} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={1.3} />
        {X(to) - X(from) > 11 ? (
          <SvgText x={(X(from) + X(to)) / 2} y={y + 20} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {label}
          </SvgText>
        ) : null}
      </G>
    ) : null;
  const { blocks, total } = r.run;
  return (
    <Svg width={w} height={152}>
      <G>
        <SvgText x={4} y={13} fontSize={12} fill={c.text}>
          device
        </SvgText>
        <SvgText x={4} y={71} fontSize={12} fill={c.text}>
          process
        </SvgText>
        {blocks.map((b, i) => (
          <G key={i}>
            {box('r', b.readFrom, b.readTo, 19, c.secondary, String(i + 1))}
            {box('m', b.copyFrom, b.copyTo, 77, c.warning, '')}
            {box('w', b.copyTo, b.workTo, 77, c.accent, String(i + 1))}
            {b.waited > 0 ? <Line x1={X(b.copyFrom - b.waited)} x2={X(b.copyFrom)} y1={92} y2={92} stroke={c.danger} strokeWidth={2} strokeDasharray="3 3" /> : null}
          </G>
        ))}
        <Line x1={4} x2={w - 8} y1={120} y2={120} stroke={c.textMuted} strokeWidth={1.2} />
        <SvgText x={4} y={136} fontSize={11} fill={c.text}>
          0
        </SvgText>
        <Line x1={X(total)} x2={X(total)} y1={14} y2={124} stroke={c.text} strokeWidth={1.6} strokeDasharray="4 3" />
        <SvgText x={Math.min(w - 4, X(total) + 20)} y={136} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
          {`${fmtIoBuf(total)} ms`}
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ read: e.read, copy: e.copy, work: e.work, buffers: e.buffers });
const START = pickFields(IOBUF_EXAMPLES[0]!);

export default function IoBufferLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseIoBuf(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IoBufResult>(() => solveIoBuf(parseIoBuf(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveIoBuf(parsed.values));
  const r = last;
  const f = fmtIoBuf;

  return (
    <Screen title="I/O buffering" subtitle="A device reads while the program works, if there is somewhere to put the next block." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {IOBUF_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`ib-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 140, flexGrow: 1 }}>
                <Input label="Read one block, T (ms)" value={t.read} onChangeText={(v) => setT({ ...t, read: v })} keyboardType="decimal-pad" testID="ib-read" />
              </View>
              <View style={{ flexBasis: 140, flexGrow: 1 }}>
                <Input label="Copy it out, M (ms)" value={t.copy} onChangeText={(v) => setT({ ...t, copy: v })} keyboardType="decimal-pad" testID="ib-copy" />
              </View>
            </Row>
            <Input label="Work on each block, C (ms)" value={t.work} onChangeText={(v) => setT({ ...t, work: v })} testID="ib-work" />
            <T variant="smallStrong">Buffers</T>
            <Row wrap gap={space.xs}>
              {['0', '1', '2', '3', '4'].map((k) => (
                <Chip key={k} label={k} selected={t.buffers === k} onPress={() => setT({ ...t, buffers: k })} testID={`ib-buffers-${k}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ib-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ib-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who is busy when</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Timeline with ${IOBUF_NAMES[r.input.buffers]}. ${r.run.blocks.map((b, i) => `Block ${i + 1} is read from ${f(b.readFrom)} to ${f(b.readTo)} and finished at ${f(b.workTo)}`).join('. ')}.`} style={{ alignItems: 'center' }}>
              <Lanes r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="1" label="reading block 1" />
              <LegendItem color={c.warning} mark="▮" label="copying" />
              <LegendItem color={c.accent} mark="1" label="working on block 1" />
              <LegendItem color={c.danger} mark="- -" label="process waits" />
            </Row>
            {r.steady ? <T variant="small" testID="ib-steady">{`In the long run, one block every ${r.steady.rule} = ${f(r.steady.value)} ms.`}</T> : <T variant="small" testID="ib-steady">{'The work differs from block to block, so no single rule fits. Compare the totals below.'}</T>}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The same blocks with other buffers</T>
            <MonoTable label="Total time and waiting for 0 to 4 buffers" header={['buffers', 'total ms', 'waits ms']} rows={r.runs.map((x) => [String(x.buffers), f(x.total), f(x.waited)])} testID="ib-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'none: T + C    single: max(T, C) + M'}
            </T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'double: max(T, C + M)'}
            </T>
            <T variant="small">{'With one buffer the device must stop while the block is copied out. A second buffer removes that stop.'}</T>
            <T variant="small">{'More than two buffers help only when the speed varies: they store blocks during quick spells for a slow one. They cannot make a slow device faster on average.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: one device and one process, reading in order, and the system reads ahead. Seek times and interrupts are left out. Some books ignore M for the double buffer and write max(T, C).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="iobuffer" />
      </Stack>
    </Screen>
  );
}
