import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseMerkle, solveMerkle, type MerkleNode, type MerkleResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'One row changed', a: 'ana bob cy dev eli fay gus hal', b: 'ana bob cy dax eli fay gus hal', leaf: '4' },
  { label: 'Two rows apart', a: 'ana bob cy dev eli fay gus hal', b: 'ana bev cy dev eli fay gus hol', leaf: '2' },
  { label: 'Sixteen blocks', a: 'r1 r2 r3 r4 r5 r6 r7 r8 r9 r10 r11 r12 r13 r14 r15 r16', b: 'r1 r2 r3 r4 r5 r6 r7 r8 r9 r10 r11 r12 r13 r14x r15 r16', leaf: '14' },
  { label: 'Toy-hash collision', a: 'k1 k21 k3 k4', b: 'k1 k301 k3 k4', leaf: '2' },
];

const key = (x: MerkleNode) => `${x.level}:${x.pos}`;

function Tree({ r, width, at }: { r: MerkleResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 540));
  const pad = 12;
  const gap = 44;
  const h = r.depth * gap + 48;
  const shown = new Map(r.steps.slice(0, at + 1).map((s) => [key(s.node), s.equal]));
  const current = key(r.steps[at]!.node);
  const proof = new Set(r.proof.map((p) => `${p.level}:${p.label}`));
  const cx = (x: MerkleNode) => pad + ((x.pos + 0.5) / r.levels[x.level]!.length) * (w - 2 * pad);
  const cy = (x: MerkleNode) => 18 + (r.depth - x.level) * gap;
  const leafGap = (w - 2 * pad) / r.n;
  const rad = Math.max(6, Math.min(12, leafGap / 2 - 1.5));
  return (
    <Svg width={w} height={h}>
      <G>
        {r.levels.slice(1).flatMap((row) =>
          row.flatMap((x) => {
            const kids = r.levels[x.level - 1]!;
            return [kids[2 * x.pos]!, kids[2 * x.pos + 1]!].map((k) => <Line key={`e${key(x)}-${key(k)}`} x1={cx(x)} y1={cy(x)} x2={cx(k)} y2={cy(k)} stroke={c.textFaint} strokeWidth={1} />);
          }),
        )}
        {r.levels.flatMap((row) =>
          row.map((x) => {
            const state = shown.get(key(x));
            const fill = state === undefined ? c.card : state ? c.accent : c.danger;
            const isProof = proof.has(`${x.level}:${x.label}`);
            return (
              <G key={`n${key(x)}`}>
                {isProof ? <Circle cx={cx(x)} cy={cy(x)} r={rad + 4} fill="none" stroke={c.secondary} strokeWidth={1.5} strokeDasharray="3,2" /> : null}
                <Circle cx={cx(x)} cy={cy(x)} r={rad} fill={fill} fillOpacity={state === undefined ? 1 : 0.35} stroke={key(x) === current ? c.text : state === undefined ? c.textFaint : fill} strokeWidth={key(x) === current ? 2.5 : 1.2} />
                {x.level === 0 ? (
                  <SvgText x={cx(x)} y={cy(x) + 3.5} fontSize={rad < 9 ? 8 : 10} textAnchor="middle" fill={c.text}>
                    {x.label}
                  </SvgText>
                ) : null}
              </G>
            );
          }),
        )}
        <SvgText x={w / 2} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
          {`blocks 1 to ${r.n}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function MerkleLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [leaf, setLeaf] = useState(e0.leaf);
  const [width, setWidth] = useState(320);
  const parsed = parseMerkle(a, b, leaf);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MerkleResult>(() => solveMerkle(parseMerkle(e0.a, e0.b, e0.leaf).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMerkle(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const root = r.levels[r.depth]![0]!;
  const proofText = `Proof of block ${r.input.leaf} in replica A: start with its hash ${r.levels[0]![r.input.leaf - 1]!.hashA}; ${r.proof.map((p) => `add ${p.label} on the ${p.side} (${p.hash}) → ${p.combined}`).join('; ')}. ${r.proofOk ? `This equals the root ${root.hashA}, so the block belongs to the tree.` : 'This does not equal the root.'}`;

  return (
    <Screen title="Merkle trees: replica repair" subtitle="Two copies of a database hash their blocks into a tree. Compare the roots, then go down only where hashes differ, to find the blocks to repair." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={a === ex.a && b === ex.b && leaf === ex.leaf}
                  onPress={() => {
                    setA(ex.a);
                    setB(ex.b);
                    setLeaf(ex.leaf);
                  }}
                  testID={`mk-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Blocks of replica A (2, 4, 8 or 16, separated by spaces)" value={a} onChangeText={setA} autoCorrect={false} autoCapitalize="none" testID="mk-a" />
            <Input label="Blocks of replica B (same number)" value={b} onChangeText={setB} autoCorrect={false} autoCapitalize="none" testID="mk-b" />
            <Input label="Block to prove (Merkle proof)" value={leaf} onChangeText={setLeaf} keyboardType="number-pad" testID="mk-leaf" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mk-roots">
              {`Roots: A ${root.hashA}, B ${root.hashB}. Each replica stores ${2 * r.n - 1} hashes in a tree ${r.depth} level${r.depth === 1 ? '' : 's'} high.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Merkle tree over ${r.n} blocks. Comparison ${s.index + 1} of ${r.steps.length}: ${step.note}`}
            >
              <Tree r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="Hashes equal" />
              <LegendItem color={c.danger} mark="●" label="Hashes differ" />
              <LegendItem color={c.textFaint} mark="○" label="Not compared" />
              <LegendItem color={c.secondary} mark="◌" label="In the proof of the chosen block" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Merkle proof</T>
            <T variant="small" testID="mk-proof">
              {proofText}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every block</T>
            <MonoTable
              label="Contents and leaf hashes of each block in both replicas"
              header={['#', 'A', 'B', 'H(A)', 'H(B)', 'Result']}
              rows={r.levels[0]!.map((x) => [x.label, r.input.a[x.pos]!, r.input.b[x.pos]!, x.hashA, x.hashB, r.found.includes(x.from) ? 'repair' : r.actual.includes(x.from) ? 'missed' : r.steps.some((st) => st.node.level === 0 && st.node.pos === x.pos) ? 'same' : 'skipped'])}
              testID="mk-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'leaf = H(block), parent = H(left ‖ right)\nequal hashes ⇒ skip the whole subtree\nd differing blocks: at most 1 + 2·d·log₂ n comparisons\nproof of one block: log₂ n sibling hashes'}
            </T>
            <T variant="small">{'Replicated stores such as Cassandra and DynamoDB-style systems use Merkle trees to repair replicas in the background (anti-entropy): when few blocks differ, far fewer hashes cross the network than blocks. When many differ, comparing the tree costs more than a plain list, as the two-row example shows. The same proof idea checks one block against a trusted root in Git, Bitcoin and certificate transparency logs.'}</T>
            <T variant="caption" tone="faint">
              {'The hash here is a toy 16-bit hash (FNV-1a folded to 4 hex digits) so it fits on screen, and two different blocks can collide; real systems use 256-bit hashes such as SHA-256. Trees are full binary trees, so the number of blocks must be a power of two, and both replicas must hold the same keys in the same order.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="merkle" />
      </Stack>
    </Screen>
  );
}
