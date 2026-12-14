import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { aprioriSetText, parseApriori, sig4, solveApriori, type AprioriResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const BASKET = 'bread, milk\nbread, diaper, beer, eggs\nmilk, diaper, beer, cola\nbread, milk, diaper, beer\nbread, milk, diaper, cola';
const EXAMPLES: { label: string; tx: string; sup: string; conf: string }[] = [
  { label: 'Market baskets', tx: BASKET, sup: '3', conf: '60' },
  { label: 'Nine transactions, I1–I5', tx: 'I1 I2 I5\nI2 I4\nI2 I3\nI1 I2 I4\nI1 I3\nI2 I3\nI1 I3\nI1 I2 I3 I5\nI1 I2 I3', sup: '2', conf: '70' },
  { label: 'Course choices', tx: 'dsa, os, dbms\ndsa, os\ndsa, cn\nos, dbms\ndsa, os, dbms, cn\ndsa, dbms', sup: '2', conf: '75' },
];

/** The candidates of every level as boxes: frequent, counted but infrequent, or pruned without counting. */
function Lattice({ r, width }: { r: AprioriResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 520));
  const boxH = 30;
  const gap = 6;
  const label = 28;
  type Placed = { x: number; y: number; bw: number; text: string; count: string; state: string };
  const placed: Placed[] = [];
  const bands: { y: number; k: number }[] = [];
  let y = 4;
  for (const l of r.levels) {
    bands.push({ y, k: l.k });
    const texts = l.candidates.map((cd) => cd.items.join(' '));
    const bw = Math.min(w - label - 4, Math.max(44, Math.max(...texts.map((t) => t.length)) * 6.4 + 14));
    const perRow = Math.max(1, Math.floor((w - label + gap) / (bw + gap)));
    l.candidates.forEach((cd, i) => {
      const col = i % perRow;
      const row = Math.floor(i / perRow);
      placed.push({ x: label + col * (bw + gap), y: y + row * (boxH + gap), bw, text: texts[i]!, count: cd.count === null ? 'pruned' : `count ${cd.count}`, state: cd.state });
    });
    y += Math.ceil(l.candidates.length / perRow) * (boxH + gap) + 10;
  }
  const h = y;
  const colour = (s: string) => (s === 'frequent' ? c.accent : s === 'infrequent' ? c.danger : c.textMuted);
  return (
    <Svg width={w} height={h}>
      <G>
        {bands.map((b, i) => (
          <G key={b.k}>
            {i > 0 ? <Line x1={0} y1={b.y - 6} x2={w} y2={b.y - 6} stroke={c.border} strokeWidth={1} /> : null}
            <SvgText x={2} y={b.y + 19} fontSize={11} fontWeight="bold" fill={c.text}>
              {`C${b.k}`}
            </SvgText>
          </G>
        ))}
        {placed.map((p, i) => (
          <G key={i}>
            <Rect x={p.x} y={p.y} width={p.bw} height={boxH} rx={6} fill={colour(p.state)} fillOpacity={p.state === 'pruned' ? 0 : 0.18} stroke={colour(p.state)} strokeWidth={1.5} strokeDasharray={p.state === 'pruned' ? '4 3' : undefined} />
            <SvgText x={p.x + p.bw / 2} y={p.y + 13} fontSize={10} fontWeight="bold" fill={c.text} textAnchor="middle">
              {p.text}
            </SvgText>
            <SvgText x={p.x + p.bw / 2} y={p.y + 25} fontSize={9} fill={c.text} textAnchor="middle">
              {p.count}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function AprioriLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [tx, setTx] = useState(e0.tx);
  const [sup, setSup] = useState(e0.sup);
  const [conf, setConf] = useState(e0.conf);
  const [width, setWidth] = useState(320);
  const parsed = parseApriori(tx, sup, conf);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AprioriResult>(() => solveApriori(parseApriori(e0.tx, e0.sup, e0.conf).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveApriori(parsed.values));
  const r = last;
  const shown = r.rules.slice(0, 20);
  const counted = r.levels.reduce((s, l) => s + l.candidates.filter((cd) => cd.state !== 'pruned').length, 0);
  const pruned = r.levels.reduce((s, l) => s + l.candidates.filter((cd) => cd.state === 'pruned').length, 0);

  return (
    <Screen title="Apriori association rules" subtitle="Frequent itemsets level by level (join, prune, count), then every rule X → Y with its support, confidence and lift." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={tx === e.tx && sup === e.sup && conf === e.conf}
                  onPress={() => {
                    setTx(e.tx);
                    setSup(e.sup);
                    setConf(e.conf);
                  }}
                  testID={`apr-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Transactions: one per line, items separated by commas or spaces" value={tx} onChangeText={setTx} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 120 }} testID="apr-tx" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Minimum support count" value={sup} onChangeText={setSup} keyboardType="number-pad" testID="apr-sup" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Minimum confidence (%)" value={conf} onChangeText={setConf} keyboardType="decimal-pad" testID="apr-conf" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="apr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Item names are not case-sensitive and a repeated item in one transaction counts once. Up to 15 transactions and 8 different items.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="apr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Candidate itemsets by size. ${r.levels.map((l) => `Size ${l.k}: ${l.candidates.map((cd) => `${cd.items.join(' ')} ${cd.state}${cd.count === null ? '' : ` count ${cd.count}`}`).join(', ')}`).join('. ')}.`}
            >
              <Lattice r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Frequent" />
              <LegendItem color={c.danger} mark="■" label="Counted, too rare" />
              <LegendItem color={c.textMuted} mark="┅" label="Pruned, never counted" />
            </Row>
            <T variant="small" testID="apr-saving">
              {`${counted} candidates were counted and ${pruned} were pruned without a pass over the data.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Level by level</T>
            {r.levels.map((l) => (
              <T variant="small" key={l.k} testID={`apr-level-${l.k}`}>
                {`C${l.k}: ${l.candidates
                  .map((cd) => (cd.state === 'pruned' ? `${aprioriSetText(cd.items)} pruned (${aprioriSetText(cd.badSubset!)} is not frequent)` : `${aprioriSetText(cd.items)} ${cd.count}`))
                  .join('; ')}. L${l.k}: ${l.frequent.length ? l.frequent.map(aprioriSetText).join(', ') : 'none'}.`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Rules</T>
            {r.rules.length ? (
              <MonoTable
                label="Association rules"
                header={['Rule', 'Support', 'Confidence', 'Lift', `≥ ${sig4(r.input.minConfidence)} %`]}
                rows={shown.map((x) => [`${x.from.join(' ')} → ${x.to.join(' ')}`, `${x.supportCount}/${r.n}`, `${sig4(x.confidence * 100)} %`, sig4(x.lift), x.strong ? 'yes' : 'no'])}
                testID="apr-rules"
              />
            ) : (
              <T variant="small" tone="muted">
                {'No frequent itemset has 2 or more items, so there are no rules. Lower the minimum support to find some.'}
              </T>
            )}
            {r.rules.length > shown.length ? <T variant="caption" tone="faint">{`Showing the top ${shown.length} of ${r.rules.length} rules.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Apriori property: every subset of a frequent itemset is frequent, so a candidate with one infrequent subset is dropped before counting.'}</T>
            <T variant="small">{'Confidence(X → Y) = support(X ∪ Y) ÷ support(X). Lift = confidence ÷ support(Y): above 1 means X and Y appear together more often than chance, below 1 less often.'}</T>
            <T variant="small">{'A rule and its reverse have the same support and lift but usually different confidence.'}</T>
            <T variant="caption" tone="faint">
              {'Small teaching data only (15 transactions, 8 items). Real data sets use the same idea with hash trees or FP-growth to count faster. Association is not causation.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="apriori" />
      </Stack>
    </Screen>
  );
}
