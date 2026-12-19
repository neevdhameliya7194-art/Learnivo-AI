import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parsePcp, solvePcp, type PcpResult, type PcpTile } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook match', tiles: 'b/ca, a/ab, ca/a, abc/c', depth: '10' },
  { label: 'Binary match', tiles: '1/111, 10111/10, 10/0', depth: '10' },
  { label: 'No match (proved)', tiles: '10/101, 011/11, 101/011', depth: '10' },
  { label: 'Hard instance', tiles: '100/1, 0/100, 1/0', depth: '12' },
  { label: 'No domino can start', tiles: 'a/ba, b/ab', depth: '10' },
];

const CW = 16;

/** The dominoes themselves, top over bottom, with the ones that can start a match marked. */
function TileSet({ tiles, starters }: { tiles: PcpTile[]; starters: number[] }) {
  const { c } = useTheme();
  const widths = tiles.map((t) => Math.max(t.top.length, t.bottom.length) * CW + 16);
  const xs = widths.map((_, i) => 6 + widths.slice(0, i).reduce((a, b) => a + b + 10, 0));
  const total = xs.at(-1)! + widths.at(-1)! + 6;
  return (
    <ScrollView horizontal>
      <Svg width={total} height={104}>
        {tiles.map((t, i) => {
          const start = starters.includes(i + 1);
          const col = start ? c.success : c.secondary;
          return (
            <G key={`tile-${i}`}>
              <Rect x={xs[i]} y={20} width={widths[i]} height={76} rx={8} fill={col} fillOpacity={0.14} stroke={col} strokeWidth={start ? 2.5 : 1.5} />
              <Rect x={xs[i]! + 4} y={57} width={widths[i]! - 8} height={1.5} fill={c.border} />
              <SvgText x={xs[i]! + widths[i]! / 2} y={14} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
                {`${i + 1}${start ? ' ▶' : ''}`}
              </SvgText>
              <SvgText x={xs[i]! + widths[i]! / 2} y={45} fontSize={15} fontFamily="monospace" textAnchor="middle" fill={c.text}>
                {t.top}
              </SvgText>
              <SvgText x={xs[i]! + widths[i]! / 2} y={84} fontSize={15} fontFamily="monospace" textAnchor="middle" fill={c.text}>
                {t.bottom}
              </SvgText>
            </G>
          );
        })}
      </Svg>
    </ScrollView>
  );
}

/** The two rows after k dominoes: each domino's piece outlined, and the overhang highlighted. */
function Rows({ r, k }: { r: PcpResult; k: number }) {
  const { c } = useTheme();
  const used = r.match.slice(0, k);
  const tiles = r.input.tiles;
  const step = r.steps[k - 1]!;
  const n = Math.max(step.top.length, step.bottom.length);
  const w = n * CW + 70;
  const row = (y: number, side: 'top' | 'bottom') => {
    let x = 0;
    const text = side === 'top' ? step.top : step.bottom;
    const ahead = step.ahead === side;
    const overStart = text.length - step.overhang.length;
    return (
      <G>
        <SvgText x={4} y={y + 22} fontSize={11} fill={c.text}>
          {side === 'top' ? 'top' : 'bottom'}
        </SvgText>
        {used.map((num, i) => {
          const piece = side === 'top' ? tiles[num - 1]!.top : tiles[num - 1]!.bottom;
          const x0 = 60 + x * CW;
          x += piece.length;
          const col = i % 2 ? c.secondary : c.accent;
          return (
            <G key={`${side}-${i}`}>
              <Rect x={x0} y={y} width={piece.length * CW} height={32} rx={5} fill={col} fillOpacity={0.16} stroke={col} strokeWidth={i === k - 1 ? 2.5 : 1.2} />
              <SvgText x={x0 + 3} y={y - 3} fontSize={9} fill={c.text}>
                {String(num)}
              </SvgText>
            </G>
          );
        })}
        {text.split('').map((ch, i) => {
          const over = ahead && i >= overStart;
          return (
            <G key={`${side}-ch-${i}`}>
              {over ? <Rect x={60 + i * CW + 1} y={y + 3} width={CW - 2} height={26} fill={c.warning} fillOpacity={0.35} /> : null}
              <SvgText x={60 + i * CW + CW / 2} y={y + 21} fontSize={14} fontFamily="monospace" fontWeight={over ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
                {ch}
              </SvgText>
            </G>
          );
        })}
      </G>
    );
  };
  return (
    <ScrollView horizontal>
      <Svg width={Math.max(w, 280)} height={104}>
        {row(14, 'top')}
        {row(64, 'bottom')}
      </Svg>
    </ScrollView>
  );
}

export default function PcpLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [tiles, setTiles] = useState(e0.tiles);
  const [depth, setDepth] = useState(e0.depth);
  const parsed = parsePcp(tiles, depth);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PcpResult>(() => solvePcp(parsePcp(e0.tiles, e0.depth).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePcp(parsed.values));
  const r = last;
  const st = useStepper(Math.max(1, r.steps.length), JSON.stringify(r.input));
  const k = Math.min(st.index + 1, r.steps.length);

  return (
    <Screen title="Post correspondence problem" subtitle="Line up dominoes so the top row spells the same string as the bottom row. A bounded search finds the shortest match, proves there is none, or admits it does not know." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={tiles === x.tiles && depth === x.depth}
                  onPress={() => {
                    setTiles(x.tiles);
                    setDepth(x.depth);
                  }}
                  testID={`pc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Dominoes as top/bottom, separated by commas (up to 6)" value={tiles} onChangeText={setTiles} autoCapitalize="none" autoCorrect={false} testID="pc-tiles" />
            <Input label="Search up to this many dominoes (1 to 20)" value={depth} onChangeText={setDepth} keyboardType="number-pad" testID="pc-depth" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="pc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="pc-starters">
              {r.starters.length ? `Dominoes that can start (one side begins the other): ${r.starters.join(', ')}.` : 'No domino can start a match.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The dominoes</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Dominoes: ${r.input.tiles.map((t, i) => `${i + 1}, top ${t.top}, bottom ${t.bottom}`).join('; ')}.`}>
              <TileSet tiles={r.input.tiles} starters={r.starters} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.success} mark="▶" label="can start a match" />
              <LegendItem color={c.secondary} mark="#" label="domino number" />
            </Row>
          </Stack>
        </Card>

        {r.steps.length ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Building the match</T>
              <View accessible accessibilityRole="image" accessibilityLabel={`After ${k} dominoes: top ${r.steps[k - 1]!.top}, bottom ${r.steps[k - 1]!.bottom}.`}>
                <Rows r={r} k={k} />
              </View>
              <StepControls s={st} note={`${k}. ${r.steps[k - 1]!.note}`} />
              <Row wrap gap={space.md}>
                <LegendItem color={c.accent} mark="▭" label="one domino's piece (number above)" />
                <LegendItem color={c.warning} mark="ab" label="overhang still to match" />
              </Row>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The search</T>
            <MonoTable
              label="New overhangs found by number of dominoes"
              header={['Dominoes', 'New overhangs']}
              rows={r.frontier.length ? r.frontier.map((f, i) => [String(i + 1), String(f)]) : [['—', 'none searched']]}
              testID="pc-table"
            />
            <T variant="small" testID="pc-explored">
              {`${r.explored} different overhang${r.explored === 1 ? '' : 's'} explored. An overhang is the part of the longer row still waiting for the other row to catch up; two partial matches with the same overhang can be finished in exactly the same ways, so each is kept once.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'PCP is undecidable: no algorithm answers "is there a match?" for every set of dominoes. It is proved by turning any Turing machine run into dominoes, so a match exists exactly when the machine accepts.'}</T>
            <T variant="small">{'A search can still confirm a match when it finds one, and sometimes prove there is none (no domino can start, every top is longer, or every overhang repeats). Otherwise a bounded search can only say "not found yet".'}</T>
            <T variant="small">{'PCP is the usual starting point for proving other problems undecidable, such as ambiguity of context-free grammars.'}</T>
            <T variant="caption" tone="faint">
              {'Breadth-first search, so the match shown is a shortest one, first in domino-number order. It stops at the domino limit or 50,000 overhangs. Some small sets need matches of over 70 dominoes.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pcp" />
      </Stack>
    </Screen>
  );
}
