import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { MGL_MODES, mglCompatible, parseMgl, solveMgl, type MglResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const TREE = 'DB: A1 A2; A1: Fa Fb; A2: Fc; Fa: ra1 ra2; Fb: rb1; Fc: rc1 rc2';
const EXAMPLES = [
  { label: 'Intention locks', steps: 'T1 X ra2; T2 S Fb; T3 S Fa; T4 X A2; release T1' },
  { label: 'SIX on a file', steps: 'T1 S Fa; T1 X ra1; T2 IS DB; T2 S ra2; T3 X Fa; release T1' },
  { label: 'Locking a whole area', steps: 'T1 X A1; T2 S rb1; T3 S rc1; release T1' },
  { label: 'Deadlock', steps: 'T1 S Fa; T2 S Fb; T1 X Fb; T2 X Fa' },
];

/** The lock tree with every lock held after the current step; the step's path is highlighted. */
function TreeDiagram({ r, step, width }: { r: MglResult; step: number; width: number }) {
  const { c } = useTheme();
  const row = r.rows[step]!;
  const leaves = r.nodes.filter((n) => !n.children.length);
  const levels = Math.max(...r.nodes.map((n) => n.depth)) + 1;
  const maxLines = Math.max(1, ...Object.values(row.locks).map((m) => Object.keys(m).length));
  const levelH = 26 + 12 * maxLines + 18;
  const slot = (width - 8) / leaves.length;
  const bw = Math.min(46, slot - 4);
  const pos = new Map<string, { x: number; y: number }>();
  const place = (name: string): number => {
    const n = r.nodes.find((x) => x.name === name)!;
    const x = n.children.length ? n.children.map(place).reduce((a, b) => a + b, 0) / n.children.length : 4 + slot * (leaves.indexOf(n) + 0.5);
    pos.set(name, { x, y: 8 + n.depth * levelH });
    return x;
  };
  place(r.nodes[0]!.name);
  const path = new Set<string>();
  if (row.node) for (let n: string | null = row.node; n; n = r.nodes.find((x) => x.name === n)!.parent) path.add(n);
  return (
    <Svg width={width} height={levels * levelH}>
      {r.nodes
        .filter((n) => n.parent)
        .map((n) => {
          const a = pos.get(n.parent!)!;
          const b = pos.get(n.name)!;
          const hot = path.has(n.name) && path.has(n.parent!);
          return <Line key={n.name} x1={a.x} y1={a.y + 26 + 12 * Object.keys(row.locks[n.parent!] ?? {}).length} x2={b.x} y2={b.y} stroke={hot ? c.accent : c.textMuted} strokeWidth={hot ? 2.5 : 1} />;
        })}
      {r.nodes.map((n) => {
        const p = pos.get(n.name)!;
        const held = Object.entries(row.locks[n.name] ?? {});
        const hot = path.has(n.name);
        return (
          <G key={n.name}>
            <Rect x={p.x - bw / 2} y={p.y} width={bw} height={20} rx={5} fill={hot ? c.accent : c.card} fillOpacity={hot ? 0.3 : 1} stroke={hot ? c.accent : c.textMuted} strokeWidth={hot ? 2 : 1} />
            <SvgText x={p.x} y={p.y + 14} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {n.name}
            </SvgText>
            {held.map(([tx, m], i) => (
              <SvgText key={tx} x={p.x} y={p.y + 32 + 12 * i} fontSize={10} textAnchor="middle" fill={c.text} fontWeight={tx === row.tx ? '700' : '400'}>
                {`${tx} ${m}`}
              </SvgText>
            ))}
          </G>
        );
      })}
    </Svg>
  );
}

export default function MglLab() {
  const { c } = useTheme();
  const [tree, setTree] = useState(TREE);
  const [steps, setSteps] = useState(EXAMPLES[0]!.steps);
  const [width, setWidth] = useState(320);
  const parsed = parseMgl(tree, steps);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MglResult>(() => solveMgl(parseMgl(TREE, EXAMPLES[0]!.steps).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMgl(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Multiple granularity locking" subtitle="Lock a whole database, an area, a file or one record: intention locks IS, IX and SIX on the way down, step by step." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={tree === TREE && steps === e.steps}
                  onPress={() => {
                    setTree(TREE);
                    setSteps(e.steps);
                  }}
                  testID={`mg-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Tree: parent: children; …" value={tree} onChangeText={setTree} autoCapitalize="none" autoCorrect={false} testID="mg-tree" />
            <Input label="Steps: T1 S ra1 (transaction, mode, node) or release T1, separated by ;" value={steps} onChangeText={setSteps} autoCapitalize="none" autoCorrect={false} testID="mg-steps" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mg-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Lock tree</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Locks after step ${row.step}: ${
                Object.entries(row.locks)
                  .map(([n, m]) => `${n} ${Object.entries(m).map(([t, x]) => `${t} ${x}`).join(' and ')}`)
                  .join('; ') || 'none'
              }.`}
            >
              <TreeDiagram r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="Path of this step's request" />
            </Row>
            <T variant="caption" tone="faint">
              {'Under each node: the transactions holding a lock on it, and the mode. A lock also covers everything below the node.'}
            </T>
            <StepControls s={s} note={`${row.step}. ${row.text}: ${row.note}`} />
            <T variant="small" testID="mg-waiting">
              {row.waiting.length ? `Waiting: ${row.waiting.join(', ')}.` : 'Nobody is waiting.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Compatibility matrix</T>
            <MonoTable label="Can two transactions hold these modes on one node at the same time?" header={['', ...MGL_MODES]} rows={MGL_MODES.map((a) => [a, ...MGL_MODES.map((b) => (mglCompatible(a, b) ? 'yes' : 'no'))])} testID="mg-matrix" />
            <T variant="h3">Every step</T>
            <MonoTable label="Steps and their outcome" header={['#', 'Step', 'Outcome']} rows={r.rows.map((x) => [String(x.step), x.text, x.note.startsWith('Granted') ? 'granted' : x.note.includes(' waits') ? 'waits' : x.note.startsWith('Nothing') || x.note.endsWith('Nothing changes.') ? 'ignored' : 'released'])} testID="mg-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Lock from the root down and release from the leaves up. Before S or IS on a node, hold IS or IX on its parent; before X, IX or SIX, hold IX or SIX on its parent.'}</T>
            <T variant="small">{'IS and IX say "I will lock something lower down", so two transactions can share a file while changing different records. SIX = S on the whole node plus IX: read everything, change a few parts.'}</T>
            <T variant="caption" tone="faint">
              {'A transaction stops at the first clash and keeps the locks above it; waiting requests are retried in arrival order when locks are released, and release frees every lock at once, as at commit. Lock escalation and timeouts are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mgl" />
      </Stack>
    </Screen>
  );
}
