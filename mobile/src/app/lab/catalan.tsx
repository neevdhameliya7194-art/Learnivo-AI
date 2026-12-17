import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseCatalan, solveCatalan, type CatalanKind, type CatalanResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: CatalanKind; n: string; word: string }[] = [
  { label: 'n = 4', kind: 'count', n: '4', word: '' },
  { label: 'n = 6', kind: 'count', n: '6', word: '' },
  { label: '(()())()', kind: 'path', n: '', word: '(()())()' },
  { label: '())(()', kind: 'path', n: '', word: '())(()' },
  { label: '((()', kind: 'path', n: '', word: '((()' },
];

const START = EXAMPLES[0]!;
const keyOf = (v: { kind: CatalanKind; n: number; word: string }) => `${v.kind}|${v.n}|${v.word}`;

/** The ballot table: good paths to each point with i opens (right) and j closes (up), never above the diagonal. */
function BallotGrid({ r, width }: { r: CatalanResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.n;
  if (!r.ballot.length) return null;
  const cell = Math.max(24, Math.min(40, (width - 40) / Math.max(n, 1)));
  const ox = 26;
  const oy = 14;
  const H = cell * n + oy + 30;
  const px = (i: number) => ox + i * cell;
  const py = (j: number) => oy + (n - j) * cell;
  const items = [];
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= i; j++) {
      if (i < n) items.push(<Line key={`h${i}-${j}`} x1={px(i)} y1={py(j)} x2={px(i + 1)} y2={py(j)} stroke={c.accent} strokeWidth={1.5} strokeOpacity={0.6} />);
      if (j < i) items.push(<Line key={`v${i}-${j}`} x1={px(i)} y1={py(j)} x2={px(i)} y2={py(j + 1)} stroke={c.secondary} strokeWidth={1.5} strokeOpacity={0.6} />);
    }
  }
  return (
    <Svg width={Math.max(width, px(n) + 30)} height={H}>
      <Line x1={px(0)} y1={py(0)} x2={px(n)} y2={py(n)} stroke={c.danger} strokeWidth={1} strokeDasharray="4 3" />
      {items}
      {r.ballot.map((row, i) =>
        row.map((v, j) => {
          const corner = i === n && j === n;
          return (
            <G key={`p${i}-${j}`}>
              <Circle cx={px(i)} cy={py(j)} r={corner ? 11 : 9} fill={corner ? c.warning : c.card} fillOpacity={corner ? 0.35 : 1} stroke={corner ? c.warning : c.text} strokeWidth={1} />
              <SvgText x={px(i)} y={py(j) + 3.5} fontSize={v >= 100 ? 7 : 9} textAnchor="middle" fill={c.text}>
                {String(v)}
              </SvgText>
            </G>
          );
        }),
      )}
      <SvgText x={px(0)} y={H - 6} fontSize={10} fill={c.text}>
        {'Right = (  ·  Up = )  ·  start bottom left'}
      </SvgText>
    </Svg>
  );
}

/** A bracket string as a mountain path, with the first dip and the reflected rest. */
function PathPlot({ r, width }: { r: CatalanResult; width: number }) {
  const { c } = useTheme();
  const hs = r.heights;
  const len = hs.length - 1;
  const all = [...hs, ...r.reflected, -1, 1];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const H = 200;
  const pad = 26;
  const sx = (i: number) => pad + (i / Math.max(len, 1)) * (width - pad - 12);
  const sy = (h: number) => 16 + ((hi - h) / Math.max(hi - lo, 1)) * (H - 52);
  const word = r.input.word;
  return (
    <Svg width={width} height={H}>
      <Line x1={pad} y1={sy(0)} x2={width - 10} y2={sy(0)} stroke={c.text} strokeWidth={1} />
      <Line x1={pad} y1={sy(-1)} x2={width - 10} y2={sy(-1)} stroke={c.danger} strokeWidth={1} strokeDasharray="4 3" />
      <SvgText x={pad - 6} y={sy(0) + 3.5} fontSize={10} textAnchor="end" fill={c.text}>0</SvgText>
      <SvgText x={pad - 6} y={sy(-1) + 3.5} fontSize={10} textAnchor="end" fill={c.text}>−1</SvgText>
      {r.reflected.length
        ? r.reflected.slice(r.firstDip).map((h, k) => {
            const i = r.firstDip + k;
            if (i >= len) return null;
            return <Line key={`r${i}`} x1={sx(i)} y1={sy(h)} x2={sx(i + 1)} y2={sy(r.reflected[i + 1]!)} stroke={c.warning} strokeWidth={2} strokeDasharray="5 3" />;
          })
        : null}
      {hs.slice(0, len).map((h, i) => (
        <Line key={`s${i}`} x1={sx(i)} y1={sy(h)} x2={sx(i + 1)} y2={sy(hs[i + 1]!)} stroke={word[i] === '(' ? c.accent : c.secondary} strokeWidth={3} />
      ))}
      {hs.map((h, i) => (
        <Circle key={`d${i}`} cx={sx(i)} cy={sy(h)} r={i === r.firstDip && r.firstDip ? 6 : 2.5} fill={i === r.firstDip && r.firstDip ? c.danger : c.text} />
      ))}
      {word.split('').map((ch, i) => (
        <SvgText key={`c${i}`} x={(sx(i) + sx(i + 1)) / 2} y={H - 8} fontSize={12} textAnchor="middle" fill={c.text}>
          {ch}
        </SvgText>
      ))}
      {r.balanced ? <Rect x={sx(len) - 4} y={sy(0) - 4} width={8} height={8} fill={c.warning} /> : null}
    </Svg>
  );
}

export default function CatalanLab() {
  const { c } = useTheme();
  const [kind, setKind] = useState<CatalanKind>(START.kind);
  const [n, setN] = useState(START.n);
  const [word, setWord] = useState('(()())()');
  const [width, setWidth] = useState(320);
  const parsed = parseCatalan(kind, n, word);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CatalanResult>(() => solveCatalan(parseCatalan(START.kind, START.n, '').values!));
  if (parsed.values && keyOf(parsed.values) !== keyOf(last.input)) setLast(solveCatalan(parsed.values));
  const r = last;

  return (
    <Screen title="Catalan numbers" subtitle="Balanced brackets, binary trees and triangulations all counted by Cₙ: three ways to compute it, the ballot table, and any bracket string as a mountain path." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && (e.kind === 'count' ? n === e.n : word === e.word)}
                  onPress={() => {
                    setKind(e.kind);
                    if (e.kind === 'count') setN(e.n);
                    else setWord(e.word);
                  }}
                  testID={`ct-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Count Cₙ" selected={kind === 'count'} onPress={() => setKind('count')} testID="ct-kind-count" />
              <Chip label="Draw a bracket string" selected={kind === 'path'} onPress={() => setKind('path')} testID="ct-kind-path" />
            </Row>
            {kind === 'count' ? (
              <Input label="n, the number of pairs (0 to 30)" value={n} onChangeText={setN} keyboardType="number-pad" testID="ct-n" />
            ) : (
              <Input label="Brackets, such as (()())" value={word} onChangeText={setWord} autoCapitalize="none" autoCorrect={false} testID="ct-word" />
            )}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ct-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ct-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ct-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.input.kind === 'count' ? 'The ballot table' : 'The mountain path'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                r.input.kind === 'count'
                  ? r.ballot.length
                    ? `Lattice grid for n = ${r.input.n}. Each point holds the number of bracket prefixes with that many opens and closes that never close more than they open. The top right corner holds ${r.ballot[r.input.n]![r.input.n]}.`
                    : `n = ${r.input.n} is too large to draw the table.`
                  : `Mountain path of ${r.input.word.length} steps.${r.firstDip ? ` It first goes below the axis at step ${r.firstDip}; the rest is reflected as a dashed path.` : ''}`
              }
            >
              {r.input.kind === 'count' ? (
                r.ballot.length ? (
                  <BallotGrid r={r} width={width} />
                ) : (
                  <T variant="small" testID="ct-too-big">
                    The table is drawn for n up to 8. Choose a smaller n to see it.
                  </T>
                )
              ) : (
                <PathPlot r={r} width={width} />
              )}
            </View>
            <Row wrap gap={space.md}>
              {r.input.kind === 'count' ? (
                <>
                  <LegendItem color={c.accent} mark="━" label="Add a (" />
                  <LegendItem color={c.secondary} mark="━" label="Add a )" />
                  <LegendItem color={c.danger} mark="┅" label="Diagonal: never cross" />
                  <LegendItem color={c.warning} mark="●" label="Cₙ" />
                </>
              ) : (
                <>
                  <LegendItem color={c.accent} mark="━" label="( step up" />
                  <LegendItem color={c.secondary} mark="━" label=") step down" />
                  <LegendItem color={c.danger} mark="●" label="First dip to −1" />
                  <LegendItem color={c.warning} mark="┅" label="Reflected rest" />
                </>
              )}
            </Row>
            {r.words.length ? (
              <T variant="small" testID="ct-words">
                {`All ${r.words.length}: ${r.words.join('  ')}`}
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {r.input.kind === 'count'
                ? 'Each number is the sum of the one to its left and the one below it. Strings of up to 4 pairs are also listed.'
                : 'A string is balanced when its path never goes below 0 and ends at 0.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Cₙ = C(2n, n) ÷ (n + 1) = C(2n, n) − C(2n, n + 1): 1, 1, 2, 5, 14, 42, 132, 429, 1430, … Segner\'s recurrence Cₙ = Σ CᵢCₙ₋₁₋ᵢ splits a string at the partner of its first (.'}</T>
            <T variant="small">{'Cₙ counts n bracket pairs, binary trees with n nodes, full binary trees with n + 1 leaves, ways to bracket n + 1 factors, triangulations of an (n + 2)-gon and stack push–pop orders of n items. A polygon with m sides has Cₘ₋₂ triangulations.'}</T>
            <T variant="caption" tone="faint">
              {'n from 0 to 30, exact by whole-number arithmetic; bracket strings of up to 24 characters, ( and ) only. The ballot table is drawn for n up to 8.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="catalan" />
      </Stack>
    </Screen>
  );
}
