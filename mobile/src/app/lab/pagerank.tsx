import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parsePageRank, showPageRank, solvePageRank, type PageRankResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; links: string; d: string };
const EXAMPLES: Ex[] = [
  { label: 'Classic three pages', links: 'A→B, A→C, B→C, C→A', d: '0.85' },
  { label: 'Dangling page', links: 'A→B, A→C, B→C, D→A, D→C', d: '0.85' },
  { label: 'Hub and spokes', links: 'A→H, B→H, C→H, D→H, H→A, H→B', d: '0.85' },
];

/** The web of pages on a circle; each page's area grows with its rank at the chosen iteration. */
function Web({ r, ranks, width }: { r: PageRankResult; ranks: number[]; width: number }) {
  const { c } = useTheme();
  const { pages, links } = r.input;
  const n = pages.length;
  const h = Math.min(300, Math.max(220, width * 0.75));
  const cx = width / 2;
  const cy = h / 2;
  const ring = Math.min(width, h) / 2 - 42;
  const pos = pages.map((_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [cx + ring * Math.cos(a), cy + ring * Math.sin(a)] as const;
  });
  const size = (v: number) => 12 + 26 * Math.sqrt(v);
  const top = r.order[0]!;
  const has = (a: number, b: number) => links.some(([x, y]) => x === a && y === b);
  return (
    <Svg width={width} height={h}>
      <G>
        {links.map(([a, b]) => {
          const [x1, y1] = pos[a]!;
          const [x2, y2] = pos[b]!;
          const len = Math.hypot(x2 - x1, y2 - y1) || 1;
          const ux = (x2 - x1) / len;
          const uy = (y2 - y1) / len;
          // Two-way links are drawn side by side.
          const off = has(b, a) ? 4 : 0;
          const ox = -uy * off;
          const oy = ux * off;
          const sx = x1 + ux * size(ranks[a]!) + ox;
          const sy = y1 + uy * size(ranks[a]!) + oy;
          const ex = x2 - ux * (size(ranks[b]!) + 2) + ox;
          const ey = y2 - uy * (size(ranks[b]!) + 2) + oy;
          const head = `${ex},${ey} ${ex - ux * 9 - uy * 4},${ey - uy * 9 + ux * 4} ${ex - ux * 9 + uy * 4},${ey - uy * 9 - ux * 4}`;
          return (
            <G key={`${a}-${b}`}>
              <Line x1={sx} y1={sy} x2={ex - ux * 6} y2={ey - uy * 6} stroke={c.text} strokeWidth={1.3} strokeOpacity={0.7} />
              <Polygon points={head} fill={c.text} fillOpacity={0.8} />
            </G>
          );
        })}
      </G>
      {pages.map((name, i) => {
        const [x, y] = pos[i]!;
        const rad = size(ranks[i]!);
        const below = y >= cy;
        return (
          <G key={name}>
            <Circle cx={x} cy={y} r={rad} fill={i === top ? c.accent : c.secondary} fillOpacity={i === top ? 0.3 : 0.2} stroke={i === top ? c.accent : c.secondary} strokeWidth={2} />
            <SvgText x={x} y={y + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {name}
            </SvgText>
            <SvgText x={x} y={below ? y + rad + 13 : y - rad - 5} fontSize={10} textAnchor="middle" fill={c.text}>
              {showPageRank(ranks[i]!)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function PageRankLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parsePageRank(v.links, v.d);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PageRankResult>(() => solvePageRank(parsePageRank(e0.links, e0.d).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePageRank(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[Math.min(s.index, r.steps.length - 1)]!;
  const isLast = step.k === r.iterations;
  const note =
    step.k === 0
      ? `Start: every page has 1/${r.input.pages.length} = ${showPageRank(1 / r.input.pages.length)}.`
      : `Iteration ${step.k}${isLast ? ' (converged)' : ''}: ${r.input.pages.map((p, i) => `${p} ${showPageRank(step.ranks[i]!)}`).join(', ')}. Largest change ${showPageRank(step.change)}.`;

  return (
    <Screen title="PageRank" subtitle="Rank the pages of a small web by power iteration with a damping factor, see how dangling pages are handled, and watch the ranks settle." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={v.links === e.links && v.d === e.d} onPress={() => setV(e)} testID={`pr-example-${i}`} />
              ))}
            </Row>
            <Input label="Links (A→B or A->B, separated by commas)" value={v.links} onChangeText={(t) => setV((o) => ({ ...o, links: t }))} autoCapitalize="characters" testID="pr-links" />
            <View style={{ maxWidth: 220 }}>
              <Input label="Damping factor d" value={v.d} onChangeText={(t) => setV((o) => ({ ...o, d: t }))} keyboardType="decimal-pad" testID="pr-d" />
            </View>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="pr-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The web, iteration by iteration</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.pages.length} pages with ${r.input.links.length} links: ${r.input.links.map(([a, b]) => `${r.input.pages[a]} to ${r.input.pages[b]}`).join(', ')}. ${note}`}
            >
              <Web r={r} ranks={step.ranks} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Highest final rank" />
              <LegendItem color={c.secondary} mark="●" label="Other pages (area grows with rank)" />
              <LegendItem color={c.text} mark="→" label="Link" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'PR(p) = (1 − d)/N + d × Σ PR(q)/L(q): a page is important when important pages link to it, and a link counts for less when its page links to many others. d (usually 0.85) is the chance a surfer follows a link rather than jumping to a random page.'}</T>
            <T variant="small">{'The ranks are the steady state of a Markov chain, the dominant eigenvector of the Google matrix, so power iteration always settles when d < 1. Some books write (1 − d) + d × Σ, which only multiplies every rank by N.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 8 pages and 40 links. Self-links and repeated links are not allowed, and a dangling page shares its rank equally with all pages (books that drop dangling pages instead get ranks that add up to less than 1).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pagerank" />
      </Stack>
    </Screen>
  );
}
