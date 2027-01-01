import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseDirCoh, solveDirCoh, type DirResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  procs: string;
  ops: string;
}
const EXAMPLES: { label: string; form: Form }[] = [
  { label: 'Readers, then a writer', form: { procs: '4', ops: '1RA 2RA 3RA 2WA 1RA' } },
  { label: 'Ownership moves about', form: { procs: '4', ops: '1WA 2WA 3WA 1RA 1WA' } },
  { label: 'Eight processors, two blocks', form: { procs: '8', ops: '1RA 5RA 8RA 2WB 3RB 5WA 5WA 2WB' } },
];
const read = (f: Form) => parseDirCoh(f.procs, f.ops);

function Network({ r, width, at }: { r: DirResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 560));
  const st = r.steps[at]!;
  const n = r.input.procs;
  const col = w / n;
  const bw = Math.min(64, col - 5);
  const [homeY, procY] = [40, 128];
  const state = (p: number) => (!st.sharers.includes(p) ? 'I' : st.state === 'Exclusive' ? 'M' : 'S');
  const tint = { M: c.warning, S: c.accent, I: c.textMuted };
  return (
    <Svg width={w} height={174}>
      <G>
        <Rect x={2} y={2} width={w - 4} height={homeY - 2} rx={8} fill={c.secondary} fillOpacity={0.14} stroke={c.secondary} />
        <SvgText x={w / 2} y={17} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`Home directory, ${st.op.block}: ${st.state}`}
        </SvgText>
        {Array.from({ length: n }, (_, i) => i + 1).map((p) => {
          const x = col * (p - 0.5);
          const k = state(p);
          const mine = st.messages.map((m, i) => ({ ...m, no: i + 1 })).filter((m) => m.from === p || m.to === p);
          return (
            <G key={p}>
              <SvgText x={x} y={33} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                {k === 'I' ? '0' : '1'}
              </SvgText>
              <Rect x={x - bw / 2} y={procY} width={bw} height={42} rx={7} fill={tint[k]} fillOpacity={k === 'I' ? 0.05 : 0.2} stroke={p === st.op.p ? c.text : tint[k]} strokeWidth={p === st.op.p ? 2.4 : 1.2} strokeDasharray={k === 'I' && p !== st.op.p ? '4,3' : undefined} />
              <SvgText x={x} y={procY + 17} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
                {`P${p}`}
              </SvgText>
              <SvgText x={x} y={procY + 34} fontSize={12} textAnchor="middle" fill={c.text}>
                {k}
              </SvgText>
              {mine.map((m, j) => {
                const mx = x + (j - (mine.length - 1) / 2) * Math.min(22, col * 0.46);
                const up = m.to === 0;
                const tip = up ? homeY + 3 : procY - 3;
                const back = up ? 6 : -6;
                const line = m.text.includes('invalidate') ? c.danger : c.secondary;
                return (
                  <G key={m.no}>
                    <Line x1={mx} y1={homeY + 4} x2={mx} y2={procY - 4} stroke={line} strokeWidth={1.8} />
                    <Path d={`M${mx - 4} ${tip + back}L${mx} ${tip}L${mx + 4} ${tip + back}`} stroke={line} strokeWidth={1.8} fill="none" />
                    <Rect x={mx - 8} y={76} width={16} height={16} rx={8} fill={c.card} stroke={line} />
                    <SvgText x={mx} y={88} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                      {String(m.no)}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function DirCohLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(EXAMPLES[0]!.form);
  const [width, setWidth] = useState(320);
  const parsed = read(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DirResult>(() => solveDirCoh(read(EXAMPLES[0]!.form).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDirCoh(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const st = r.steps[s.index]!;
  const node = (p: number) => (p === 0 ? 'Home' : `P${p}`);

  return (
    <Screen title="Directory-based cache coherence" subtitle="No shared bus to listen to, so a directory remembers who holds each block." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={JSON.stringify(form) === JSON.stringify(ex.form)} onPress={() => setForm(ex.form)} testID={`dc-example-${i}`} />
              ))}
            </Row>
            <Input label="Processors" value={form.procs} onChangeText={(t) => setForm({ ...form, procs: t })} autoCorrect={false} testID="dc-procs" />
            <Input label="Accesses: processor, R or W, block" value={form.ops} onChangeText={(t) => setForm({ ...form, ops: t })} autoCorrect={false} autoCapitalize="characters" testID="dc-ops" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Block ${st.op.block} is ${st.state} in the directory, held by ${st.sharers.map((p) => `P${p}`).join(', ')}. ${st.messages.length ? `Messages: ${st.messages.map((m, i) => `${i + 1}, ${node(m.from)} to ${node(m.to)}, ${m.text}`).join('; ')}.` : 'No messages.'}`}
            >
              <Network r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="■" label="M: only copy, may be changed" />
              <LegendItem color={c.accent} mark="■" label="S: shared, read only" />
              <LegendItem color={c.textMuted} mark="- -" label="I: no copy" />
              <LegendItem color={c.danger} mark="↓" label="Invalidation" />
            </Row>
            {st.messages.length ? (
              <MonoTable label="Messages of this access, in order" header={['No.', 'From', 'To', 'Message']} rows={st.messages.map((m, i) => [String(i + 1), node(m.from), node(m.to), m.text])} testID="dc-messages" />
            ) : (
              <T variant="small" testID="dc-messages">
                A hit: nothing is sent.
              </T>
            )}
            <StepControls s={s} note={st.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Directory after this access</T>
            <MonoTable label="State and presence bits of every block" header={['Block', 'State', ...Array.from({ length: r.input.procs }, (_, i) => `P${i + 1}`)]} rows={r.blocks.map((b) => [b, r.tables[s.index]![b]!.state, ...Array.from({ length: r.input.procs }, (_, i) => (r.tables[s.index]![b]!.sharers.includes(i + 1) ? '1' : '0'))])} testID="dc-table" />
            <T variant="small" testID="dc-size">
              {`Each entry needs ${r.input.procs} presence bits and 2 state bits: ${r.input.procs + 2} bits for a 64-byte (512-bit) block, ${Number((((r.input.procs + 2) / 512) * 100).toPrecision(3))}% extra memory.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Uncached   no cache has it\nShared     1 or more read-only copies\nExclusive  one owner, memory out of date'}
            </T>
            <T variant="small">{"The directory knows who holds a block, so a write sends invalidations to those caches and to nobody else. A snooping bus shows every miss to every cache, which stops working well beyond a few dozen processors."}</T>
            <T variant="small">{"The price is memory: one presence bit for each processor in every entry. Large machines keep a few pointers or one bit for a group of processors instead."}</T>
            <T variant="caption" tone="faint">
              {"MSI states, one directory, one access at a time, and caches that never run out of room, so there are no evictions. Real protocols add an E state, let the owner send data straight to the requester, and need extra waiting states for messages that cross on the way. Textbooks differ on whether acknowledgements are counted; here they are."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dircoh" />
      </Stack>
    </Screen>
  );
}
