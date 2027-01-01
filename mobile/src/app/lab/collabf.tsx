import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { collabShow, parseCollab, solveCollab, type CollabResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Five users, Pearson', table: '5 3 4 4 -\n3 1 2 3 3\n4 3 4 3 5\n3 3 1 5 4\n1 5 5 2 1', method: 'pearson', user: '1', item: '5', k: '2' },
  { label: 'Same, cosine', table: '5 3 4 4 -\n3 1 2 3 3\n4 3 4 3 5\n3 3 1 5 4\n1 5 5 2 1', method: 'cosine', user: '1', item: '5', k: '2' },
  { label: 'Movie fans', table: '5 4 - 1 -\n4 5 2 - 1\n- 1 5 4 5\n1 - 4 5 4\n5 5 1 2 -\n2 1 5 - 5', method: 'pearson', user: '1', item: '3', k: '3' },
  { label: 'Too little overlap', table: '4 - 2 -\n- 5 3 1\n4 4 2 5\n3 3 3 2', method: 'pearson', user: '1', item: '4', k: '3' },
];

const METHODS = [
  { id: 'pearson', label: 'Pearson (mean-centred)' },
  { id: 'cosine', label: 'Cosine' },
];

function Grid({ r, width }: { r: CollabResult; width: number }) {
  const { c } = useTheme();
  const rows = r.input.ratings;
  const m = rows[0]!.length;
  const w = Math.max(240, Math.min(width, 460));
  const left = 34;
  const cw = Math.min(48, (w - left - 4) / m);
  const ch = 28;
  const top = 18;
  const used = new Set(r.neighbours.filter((n) => n.used).map((n) => n.user));
  return (
    <Svg width={left + cw * m + 4} height={top + ch * rows.length + 4}>
      <G>
        {Array.from({ length: m }, (_, j) => (
          <SvgText key={`h${j}`} x={left + cw * j + cw / 2} y={12} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
            {`I${j + 1}`}
          </SvgText>
        ))}
        {rows.map((row, u) => {
          const isUser = u === r.input.user;
          const isUsed = used.has(u);
          const tint = isUser ? c.accent : isUsed ? c.secondary : null;
          return (
            <G key={`r${u}`}>
              <SvgText x={4} y={top + ch * u + 18} fontSize={10} fontWeight="700" fill={c.text}>
                {`U${u + 1}`}
              </SvgText>
              {row.map((x, j) => {
                const target = isUser && j === r.input.item;
                return (
                  <G key={`c${u}-${j}`}>
                    <Rect x={left + cw * j + 1} y={top + ch * u + 1} width={cw - 2} height={ch - 2} rx={4} fill={tint ?? c.card} fillOpacity={tint ? 0.18 : 1} stroke={target ? c.accent : j === r.input.item ? c.warning : c.border} strokeWidth={target ? 2.5 : j === r.input.item ? 1.5 : 1} />
                    <SvgText x={left + cw * j + cw / 2} y={top + ch * u + 18} fontSize={12} fontWeight={target ? '700' : '400'} textAnchor="middle" fill={c.text}>
                      {target ? (r.prediction === null ? '?' : collabShow(Number(r.prediction.toFixed(2)))) : x === null ? '–' : collabShow(x)}
                    </SvgText>
                  </G>
                );
              })}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function CollabLab() {
  const { c } = useTheme();
  const [table, setTable] = useState(EXAMPLES[0]!.table);
  const [method, setMethod] = useState(EXAMPLES[0]!.method);
  const [user, setUser] = useState(EXAMPLES[0]!.user);
  const [item, setItem] = useState(EXAMPLES[0]!.item);
  const [k, setK] = useState(EXAMPLES[0]!.k);
  const [width, setWidth] = useState(320);
  const parsed = parseCollab(table, method, user, item, k);
  const e0 = EXAMPLES[0]!;
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CollabResult>(() => solveCollab(parseCollab(e0.table, e0.method, e0.user, e0.item, e0.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCollab(parsed.values));
  const r = last;
  const pearson = r.input.method === 'pearson';

  return (
    <Screen title="Collaborative filtering" subtitle="Recommend by similar users: find who rates like you, then borrow their opinion of the item you have not rated." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={table === e.table && method === e.method && user === e.user && item === e.item && k === e.k}
                  onPress={() => {
                    setTable(e.table);
                    setMethod(e.method);
                    setUser(e.user);
                    setItem(e.item);
                    setK(e.k);
                  }}
                  testID={`clf-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {METHODS.map((x) => (
                <Chip key={x.id} label={x.label} selected={method === x.id} onPress={() => setMethod(x.id)} testID={`clf-method-${x.id}`} />
              ))}
            </Row>
            <Input label="Ratings: one row per user, - for not rated" value={table} onChangeText={setTable} multiline autoCapitalize="none" autoCorrect={false} testID="clf-table" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="User" value={user} onChangeText={setUser} keyboardType="number-pad" testID="clf-user" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Item" value={item} onChangeText={setItem} keyboardType="number-pad" testID="clf-item" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Neighbours k" value={k} onChangeText={setK} keyboardType="number-pad" testID="clf-k" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="clf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="clf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Users who rated the item"
              header={['User', 'Shared', 'Similarity', 'Rating', pearson ? 'Own mean' : '', 'Status'].filter(Boolean)}
              rows={r.neighbours.map((n) => [`U${n.user + 1}`, n.common.length ? n.common.map((j) => `I${j + 1}`).join(' ') : 'none', n.sim === null ? '—' : collabShow(n.sim), collabShow(n.rating), ...(pearson ? [collabShow(n.mean)] : []), n.why])}
              testID="clf-table-out"
            />
            {r.prediction !== null ? (
              <T variant="small" testID="clf-formula">
                {pearson
                  ? `${collabShow(r.means[r.input.user]!)} (U${r.input.user + 1}'s mean) + ${collabShow(r.numerator)} ÷ ${collabShow(r.denominator)} = ${collabShow(r.prediction)}`
                  : `${collabShow(r.numerator)} ÷ ${collabShow(r.denominator)} = ${collabShow(r.prediction)}`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The ratings table</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Table of ${r.input.ratings.length} users and ${r.input.ratings[0]!.length} items. Target: user ${r.input.user + 1}, item ${r.input.item + 1}${r.prediction === null ? ', no prediction' : `, predicted ${collabShow(r.prediction)}`}. Neighbours used: ${r.neighbours.filter((n) => n.used).map((n) => `U${n.user + 1}`).join(', ') || 'none'}.`}
            >
              <Grid r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Target user (cell to predict outlined)" />
              <LegendItem color={c.secondary} mark="■" label="Neighbours used" />
              <LegendItem color={c.warning} mark="□" label="Item column" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'cos(u, v) = Σ r_u·r_v / (‖r_u‖·‖r_v‖)   (shared items)\nPearson = cosine of mean-centred ratings\nCosine:  p = Σ s·r_v,i / Σ s\nPearson: p = μ_u + Σ s·(r_v,i − μ_v) / Σ s'}
            </T>
            <T variant="small">{'Pearson removes each user’s habit of rating high or low, so a strict rater and a generous rater with the same taste come out similar. Cosine on raw ratings treats every positive rating as agreement.'}</T>
            <T variant="caption" tone="faint">{'Here similarity uses only items both users rated (at least 2), and only users with similarity above 0 are used. Real systems also use item-based filtering, significance weighting for small overlaps and matrix factorisation; a brand-new user or item has no ratings to compare (the cold-start problem).'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="collabf" />
      </Stack>
    </Screen>
  );
}
