import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSeg, SEG_OP_NAME, solveSeg, type SegOp, type SegResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; values: string; op: SegOp; l: string; r: string; update: string }[] = [
  { label: 'Range sum', values: '5 8 6 3 2 7 2 6', op: 'sum', l: '2', r: '6', update: '3 = 10' },
  { label: 'Range minimum', values: '5 8 6 3 2 7 2 6', op: 'min', l: '1', r: '4', update: '' },
  { label: 'Uneven length', values: '4 -2 7 1 9 -5 3', op: 'max', l: '1', r: '5', update: '' },
];

const OPS: SegOp[] = ['sum', 'min', 'max'];

export default function SegTreeLab() {
  const { c } = useTheme();
  const [values, setValues] = useState(EXAMPLES[0]!.values);
  const [op, setOp] = useState<SegOp>('sum');
  const [l, setL] = useState('2');
  const [r, setR] = useState('6');
  const [update, setUpdate] = useState('3 = 10');
  const [width, setWidth] = useState(320);
  const parsed = parseSeg(values, op, l, r, update);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SegResult>(() => solveSeg(parseSeg(EXAMPLES[0]!.values, 'sum', '2', '6', '3 = 10').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSeg(parsed.values));
  const res = last;
  const s = useStepper(res.visits.length, JSON.stringify(res.input));
  const shown = new Map(res.visits.slice(0, s.index + 1).map((v) => [v.id, v.kind]));
  const visit = res.visits[s.index]!;
  const node = res.nodes.find((n) => n.id === visit.id)!;
  const note =
    visit.kind === 'used'
      ? `Node [${visit.lo}, ${visit.hi}] lies wholly inside [${res.input.l}, ${res.input.r}]: use its stored ${SEG_OP_NAME[res.input.op]}, ${node.value}, and go no deeper.`
      : visit.kind === 'split'
        ? `Node [${visit.lo}, ${visit.hi}] only partly overlaps [${res.input.l}, ${res.input.r}]: look at its two children.`
        : `Node [${visit.lo}, ${visit.hi}] is outside [${res.input.l}, ${res.input.r}]: skip it.`;
  const depth = Math.max(...res.nodes.map((n) => n.depth));
  const n = res.input.values.length;
  const rowH = 46;
  const pad = 6;
  const unit = (width - 2 * pad) / n;
  const colour = (id: number) => {
    const k = shown.get(id);
    return k === 'used' ? c.accent : k === 'split' ? c.secondary : k === 'skipped' ? c.textFaint : c.cardAlt;
  };

  return (
    <Screen title="Segment tree" subtitle="Range sum, minimum or maximum in O(log n): which nodes a query uses, splits or skips, and what an update changes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={values === e.values && op === e.op && l === e.l && r === e.r && update === e.update}
                  onPress={() => {
                    setValues(e.values);
                    setOp(e.op);
                    setL(e.l);
                    setR(e.r);
                    setUpdate(e.update);
                  }}
                  testID={`st-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Array (up to 16 whole numbers)" value={values} onChangeText={setValues} autoCorrect={false} testID="st-values" />
            <Row wrap gap={space.xs}>
              {OPS.map((o) => (
                <Chip key={o} label={SEG_OP_NAME[o][0]!.toUpperCase() + SEG_OP_NAME[o].slice(1)} selected={op === o} onPress={() => setOp(o)} testID={`st-${o}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="From position" value={l} onChangeText={setL} keyboardType="number-pad" testID="st-l" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="To position" value={r} onChangeText={setR} keyboardType="number-pad" testID="st-r" />
              </View>
            </Row>
            <Input label="Then update (optional): position = new value" value={update} onChangeText={setUpdate} autoCorrect={false} testID="st-update" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="st-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="st-answer" accessibilityLiveRegion="polite">
              {res.summary}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Segment tree with ${res.nodes.length} nodes over ${n} values. ${note}`}>
              <Svg width={width} height={(depth + 1) * rowH}>
                {res.nodes.map((nd) => {
                  const x = pad + nd.lo * unit + 1;
                  const w = (nd.hi - nd.lo + 1) * unit - 2;
                  const y = nd.depth * rowH + 4;
                  const k = shown.get(nd.id);
                  const strong = k === 'used';
                  return (
                    <G key={nd.id}>
                      {nd.depth > 0 ? <Line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y - 8} stroke={c.border} strokeWidth={1} /> : null}
                      <Rect x={x} y={y} width={w} height={rowH - 14} rx={6} fill={colour(nd.id)} fillOpacity={k === 'split' || k === 'skipped' ? 0.32 : 1} stroke={nd.id === visit.id ? c.text : c.border} strokeWidth={nd.id === visit.id ? 2 : 1} />
                      <SvgText x={x + w / 2} y={y + 14} fontSize={12} fontWeight="700" textAnchor="middle" fill={strong ? c.accentText : c.text}>
                        {String(nd.value)}
                      </SvgText>
                      {w > 30 ? (
                        <SvgText x={x + w / 2} y={y + 27} fontSize={9} textAnchor="middle" fill={strong ? c.accentText : c.textMuted}>
                          {nd.lo === nd.hi ? `${nd.lo}` : `${nd.lo}–${nd.hi}`}
                        </SvgText>
                      ) : null}
                    </G>
                  );
                })}
              </Svg>
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Used whole" />
              <LegendItem color={c.secondary} mark="■" label="Split" />
              <LegendItem color={c.textFaint} mark="■" label="Skipped" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        {res.input.update ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">{`After setting position ${res.input.update.index} to ${res.input.update.value}`}</T>
              <T variant="small" testID="st-updated">
                {`${res.updated.length} nodes change, from the leaf up to the root: ${res.updated.map((nd) => `[${nd.lo}, ${nd.hi}] → ${nd.value}`).join(', ')}.`}
              </T>
              <T variant="caption" tone="muted">
                {'Only the nodes on one root-to-leaf path change, so an update also takes O(log n).'}
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each node stores the answer for its range. A query combines a few whole nodes, at most about 2 per level, so it takes O(log n) instead of O(n).'}</T>
            <T variant="small">{'Building the tree takes O(n) and about 2n nodes. Sum, minimum and maximum all work because each can be combined from two halves.'}</T>
            <T variant="caption" tone="faint">
              {'Positions count from 0. Node 1 covers the whole array, and node i has children 2i and 2i + 1, split at the middle. Lazy range updates are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="segtree" />
      </Stack>
    </Screen>
  );
}
