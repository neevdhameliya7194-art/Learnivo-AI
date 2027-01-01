import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseVipt, solveVipt, VIPT_EXAMPLES, type ViptResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { cache: string; ways: string; line: string; page: string; va1: string; va2: string };
const hex = (n: number) => `0x${n.toString(16).toUpperCase()}`;

/** The low address bits of both names: line offset, index, and where the page offset ends. */
function Bits({ r, width }: { r: ViptResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const count = Math.max(r.pageBits, r.lineBits + r.indexBits) + 2;
  const box = (w - 8) / count;
  const X = (bit: number) => w - 4 - (bit + 1) * box;
  const kind = (b: number) => (b < r.lineBits ? 'line' : b >= r.lineBits + r.indexBits ? 'above' : b < r.pageBits ? 'safe' : 'risk');
  const fill = { line: c.textMuted, above: c.card, safe: c.accent, risk: c.danger };
  const size = Math.min(12, box * 0.75);
  const lineOf = (value: number, y: number) =>
    Array.from({ length: count }, (_, b) => (
      <G key={b}>
        <Rect x={X(b)} y={y} width={box} height={26} fill={fill[kind(b)]} fillOpacity={kind(b) === 'above' ? 0 : 0.18} stroke={kind(b) === 'above' ? c.textMuted : fill[kind(b)]} strokeWidth={kind(b) === 'risk' ? 2 : 1} />
        <SvgText x={X(b) + box / 2} y={y + 18} fontSize={size + 1} fontWeight="700" textAnchor="middle" fill={c.text}>
          {String(Math.floor(value / 2 ** b) % 2)}
        </SvgText>
      </G>
    ));
  const edge = X(r.pageBits - 1);
  return (
    <Svg width={w} height={134}>
      <G>
        {Array.from({ length: count }, (_, b) =>
          b % 2 === 0 ? (
            <SvgText key={b} x={X(b) + box / 2} y={12} fontSize={Math.max(10, size)} textAnchor="middle" fill={c.textMuted}>
              {String(b)}
            </SvgText>
          ) : null,
        )}
        {lineOf(r.input.va1, 20)}
        {lineOf(r.input.va2, 56)}
        <Line x1={edge} x2={edge} y1={16} y2={104} stroke={c.warning} strokeWidth={3} />
        <SvgText x={w - 4} y={118} fontSize={12} textAnchor="end" fill={c.text}>
          page offset: never changes
        </SvgText>
        <Line x1={edge} x2={w - 4} y1={102} y2={102} stroke={c.warning} strokeWidth={2} />
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ cache: e.cache, ways: e.ways, line: e.line, page: e.page, va1: e.va1, va2: e.va2 });
const START = pickFields(VIPT_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseVipt(f.cache, f.ways, f.line, f.page, f.va1, f.va2);
  return v.values ? { r: solveVipt(v.values) } : { error: v.error };
};
const INPUTS: { key: keyof Fields; label: string; pad?: boolean }[] = [
  { key: 'cache', label: 'Cache size, KB', pad: true },
  { key: 'ways', label: 'Ways', pad: true },
  { key: 'line', label: 'Line, bytes', pad: true },
  { key: 'page', label: 'Page, KB', pad: true },
  { key: 'va1', label: 'First address, hex' },
  { key: 'va2', label: 'Second address, hex' },
];

export default function ViptLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ViptResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { cacheKB, ways, line, pageKB, va1, va2 } = r.input;
  const same = r.set1 === r.set2;

  return (
    <Screen title="VIPT cache: indexing before translation" subtitle="A fast cache picks its set with the virtual address, before the TLB is done. That only works if the index bits cannot change." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {VIPT_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`vp-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType={x.pad ? 'number-pad' : 'default'} autoCapitalize="characters" autoCorrect={false} testID={`vp-${x.key}`} />
                </View>
              ))}
            </Row>
            <T variant="caption" tone="muted">
              Both addresses are names for the same byte of memory, as when two programs share a page.
            </T>
            {now.error ? (
              <T variant="small" tone="danger" testID="vp-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="vp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Low bits of ${hex(va1)} and ${hex(va2)}. Bits 0 to ${r.lineBits - 1} pick the byte, the next ${r.indexBits} pick the set, and the page offset ends after bit ${r.pageBits - 1}.`}
              style={{ alignItems: 'center' }}
            >
              <Bits r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="□" label="byte in the line" />
              <LegendItem color={c.accent} mark="□" label="index bit, safe" />
              <LegendItem color={c.danger} mark="□" label="index bit that can change (thick)" />
              <LegendItem color={c.warning} mark="|" label="end of the page offset" />
            </Row>
            <T variant="small" testID="vp-sets">
              {same ? `Both addresses lead to set ${r.set1}. The physical tag then finds the one copy.` : `${hex(va1)} leads to set ${r.set1}, but ${hex(va2)} leads to set ${r.set2}. The cache can hold two copies of the same line, and a write to one leaves the other out of date.`}
            </T>
            {same && r.riskBits ? <T variant="small" testID="vp-lucky">{'These two happen to agree in the bits at risk. Other addresses for this byte may not.'}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <T variant="small" testID="vp-split">{`1. Sets: ${cacheKB} KB ÷ (${ways} × ${line} bytes) = ${r.sets}. That takes ${r.indexBits} index bits, above ${r.lineBits} bits for the byte in the line.`}</T>
            <T variant="small" testID="vp-page">{`2. A ${pageKB} KB page has ${r.pageBits} offset bits. ${r.lineBits} + ${r.indexBits} = ${r.lineBits + r.indexBits}, which is ${r.riskBits ? `${r.riskBits} too many` : 'not more than that'}.`}</T>
            <T variant="small" testID="vp-way">{`3. The same in one step: one way holds ${cacheKB} ÷ ${ways} = ${r.waySizeKB} KB and must not be larger than a ${pageKB} KB page.`}</T>
            <T variant="small" testID="vp-fix">{`4. ${cacheKB} KB is safe with ${r.safeWays} way${r.safeWays === 1 ? '' : 's'} or more. With ${ways} way${ways === 1 ? '' : 's'} the largest safe size is ${r.safeKB} KB.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'safe if  cache size ÷ ways ≤ page size'}
            </T>
            <T variant="small">{'Set lookup and translation run at the same time, so a hit costs no extra cycle. This is why a 32 KB first-level cache with 4 KB pages has 8 ways.'}</T>
            <T variant="small">{'Two virtual names of one physical line are called synonyms. If they can land in different sets, the system needs a cure: more ways, larger pages, page colouring (the operating system makes the risky bits agree), or a check of the other sets on a miss.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: sizes are powers of two, one page size at a time, and the index is a plain piece of the address. Some large caches mix (hash) the bits instead.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="viptcache" />
      </Stack>
    </Screen>
  );
}
