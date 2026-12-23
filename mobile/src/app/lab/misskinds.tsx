import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseMissKinds, solveMissKinds, type MissKind, type MissKindResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Fight for one set', refs: '0 8 0 8 0 8', size: '8', ways: '1' },
  { label: 'Loop too long', refs: '0 1 2 3 4 0 1 2 3 4 0 1 2 3 4', size: '4', ways: '4' },
  { label: 'Same loop, direct mapped', refs: '0 1 2 3 4 0 1 2 3 4 0 1 2 3 4', size: '4', ways: '1' },
  { label: 'All three', refs: '0 2 4 0 1 3 5 7 0 2 0 4', size: '4', ways: '2' },
  { label: 'Two arrays', refs: '0 16 1 17 2 18 3 19 0 16 1 17 2 18 3 19', size: '16', ways: '1' },
];

const MARK: Record<MissKind, string> = { hit: '✓', compulsory: 'N', capacity: 'S', conflict: 'C' };

/** Every reference with its mark, then the cache, and below it the fully associative one. */
function Drawing({ r, step, width }: { r: MissKindResult; step: number; width: number }) {
  const { c } = useTheme();
  const { refs, size, ways } = r.input;
  const now = r.frames[step]!;
  const block = step ? refs[step - 1]! : -1;
  const colour: Record<MissKind, string> = { hit: c.accent, compulsory: c.secondary, capacity: c.warning, conflict: c.danger };
  const per = Math.min(10, refs.length);
  const cw = Math.min(40, width / 10);
  const refRows = Math.ceil(refs.length / per);
  const top = 22 + refRows * 46;
  // Sets side by side when there are many of them, otherwise one row for each set.
  const across = r.setCount >= ways;
  const cols = across ? r.setCount : ways;
  const rows = across ? ways : r.setCount;
  const label = across ? 0 : 38;
  const w = Math.min(44, (width - label - 2) / cols);
  const fw = Math.min(44, (width - 2) / size);
  const gridTop = top + (across ? 34 : 20);
  const fullTop = gridTop + rows * 28 + 32;
  const cell = (x: number, y: number, cwid: number, b: number | undefined, key: string) => (
    <G key={key}>
      <Rect x={x + 1} y={y} width={cwid - 2} height={25} rx={4} fill={b === undefined ? c.card : c.accent} fillOpacity={b === undefined ? 1 : b === block ? 0.34 : 0.12} stroke={b === undefined ? c.textMuted : c.accent} strokeWidth={b === block ? 2.5 : 1} strokeDasharray={b === undefined ? '3 3' : undefined} />
      {b === undefined ? null : (
        <SvgText x={x + cwid / 2} y={y + 17} fontSize={cwid < 26 ? 10 : 12} fontWeight={b === block ? '700' : '400'} textAnchor="middle" fill={c.text}>
          {b}
        </SvgText>
      )}
    </G>
  );
  return (
    <Svg width={width} height={fullTop + 30}>
      <SvgText x={2} y={13} fontSize={12} fontWeight="700" fill={c.text}>
        Blocks used, in order
      </SvgText>
      {refs.map((b, i) => {
        const [x, y] = [(i % per) * cw, 22 + Math.floor(i / per) * 46];
        const done = i < now.done;
        const k = r.kinds[i]!;
        return (
          <G key={i}>
            <Rect x={x + 2} y={y} width={cw - 4} height={40} rx={5} fill={done ? colour[k] : c.card} fillOpacity={done ? 0.18 : 1} stroke={done ? colour[k] : c.textMuted} strokeWidth={i === now.done - 1 ? 3 : 1.2} />
            <SvgText x={x + cw / 2} y={y + 16} fontSize={12} textAnchor="middle" fill={c.text}>
              {b}
            </SvgText>
            <SvgText x={x + cw / 2} y={y + 33} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {done ? MARK[k] : ''}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={2} y={top + 13} fontSize={12} fontWeight="700" fill={c.text}>
        {across ? 'The cache, one column for each set' : 'The cache, one row for each set'}
      </SvgText>
      {across
        ? now.sets.map((_, s) => (
            <SvgText key={s} x={s * w + w / 2} y={top + 29} fontSize={10} textAnchor="middle" fill={c.text}>
              {s}
            </SvgText>
          ))
        : now.sets.map((_, s) => (
            <SvgText key={s} x={2} y={gridTop + s * 28 + 17} fontSize={11} fill={c.text}>
              {`set ${s}`}
            </SvgText>
          ))}
      {now.sets.flatMap((set, s) => Array.from({ length: ways }, (_, k) => (across ? cell(s * w, gridTop + k * 28, w, set[k], `${s}-${k}`) : cell(label + k * w, gridTop + s * 28, w, set[k], `${s}-${k}`))))}
      <SvgText x={2} y={fullTop - 7} fontSize={12} fontWeight="700" fill={c.text}>
        Fully associative, same size (newest use first)
      </SvgText>
      {Array.from({ length: size }, (_, k) => cell(k * fw, fullTop, fw, now.full[k], `f${k}`))}
    </Svg>
  );
}

export default function MissKindsLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseMissKinds(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MissKindResult>(() => solveMissKinds(parseMissKinds(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMissKinds(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;
  const field = (key: 'size' | 'ways', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`mk-${key}`} />
    </View>
  );

  return (
    <Screen title="Three kinds of cache miss" subtitle="New, too much, or in the wrong place: name every miss." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`mk-example-${i}`} />
              ))}
            </Row>
            <Input label="Blocks used, in order" value={f.refs} onChangeText={(refs) => setF({ ...f, refs })} autoCorrect={false} autoCapitalize="none" testID="mk-refs" />
            <Row gap={space.sm}>
              {field('size', 'Blocks in the cache')}
              {field('ways', 'Blocks in a set (ways)')}
            </Row>
            <T variant="caption" tone="faint">
              A block number is the memory address divided by the block size, without the remainder.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${now.done} of ${r.input.refs.length} references done. ${r.kinds.slice(0, now.done).map((k, i) => `${r.input.refs[i]} ${k}`).join(', ')}. The cache holds ${now.sets.map((x, i) => `set ${i}: ${x.length ? x.join(', ') : 'nothing'}`).join('; ')}.`}
            >
              <Drawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="✓" label="hit" />
              <LegendItem color={c.secondary} mark="N" label="compulsory (new block)" />
              <LegendItem color={c.warning} mark="S" label="capacity (size)" />
              <LegendItem color={c.danger} mark="C" label="conflict" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="mk-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'never used before     → compulsory\nfull LRU misses too   → capacity\nfull LRU still has it → conflict'}
            </T>
            <T variant="small">Each kind has its own cure. Larger blocks or prefetching cut compulsory misses, a larger cache cuts capacity misses, and more ways cut conflict misses.</T>
            <T variant="small">Every cure has a price: large blocks can waste space, and larger caches with more ways are slower to search.</T>
            <T variant="small">LRU is not perfect. In a loop just longer than the cache it always throws out the block needed soonest, and a direct-mapped cache can then do better.</T>
            <T variant="caption" tone="faint">
              One cache, reads only, blocks named by number. Capacity is judged against a fully associative cache with LRU, as most textbooks do. With several processors there is a fourth kind, the coherence miss.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="misskinds" />
      </Stack>
    </Screen>
  );
}
