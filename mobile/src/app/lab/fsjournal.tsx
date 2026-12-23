import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { JOURNAL_MODES, parseJournal, solveJournal, type JournalMode, type JournalResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Ordered, no commit', mode: 'ordered' as JournalMode, blocks: '1', order: 'D I B', crash: '4' },
  { label: 'Ordered, committed', mode: 'ordered' as JournalMode, blocks: '1', order: 'D I B', crash: '5' },
  { label: 'No journal', mode: 'none' as JournalMode, blocks: '1', order: 'I D B', crash: '2' },
  { label: 'Writeback', mode: 'writeback' as JournalMode, blocks: '1', order: 'D I B', crash: '6' },
  { label: 'All data logged', mode: 'data' as JournalMode, blocks: '100', order: 'D I B', crash: '5' },
];

/** The writes in order with the crash marked, and the three places on disk as they are at this step. */
function Drawing({ r, step, width }: { r: JournalResult; step: number; width: number }) {
  const { c } = useTheme();
  const now = r.frames[step]!;
  const recovered = step === r.frames.length - 1;
  const n = r.writes.length;
  const gap = 5;
  const w = Math.min(64, (width - gap * (n - 1)) / n);
  const left = (width - n * w - gap * (n - 1)) / 2;
  const X = (i: number) => left + i * (w + gap);
  const cut = r.input.crash;
  const cutX = cut === 0 ? X(0) - 3 : X(cut - 1) + w + gap / 2;
  const places = [
    { name: 'data', on: now.disk.data },
    { name: 'inode', on: now.disk.inode },
    { name: 'bitmap', on: now.disk.bitmap },
  ];
  const pw = (width - 24) / 3;
  return (
    <Svg width={width} height={206}>
      <SvgText x={2} y={13} fontSize={12} fontWeight="700" fill={c.text}>
        Writes, in order
      </SvgText>
      {r.writes.map((x, i) => {
        const done = i < now.done;
        const colour = x.place === 'journal' ? c.secondary : c.accent;
        return (
          <G key={i}>
            <Rect x={X(i)} y={24} width={w} height={40} rx={5} fill={done ? colour : c.card} fillOpacity={done ? 0.3 : 1} stroke={done ? colour : c.textMuted} strokeWidth={done ? 2.5 : 1.2} strokeDasharray={done ? undefined : '4 3'} />
            <SvgText x={X(i) + w / 2} y={49} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {x.what}
            </SvgText>
            <SvgText x={X(i) + w / 2} y={78} fontSize={11} textAnchor="middle" fill={c.text}>
              {i + 1}
            </SvgText>
          </G>
        );
      })}
      {cut < n ? <Line x1={cutX} y1={18} x2={cutX} y2={84} stroke={c.danger} strokeWidth={3} /> : null}
      <SvgText x={2} y={110} fontSize={12} fontWeight="700" fill={c.text}>
        {recovered ? 'On disk after the restart' : 'On disk now'}
      </SvgText>
      {places.map((p, i) => (
        <G key={p.name}>
          <Rect x={2 + i * (pw + 10)} y={120} width={pw} height={50} rx={7} fill={p.on ? c.accent : c.card} fillOpacity={p.on ? 0.25 : 1} stroke={p.on ? c.accent : c.textMuted} strokeWidth={p.on ? 2.5 : 1.2} />
          <SvgText x={2 + i * (pw + 10) + pw / 2} y={141} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
            {p.name}
          </SvgText>
          <SvgText x={2 + i * (pw + 10) + pw / 2} y={159} fontSize={12} textAnchor="middle" fill={c.text}>
            {p.on ? '✓ new' : 'old'}
          </SvgText>
        </G>
      ))}
      <SvgText x={2} y={196} fontSize={12} fill={c.text}>
        {r.input.mode === 'none' ? 'There is no journal.' : now.committed ? 'Journal: a committed transaction.' : now.done && r.writes.slice(0, now.done).some((x) => x.what === 'TxB') && !r.writes.slice(0, now.done).some((x) => x.what === 'free') ? 'Journal: a transaction without its commit block.' : 'Journal: empty.'}
      </SvgText>
    </Svg>
  );
}

export default function JournalLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseJournal(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<JournalResult>(() => solveJournal(parseJournal(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveJournal(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;
  const field = (key: 'blocks' | 'crash', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`fj-${key}`} />
    </View>
  );

  return (
    <Screen title="Journaling file system" subtitle="Pull the plug in the middle of a write, and see what survives." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`fj-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {JOURNAL_MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={f.mode === m.id} onPress={() => setF({ ...f, mode: m.id })} testID={`fj-mode-${m.id}`} />
              ))}
            </Row>
            {f.mode === 'none' ? <Input label="Order in which D, I and B reach the disk" value={f.order} onChangeText={(order) => setF({ ...f, order })} autoCorrect={false} autoCapitalize="characters" testID="fj-order" /> : null}
            <Row gap={space.sm}>
              {field('blocks', 'Data blocks added')}
              {field('crash', 'Writes before the crash')}
            </Row>
            <T variant="caption" tone="faint">
              D is the data, I the inode (the file’s own record) and B the bitmap of used blocks.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fj-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fj-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.writes.length} writes, ${now.done} finished at this step. On disk: ${now.disk.data ? 'new' : 'old'} data block, ${now.disk.inode ? 'new' : 'old'} inode, ${now.disk.bitmap ? 'new' : 'old'} bitmap. ${now.note}`}
            >
              <Drawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="written to its place" />
              <LegendItem color={c.secondary} mark="■" label="written to the journal" />
              <LegendItem color={c.danger} mark="│" label="power fails" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="fj-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'ordered: D → TxB I B → TxE → I B in place\ncommitted → replay, else → throw away'}
            </T>
            <T variant="small">One change to a file needs several writes, and the disk does them one at a time. The journal turns them into all or nothing.</T>
            <T variant="small">The commit block is written only after everything before it has reached the disk. Without that order, recovery could replay rubbish.</T>
            <T variant="small">Ordered mode, the default of ext4 on Linux, logs only the inode and the bitmap but writes the data first. Logging the data too is the safest way, but writes it twice.</T>
            <T variant="caption" tone="faint">
              One transaction that adds blocks to one file, one inode block and one bitmap block. Each numbered write either finishes or does not happen. Writeback mode promises no order for the data; the worst case is shown, where the data comes last.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fsjournal" />
      </Stack>
    </Screen>
  );
}
