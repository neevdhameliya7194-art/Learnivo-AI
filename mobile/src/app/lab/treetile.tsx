import { useState } from 'react';
import { ScrollView } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { TREETILE_EXAMPLES, TREETILE_SET, treeTileText, parseTreeTile, solveTreeTile, type TreeTileId, type TreeTileNode, type TreeTilePlan, type TreeTileFields, type TreeTileResult } from '@learnivo/shared';
import { StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const CELL = 46;
const RISE = 54;

/** Where each node is drawn: columns in reading order, rows by depth. */
function layout(tree: TreeTileNode) {
  const spots: { n: TreeTileNode; x: number; y: number; up: number }[] = [];
  let col = 0;
  const go = (n: TreeTileNode, depth: number, up: number): number => {
    const at = spots.push({ n, x: 0, y: depth * RISE + 22, up }) - 1;
    if (n.kind === 'op') {
      const l = go(n.left, depth + 1, at);
      const r = go(n.right, depth + 1, at);
      spots[at]!.x = (l + r) / 2;
    } else if (n.kind === 'mem') spots[at]!.x = go(n.at, depth + 1, at);
    else spots[at]!.x = col++ * CELL + CELL / 2 + 4;
    return spots[at]!.x;
  };
  go(tree, 0, -1);
  return { spots, width: col * CELL + 8, height: Math.max(...spots.map((s) => s.y)) + 24 };
}

/** The tree; nodes of one tile share a colour, a number and thick edges. */
function Tree({ tree, plan, mark }: { tree: TreeTileNode; plan: TreeTilePlan; mark: number }) {
  const { c } = useTheme();
  const { spots, width, height } = layout(tree);
  const tones = [c.accent, c.secondary, c.warning, c.danger];
  const owner = new Map(plan.tiles.flatMap((q, i) => q.covers.map((id) => [id, i] as const)));
  const tone = (i: number | undefined) => (i === undefined ? c.textMuted : tones[i % tones.length]!);
  return (
    <Svg width={width} height={height}>
      <G>
        {spots.map((s) => {
          if (s.up < 0) return null;
          const p = spots[s.up]!;
          const same = owner.get(s.n.id) !== undefined && owner.get(s.n.id) === owner.get(p.n.id);
          return <Line key={s.n.id} x1={p.x} y1={p.y} x2={s.x} y2={s.y} stroke={same ? tone(owner.get(s.n.id)) : c.textMuted} strokeWidth={same ? 9 : 1.5} strokeOpacity={same ? 0.45 : 1} />;
        })}
        {spots.map(({ n, x, y }) => {
          const i = owner.get(n.id);
          return (
            <G key={n.id}>
              <Circle cx={x} cy={y} r={16} fill={c.card} />
              <Circle cx={x} cy={y} r={16} fill={tone(i)} fillOpacity={i === undefined ? 0.05 : 0.22} stroke={n.id === mark ? c.text : tone(i)} strokeWidth={n.id === mark ? 3.5 : 1.8} strokeDasharray={i === undefined ? '3 3' : undefined} />
              <SvgText x={x} y={y + 4.5} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
                {n.kind === 'reg' ? n.name : n.kind === 'const' ? n.value : n.kind === 'mem' ? 'M' : n.op}
              </SvgText>
              {i === undefined ? null : (
                <SvgText x={x + 15} y={y - 11} fontSize={11} fontWeight="700" fill={c.text}>
                  {i + 1}
                </SvgText>
              )}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const PLANS = [
  { id: 'best', label: 'Cheapest' },
  { id: 'munch', label: 'Maximal munch' },
  { id: 'simple', label: 'One each' },
] as const;
const EXTRA: TreeTileId[] = TREETILE_SET.filter((q) => q.extra).map((q) => q.id);

const START = TREETILE_EXAMPLES[0]!.fields;

export default function TreeTileLab() {
  const [t, setT] = useState<TreeTileFields>(START);
  const parsed = parseTreeTile(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TreeTileResult>(() => solveTreeTile(parseTreeTile(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTreeTile(parsed.values));
  const r = last;
  const [view, setView] = useState<(typeof PLANS)[number]['id']>('best');
  const plan = r[view];
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;

  return (
    <Screen title="Instruction selection" subtitle="Cover the expression tree with instructions, as cheaply as possible." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {TREETILE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`ttl-example-${i}`} />
              ))}
            </Row>
            <Input label="Expression: + - * ( ) and M[ ] for memory" value={t.expr} onChangeText={(expr) => setT({ ...t, expr })} autoCorrect={false} autoCapitalize="none" testID="ttl-expr" />
            <T variant="small" tone="muted">
              {'Instructions of the machine. Tap one to take it away or give it back:'}
            </T>
            <Row wrap gap={space.xs}>
              {EXTRA.map((id) => (
                <Chip key={id} label={TREETILE_SET.find((q) => q.id === id)!.name} selected={!t.off.includes(id)} onPress={() => setT({ ...t, off: EXTRA.filter((q) => t.off.includes(q) !== (q === id)) })} testID={`ttl-tile-${id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ttl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ttl-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The tree and its tiles</T>
            <Row wrap gap={space.xs}>
              {PLANS.map((q) => (
                <Chip key={q.id} label={q.label} selected={view === q.id} onPress={() => setView(q.id)} testID={`ttl-view-${q.id}`} />
              ))}
            </Row>
            <ScrollView horizontal tabIndex={0} role="group" accessibilityLabel={`Tree of ${treeTileText(r.input.tree)}, covered by ${plan.tiles.length} tiles. Scroll sideways if it is wider than the screen.`}>
              <Tree tree={r.input.tree} plan={plan} mark={now.node} />
            </ScrollView>
            <T variant="small" tone="muted">
              {'Nodes with the same number belong to one instruction. Dashed circles are names, already in registers. The thick ring is the node of the step below.'}
            </T>
            <T variant="small" testID="ttl-code" style={{ fontFamily: 'monospace' }}>
              {plan.code.map((q, i) => `${i + 1}  ${q}`).join('\n')}
            </T>
            <T variant="small" testID="ttl-cost">{`Cost ${plan.cost}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Finding the cheapest, from the leaves up</T>
            <StepControls s={s} note={now.note} />
            <T variant="small" tone="muted">
              {'Each price is the instruction itself plus the cheapest way to get its inputs.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The instructions</T>
            <MonoTable label="Instructions, what they do and their cost" header={['name', 'does', 'cost']} rows={TREETILE_SET.filter((q) => !r.input.off.includes(q.id)).map((q) => [q.name, q.does, String(q.cost)])} testID="ttl-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"cost(node) = min over fitting tiles of\n  tile cost + costs of its inputs"}
            </T>
            <T variant="small">{"One tile can cover several nodes, because one instruction can do several operations: LDO adds an offset and reads memory."}</T>
            <T variant="small">{"Maximal munch takes the biggest tile from the root down. It is fast and often good, but it does not look at prices."}</T>
            <T variant="small">{"The cheapest cover of a tree is found in one pass, because the best way to get an input does not depend on who uses it."}</T>
            <T variant="caption" tone="faint">
              {"The machine and its prices are made up. Values used twice would make a graph instead of a tree, which is a harder problem. The number of registers and the order of the instructions are decided later by the compiler."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="treetile" />
      </Stack>
    </Screen>
  );
}
