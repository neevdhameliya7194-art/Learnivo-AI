import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseMerge3, solveMerge3, type Merge3Kind, type Merge3Result } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; base: string; ours: string; theirs: string };
const BASE = 'def total(items):\n    s = 0\n    for x in items:\n        s += x\n    return s';
const EXAMPLES: Ex[] = [
  { label: 'Clean merge', base: BASE, ours: 'def total(items):\n    """Add up the items."""\n    s = 0\n    for x in items:\n        s += x\n    return s', theirs: 'def total(items):\n    s = 0\n    for x in items:\n        s += x\n    return round(s, 2)' },
  { label: 'Same line, two edits', base: 'timeout = 30\nretries = 3\nlog = off', ours: 'timeout = 60\nretries = 3\nlog = off', theirs: 'timeout = 45\nretries = 3\nlog = on' },
  { label: 'Same change, and edit vs delete', base: 'apples\nbananas\ncherries\ndates', ours: 'apples\nblueberries\ncherries\ndates\nelderberries', theirs: 'apples\nblueberries\ncherries' },
];

/** Chunks as blocks in four columns (ours, base, theirs, merged), each as tall as its lines, joined chunk by chunk. */
function ChunkMap({ r, width }: { r: Merge3Result; width: number }) {
  const { c } = useTheme();
  const colour: Record<Merge3Kind, string> = { same: c.textFaint, ours: c.accent, theirs: c.secondary, both: c.warning, conflict: c.danger };
  const cols = ['Ours', 'Base', 'Theirs', 'Merged'] as const;
  const top = 22;
  const rowsOf = (ch: Merge3Result['chunks'][number], col: number) => (col === 0 ? ch.ours : col === 1 ? ch.base : col === 2 ? ch.theirs : ch.merged).length;
  const totals = cols.map((_, col) => r.chunks.reduce((s, ch) => s + Math.max(rowsOf(ch, col), 0), 0));
  const lineH = Math.max(4, Math.min(14, 260 / Math.max(1, ...totals)));
  const gap = 4;
  const colW = Math.min(60, (width - 20) / 4 - 24);
  const colX = (col: number) => 10 + col * ((width - 20) / 4) + ((width - 20) / 4 - colW) / 2;
  // Running y of every column, chunk by chunk; an empty side of a chunk is a thin line.
  const ys = cols.map(() => top);
  const blocks = r.chunks.map((ch) =>
    cols.map((_, col) => {
      const hgt = rowsOf(ch, col) * lineH;
      const y = ys[col]!;
      ys[col] = y + hgt + gap;
      return { y, h: hgt };
    }),
  );
  const h = Math.max(...ys) + 8;
  return (
    <Svg width={width} height={h}>
      {cols.map((name, col) => (
        <SvgText key={name} x={colX(col) + colW / 2} y={14} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
          {name}
        </SvgText>
      ))}
      {r.chunks.map((ch, i) => {
        const b = blocks[i]!;
        const col = colour[ch.kind];
        return (
          <G key={i}>
            {[0, 1, 2].map((k) => {
              // Join each column to the next one through the gap between them.
              const from = b[k]!;
              const next = b[k + 1]!;
              const x1 = colX(k) + colW;
              const x2 = colX(k + 1);
              return <Path key={k} d={`M${x1},${from.y} L${x2},${next.y} L${x2},${next.y + Math.max(next.h, 1)} L${x1},${from.y + Math.max(from.h, 1)} Z`} fill={col} fillOpacity={0.12} stroke="none" />;
            })}
            {b.map((blk, k) => (
              <Rect key={k} x={colX(k)} y={blk.y} width={colW} height={Math.max(blk.h, 1.5)} fill={col} fillOpacity={ch.kind === 'same' ? 0.15 : 0.35} stroke={col} strokeWidth={1} />
            ))}
            {b[3]!.h >= 12 ? (
              <SvgText x={colX(3) + colW / 2} y={b[3]!.y + b[3]!.h / 2 + 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                {ch.kind === 'same' ? '' : ch.kind}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function Merge3Lab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseMerge3(v.base, v.ours, v.theirs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Merge3Result>(() => solveMerge3(parseMerge3(e0.base, e0.ours, e0.theirs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMerge3(parsed.values));
  const r = last;
  const lineColour = (line: string) => (line.startsWith('<<<<<<<') || line.startsWith('=======') || line.startsWith('>>>>>>>') ? 'danger' : undefined);

  return (
    <Screen title="Three-way merge" subtitle="Merge two edited copies of a file against their common ancestor, line by line, the way Git merges branches: what is taken from each side and where the conflicts are." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`mg-example-${i}`} />
              ))}
            </Row>
            <Input label="Base (the common ancestor)" value={v.base} onChangeText={set('base')} multiline autoCapitalize="none" autoCorrect={false} testID="mg-base" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Input label="Ours (this branch)" value={v.ours} onChangeText={set('ours')} multiline autoCapitalize="none" autoCorrect={false} testID="mg-ours" />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Input label="Theirs (the branch being merged)" value={v.theirs} onChangeText={set('theirs')} multiline autoCapitalize="none" autoCorrect={false} testID="mg-theirs" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="mg-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Merged file</T>
            {r.merged.length ? (
              r.merged.map((line, i) => (
                <T key={i} variant="mono" tone={lineColour(line)} testID="mg-merged">
                  {line || ' '}
                </T>
              ))
            ) : (
              <T variant="small">The merged file is empty.</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Chunk by chunk</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.chunks.length} chunks: ${r.chunks.map((ch) => (ch.kind === 'same' ? `${ch.base.length} unchanged lines` : ch.kind === 'conflict' ? 'a conflict' : ch.kind === 'both' ? 'the same change on both sides' : `a change from ${ch.kind}`)).join(', ')}.`}
            >
              <ChunkMap r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.textFaint} mark="■" label="Unchanged" />
              <LegendItem color={c.accent} mark="■" label="Taken from ours" />
              <LegendItem color={c.secondary} mark="■" label="Taken from theirs" />
              <LegendItem color={c.warning} mark="■" label="Same change on both sides" />
              <LegendItem color={c.danger} mark="■" label="Conflict" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A three-way merge compares each side with the common ancestor, not with each other. A part changed on only one side is taken from that side; a part changed identically on both is taken once; a part changed differently on both is a conflict.'}</T>
            <T variant="small">{'Changes on the two sides that touch or sit next to each other, with no unchanged line between them, fall into one chunk, so even different lines can conflict. Resolve a conflict by editing the file and removing the <<<<<<<, ======= and >>>>>>> lines.'}</T>
            <T variant="caption" tone="faint">
              {'Whole lines compared exactly (spaces count) with a longest-common-subsequence diff. Git uses the Myers diff and other strategies, which can pair repeated lines differently and so occasionally split chunks differently.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="merge3" />
      </Stack>
    </Screen>
  );
}
