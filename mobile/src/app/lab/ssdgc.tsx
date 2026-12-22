import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSsd, solveSsd, type SsdResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two busy pages', blocks: '4', pages: '4', writes: 'A B C D E F G H A B A B A B A B A B A B' },
  { label: 'Same order again', blocks: '4', pages: '4', writes: 'A B C D E F G H A B C D E F G H A B C D E F G H' },
  { label: 'Almost full', blocks: '4', pages: '4', writes: 'A B C D E F G H I J K A E I B F J C G K D H A E I' },
];

/** Every block as a column of pages, with its number of erases below. */
function Blocks({ r, step, width }: { r: SsdResult; step: number; width: number }) {
  const { c } = useTheme();
  const { blocks, pages } = r.input;
  const s = r.steps[step]!;
  const gap = 8;
  const w = Math.min(84, (width - gap * (blocks - 1)) / blocks);
  const left = (width - (w * blocks + gap * (blocks - 1))) / 2;
  const h = 32;
  const top = 22;
  const touched = new Set(s.touched.map(([b, p]) => `${b} ${p}`));
  return (
    <Svg width={width} height={top + pages * h + 44}>
      {s.cells.map((block, b) => {
        const x = left + b * (w + gap);
        return (
          <G key={b}>
            <SvgText x={x + w / 2} y={14} fontSize={12} fontWeight="700" fill={c.text} textAnchor="middle">
              {`Block ${b + 1}`}
            </SvgText>
            {block.map((p, i) => {
              const y = top + i * h;
              const now = touched.has(`${b} ${i}`);
              const fill = p.state === 'live' ? c.accent : p.state === 'stale' ? c.danger : c.bgElevated;
              return (
                <G key={i}>
                  <Rect x={x + 1} y={y + 1} width={w - 2} height={h - 3} rx={4} fill={fill} fillOpacity={p.state === 'free' ? 1 : 0.18} stroke={now ? c.accent : c.border} strokeWidth={now ? 3 : 1} />
                  <SvgText x={x + w / 2} y={y + h / 2 + 4} fontSize={13} fontWeight={p.state === 'live' ? '700' : '400'} fill={c.text} textAnchor="middle">
                    {p.name}
                  </SvgText>
                  {p.state === 'stale' ? <Line x1={x + w / 2 - 12} y1={y + h / 2} x2={x + w / 2 + 12} y2={y + h / 2} stroke={c.danger} strokeWidth={2} /> : null}
                </G>
              );
            })}
            <SvgText x={x + w / 2} y={top + pages * h + 16} fontSize={12} fill={c.text} textAnchor="middle">
              {`${s.erases[b]} erase${s.erases[b] === 1 ? '' : 's'}`}
            </SvgText>
            {b === s.spare ? (
              <SvgText x={x + w / 2} y={top + pages * h + 33} fontSize={12} fontWeight="700" fill={c.text} textAnchor="middle">
                spare
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function SsdLab() {
  const { c } = useTheme();
  const [f, setF] = useState({ blocks: EXAMPLES[0]!.blocks, pages: EXAMPLES[0]!.pages, writes: EXAMPLES[0]!.writes });
  const [width, setWidth] = useState(320);
  const parsed = parseSsd(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SsdResult>(() => solveSsd(parseSsd(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSsd(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="SSD garbage collection" subtitle="Flash cannot overwrite a page. See what the drive does instead." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.blocks === x.blocks && f.pages === x.pages && f.writes === x.writes} onPress={() => setF(x)} testID={`sg-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Blocks" value={f.blocks} onChangeText={(v) => setF({ ...f, blocks: v })} keyboardType="number-pad" testID="sg-blocks" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Pages in a block" value={f.pages} onChangeText={(v) => setF({ ...f, pages: v })} keyboardType="number-pad" testID="sg-pages" />
              </View>
            </Row>
            <Input label="Pages the computer writes, in order" value={f.writes} onChangeText={(v) => setF({ ...f, writes: v })} multiline numberOfLines={3} autoCorrect={false} testID="sg-writes" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={step.cells.map((b, i) => `Block ${i + 1}${i === step.spare ? ', spare' : ''}: ${b.map((p) => (p.state === 'free' ? 'free' : `${p.name} ${p.state}`)).join(', ')}, ${step.erases[i]} erases`).join('. ')}
            >
              <Blocks r={r} step={s.index} width={width} />
            </View>
            <StepControls s={s} note={step.note} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="A" label="live page" />
              <LegendItem color={c.danger} mark="–" label="stale copy, struck out" />
              <LegendItem color={c.textMuted} mark=" " label="empty box: free" />
              <LegendItem color={c.accent} mark="□" label="thick border: written now" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="sg-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'WA = (host writes + copies)/host writes\nhost data in a lifetime\n  = capacity × erase cycles / WA'}
            </T>
            <T variant="small">Flash is written a page at a time but erased a whole block at a time. So a rewrite goes to a fresh page, and a table inside the drive remembers where every page now lives.</T>
            <T variant="small">Copies cost time and wear out the cells. Fewer of them are needed when more space is spare, or when pages that change together sit in the same block.</T>
            <T variant="small">The TRIM command tells the drive which pages belong to deleted files, so it need not copy them.</T>
            <T variant="caption" tone="faint">
              A small model: one place to write, collecting only when no free page is left, always the block with the most stale pages (then the fewest erases, then the lowest number). A rewritten page counts as stale just before its new copy is stored. Real drives also collect in the background and move cold data to even out the wear.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ssdgc" />
      </Stack>
    </Screen>
  );
}
