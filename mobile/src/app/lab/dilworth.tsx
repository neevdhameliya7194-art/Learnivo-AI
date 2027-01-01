import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseDilworth, solveDilworth, type DilworthResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Numbers 1 to 12', text: '1 2 3 4 5 6 7 8 9 10 11 12' },
  { label: 'Divisors of 30', text: '1 2 3 5 6 10 15 30' },
  { label: 'Tasks', text: 'plan<wall plan<wire wall<roof wall<door wire<lamp roof<lamp roof<open door<open lamp<open' },
  { label: 'Two rows', text: 'a<c b<c b<d c<e d<e d<f' },
];

interface Pt {
  x: number;
  y: number;
}

/** Distance from a point to the quadratic curve a–q–b, by sampling. */
function clearance(p: Pt, a: Pt, q: Pt, b: Pt): number {
  let best = Infinity;
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = (1 - t) ** 2 * a.x + 2 * t * (1 - t) * q.x + t * t * b.x;
    const y = (1 - t) ** 2 * a.y + 2 * t * (1 - t) * q.y + t * t * b.y;
    best = Math.min(best, Math.hypot(x - p.x, y - p.y));
  }
  return best;
}

/** Each chain is a column and each level a row, so chains stand upright and levels lie flat. */
function Hasse({ r, view, width }: { r: DilworthResult; view: 'chains' | 'levels'; width: number }) {
  const { c } = useTheme();
  const names = r.input.names;
  const half = Math.max(...names.map((n) => n.length)) * 3.4 + 7;
  const cols = r.chains.length;
  const w = Math.max(width, cols * (half * 2 + 12) + 20);
  const row = 58;
  const h = r.levels.length * row + 10;
  const step = (w - 20) / cols;
  const pts: Pt[] = names.map((_, i) => {
    const col = r.chains.findIndex((x) => x.includes(i));
    const lev = r.levels.findIndex((x) => x.includes(i));
    return { x: 10 + step * (col + 0.5), y: h - 10 - row * (lev + 0.5) };
  });
  const link = (i: number, j: number) => {
    const [a, b] = [pts[i]!, pts[j]!];
    // Bend an edge that would otherwise run through another item.
    let q = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    let best = -1;
    for (const bend of [0, 30, -30, 60, -60]) {
      const t = { x: (a.x + b.x) / 2 + bend, y: (a.y + b.y) / 2 };
      const room = Math.min(...pts.map((p, k) => (k === i || k === j ? 99 : clearance(p, a, t, b))), 18);
      if (room > best + 0.5) [best, q] = [room, t];
    }
    return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${q.x.toFixed(1)} ${q.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  };
  return (
    <Svg width={w} height={h}>
      <G>
        {view === 'levels' ? r.levels.map((_, k) => <Rect key={k} x={2} y={h - 10 - row * (k + 1) + 11} width={w - 4} height={row - 22} rx={8} fill={c.secondary} fillOpacity={0.14} stroke={c.secondary} strokeOpacity={0.6} />) : null}
        {r.covers.map(([i, j]) => (
          <Path key={`${i}-${j}`} d={link(i, j)} stroke={c.textMuted} strokeWidth={1.2} fill="none" />
        ))}
        {view === 'chains' ? r.chains.flatMap((ch) => ch.slice(1).map((j, k) => <Path key={`c${j}`} d={link(ch[k]!, j)} stroke={c.accent} strokeWidth={5} strokeOpacity={0.55} fill="none" />)) : r.longest.slice(1).map((j, k) => <Path key={`l${j}`} d={link(r.longest[k]!, j)} stroke={c.warning} strokeWidth={4} strokeOpacity={0.7} fill="none" />)}
        {names.map((n, i) => {
          const on = view === 'chains' ? r.antichain.includes(i) : r.longest.includes(i);
          return (
            <G key={n}>
              <Rect x={pts[i]!.x - half} y={pts[i]!.y - 12} width={half * 2} height={24} rx={12} fill={c.card} stroke={on ? c.warning : c.textMuted} strokeWidth={on ? 2.8 : 1.2} />
              <SvgText x={pts[i]!.x} y={pts[i]!.y + 4} fontSize={11} fontWeight={on ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {n}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function DilworthLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [view, setView] = useState<'chains' | 'levels'>('chains');
  const [width, setWidth] = useState(320);
  const parsed = parseDilworth(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DilworthResult>(() => solveDilworth(parseDilworth(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDilworth(parsed.values));
  const r = last;
  const nm = (xs: number[], sep = ', ') => xs.map((i) => r.input.names[i]!).join(sep);

  return (
    <Screen title="Chains and antichains: Dilworth’s theorem" subtitle="In a chain every two items are in order; in an antichain no two are. The largest of one kind matches the fewest of the other." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={text === ex.text} onPress={() => setText(ex.text)} testID={`dw-example-${i}`} />
              ))}
            </Row>
            <Input label="Numbers (ordered by “divides”) or relations such as a<b b<c" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="dw-items" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row wrap gap={space.xs}>
              <Chip label="Fewest chains" selected={view === 'chains'} onPress={() => setView('chains')} testID="dw-chains" />
              <Chip label="Fewest antichains" selected={view === 'levels'} onPress={() => setView('levels')} testID="dw-levels" />
            </Row>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              <ScrollView horizontal tabIndex={0} accessibilityLabel="Hasse diagram. Scroll sideways if it is wider than the screen.">
                <View accessible accessibilityRole="image" accessibilityLabel={`Hasse diagram with ${r.input.names.length} items on ${r.levels.length} levels. ${view === 'chains' ? `Chains: ${r.chains.map((x) => nm(x, ' < ')).join('; ')}. Largest antichain: ${nm(r.antichain)}.` : `Levels from the bottom: ${r.levels.map((x) => nm(x)).join('; ')}. Longest chain: ${nm(r.longest, ' < ')}.`}`}>
                  <Hasse r={r} view={view} width={width} />
                </View>
              </ScrollView>
            </View>
            <Row wrap gap={space.sm}>
              {view === 'chains' ? <LegendItem color={c.accent} mark="┃" label="Chains that cover everything" /> : <LegendItem color={c.secondary} mark="■" label="Levels: each is an antichain" />}
              <LegendItem color={c.warning} mark="○" label={view === 'chains' ? 'A largest antichain' : 'A longest chain'} />
              <LegendItem color={c.textMuted} mark="—" label="Directly below" />
            </Row>
            <T variant="small" testID="dw-why">
              {view === 'chains'
                ? `Two items of an antichain can never share a chain, so ${r.antichain.length} incomparable item${r.antichain.length === 1 ? ' needs' : 's need'} at least ${r.antichain.length} chain${r.antichain.length === 1 ? '' : 's'}. Dilworth’s theorem says that many is always enough.`
                : `Two items of a chain can never share an antichain, so a chain of ${r.longest.length} needs at least ${r.longest.length} antichain${r.longest.length === 1 ? '' : 's'}. Mirsky’s theorem says that many is always enough: take the levels.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The two covers</T>
            <MonoTable label="Fewest chains" header={['Chain', 'Items']} rows={r.chains.map((x, i) => [String(i + 1), nm(x, ' < ')])} testID="dw-chain-table" />
            <MonoTable label="Fewest antichains, by level" header={['Level', 'Items']} rows={r.levels.map((x, i) => [String(i + 1), nm(x)])} testID="dw-level-table" />
            <T variant="small" testID="dw-pairs">{`${r.incomparable} pair${r.incomparable === 1 ? ' of items is' : 's of items are'} incomparable.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Dilworth (1950): the largest antichain has as many items as the fewest chains that cover the order. Mirsky (1971): the longest chain has as many items as the fewest antichains that cover it.'}</T>
            <T variant="small">{'Read the order as tasks with prerequisites. The longest chain is the least number of rounds, however many people help; the largest antichain is the most tasks that could ever run side by side.'}</T>
            <T variant="small">{'A useful result: any order of more than r × s items has a chain of more than r items or an antichain of more than s.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 14 items. The fewest chains come from a bipartite matching of each item with the next one up its chain, and the antichain from the matching by König’s theorem. There can be several largest antichains and several covers; one of each is shown. A chain may skip items that lie between two of its members.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dilworth" />
      </Stack>
    </Screen>
  );
}
