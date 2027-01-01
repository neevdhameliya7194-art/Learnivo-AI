import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseSuffix, solveSuffix, type SuffixResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'banana', text: 'banana', pattern: 'ana' },
  { label: 'mississippi', text: 'mississippi', pattern: 'issi' },
  { label: 'abracadabra', text: 'abracadabra', pattern: 'abra' },
  { label: 'All the same', text: 'aaaaaaaa', pattern: 'aaa' },
];

/** Every suffix on its own row in the order of this round, with the compared letters filled. */
function Suffixes({ r, step, width }: { r: SuffixResult; step: number; width: number }) {
  const { c } = useTheme();
  const { text } = r.input;
  const n = text.length;
  const round = r.rounds[step]!;
  const done = step === r.rounds.length - 1;
  const left = 74;
  const cell = Math.min(24, (width - left - 4) / n);
  const row = 24;
  return (
    <Svg width={width} height={24 + n * row}>
      <SvgText x={2} y={14} fontSize={12} fontWeight="700" fill={c.text}>
        rank
      </SvgText>
      <SvgText x={38} y={14} fontSize={12} fontWeight="700" fill={c.text}>
        start
      </SvgText>
      <SvgText x={left} y={14} fontSize={12} fontWeight="700" fill={c.text}>
        suffix
      </SvgText>
      {round.order.map((s, k) => {
        const y = 22 + k * row;
        const rank = round.rank[s]!;
        const tied = round.rank.filter((x) => x === rank).length > 1;
        const hit = done && !!r.search?.rows.includes(k);
        return (
          <G key={s}>
            {hit ? <Rect x={0} y={y} width={width} height={row} fill={c.warning} fillOpacity={0.2} /> : null}
            <SvgText x={16} y={y + 16} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`${rank}${tied ? ' =' : ''}`}
            </SvgText>
            <SvgText x={52} y={y + 16} fontSize={13} textAnchor="middle" fill={c.text}>
              {s}
            </SvgText>
            {[...text.slice(s)].map((ch, i) => {
              const used = i < round.letters;
              return (
                <G key={i}>
                  <Rect x={left + i * cell + 1} y={y + 2} width={cell - 2} height={row - 4} rx={4} fill={used ? (tied ? c.danger : c.accent) : c.cardAlt} fillOpacity={used ? 0.25 : 1} stroke={used ? (tied ? c.danger : c.accent) : c.border} strokeWidth={1} />
                  <SvgText x={left + (i + 0.5) * cell} y={y + 16} fontSize={13} textAnchor="middle" fill={c.text}>
                    {ch}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
    </Svg>
  );
}

export default function SuffixArrayLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState({ text: e0.text, pattern: e0.pattern });
  const [width, setWidth] = useState(320);
  const parsed = parseSuffix(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SuffixResult>(() => solveSuffix(parseSuffix(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSuffix(parsed.values));
  const r = last;
  const s = useStepper(r.rounds.length, r.input.text);
  const round = r.rounds[s.index]!;

  return (
    <Screen title="Suffix array" subtitle="Sort every ending of a word once, then find any pattern in it quickly." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={f.text === x.text && f.pattern === x.pattern} onPress={() => setF({ text: x.text, pattern: x.pattern })} testID={`sx-example-${i}`} />
              ))}
            </Row>
            <Input label="Text, up to 16 letters" value={f.text} onChangeText={(text) => setF({ ...f, text })} autoCorrect={false} autoCapitalize="none" testID="sx-text" />
            <Input label="Pattern to find (optional)" value={f.pattern} onChangeText={(pattern) => setF({ ...f, pattern })} autoCorrect={false} autoCapitalize="none" testID="sx-pattern" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Suffixes sorted by their first ${round.letters} letters: ${round.order.map((i) => `${r.input.text.slice(i)} from ${i}, rank ${round.rank[i]}`).join('; ')}.`}
            >
              <Suffixes r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="a" label="compared, place settled" />
              <LegendItem color={c.danger} mark="=" label="compared, still tied" />
              {r.search?.rows.length ? <LegendItem color={c.warning} mark="▬" label="starts with the pattern (last round)" /> : null}
            </Row>
            <StepControls s={s} note={round.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Suffix array and LCP</T>
            <MonoTable label="Rows of the suffix array" header={['row', 'start', 'LCP', 'suffix']} rows={r.sa.map((i, k) => [String(k), String(i), k ? String(r.lcp[k]) : '–', r.input.text.slice(i).padEnd(r.input.text.length, String.fromCharCode(160))])} testID="sx-table" />
            <T variant="caption" tone="faint">
              LCP is the number of letters a suffix shares with the row above it. Positions count from 0.
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="sx-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        {r.search ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Finding “{r.input.pattern}”</T>
              {r.search.probes.map((p, i) => (
                <T key={i} variant="small" testID="sx-probe">
                  {`Look at row ${p.row}, ${r.input.text.slice(p.start)}: ${p.side < 0 ? 'before the pattern, so go down.' : p.side > 0 ? 'after the pattern, so go up.' : 'starts with the pattern; look for an earlier row too.'}`}
                </T>
              ))}
              <T variant="smallStrong" testID="sx-found">
                {r.search.line}
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Suffixes that start with the same pattern stand next to each other, so binary search finds all of them with O(m log n) letter comparisons for a pattern of m letters.</T>
            <T variant="small">Doubling works because the second half of a suffix is itself a suffix, whose rank is already known. There are at most ⌈log₂ n⌉ + 1 rounds, so with ordinary sorting it takes O(n log² n) time, and O(n log n) with radix sort.</T>
            <T variant="small">Kasai’s method fills the LCP array in O(n). A suffix array with LCP can do most of the work of a suffix tree in much less memory.</T>
            <T variant="caption" tone="faint">
              A suffix that ends early comes first, as if the text ended in a $ smaller than every letter. Books that write the $ get one more row at the top, and some count positions from 1. Capital letters are read as small ones.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="suffixarr" />
      </Stack>
    </Screen>
  );
}
