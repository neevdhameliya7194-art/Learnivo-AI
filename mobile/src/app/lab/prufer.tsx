import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parsePrufer, showCode, showEdge, solvePrufer, type PruferMode, type PruferResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  mode: PruferMode;
  text: string;
}

const EXAMPLES: Example[] = [
  { label: 'Encode a tree', mode: 'encode', text: '1-4, 2-4, 3-4, 4-5, 5-6' },
  { label: 'Decode 3 3 4', mode: 'decode', text: '3 3 4' },
  { label: 'Encode a path', mode: 'encode', text: '1-2, 2-3, 3-4, 4-5, 5-6, 6-7' },
  { label: 'Decode a star', mode: 'decode', text: '1 1 1 1' },
];

const MODES: { mode: PruferMode; label: string }[] = [
  { mode: 'encode', label: 'Tree → code' },
  { mode: 'decode', label: 'Code → tree' },
];

/** Vertices 1..n on a ring. Encode: edges are removed one by one; decode: edges are added one by one. */
function TreeDiagram({ r, index, width }: { r: PruferResult; index: number; width: number }) {
  const { c } = useTheme();
  const n = r.n;
  const h = 250;
  const cx = width / 2;
  const cy = h / 2;
  const ring = Math.min(width / 2 - 30, h / 2 - 26);
  const rad = 16;
  const pos = (v: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * (v - 1)) / n;
    return { x: cx + ring * Math.cos(a), y: cy + ring * Math.sin(a) };
  };
  const step = r.steps[index]!;
  const encode = r.input.mode === 'encode';
  const same = (e: [number, number], a: number, b: number) => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a);
  const shown = encode ? r.edges : r.steps.slice(0, index + 1).map((s) => [s.leaf, s.other] as [number, number]);
  const removedBefore = (e: [number, number]) => encode && r.steps.slice(0, index).some((s) => same(e, s.leaf, s.other));
  const vColour = (v: number) => (v === step.leaf ? c.warning : v === step.other ? c.accent : step.gone.includes(v) ? c.textFaint : c.secondary);
  return (
    <Svg width={width} height={h}>
      <G>
        {shown.map((e) => {
          const a = pos(e[0]);
          const b = pos(e[1]);
          const current = same(e, step.leaf, step.other) && r.code.length > 0;
          const old = removedBefore(e);
          const col = current ? c.accent : old ? c.textFaint : c.text;
          return <Line key={`${e[0]}-${e[1]}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={col} strokeWidth={current ? 4 : 2} strokeDasharray={old ? '4 4' : undefined} />;
        })}
        {Array.from({ length: n }, (_, i) => i + 1).map((v) => {
          const { x, y } = pos(v);
          const col = vColour(v);
          return (
            <G key={v}>
              <Circle cx={x} cy={y} r={rad} fill={c.card} />
              <Circle cx={x} cy={y} r={rad} fill={col} fillOpacity={0.22} stroke={col} strokeWidth={2} strokeDasharray={step.gone.includes(v) && v !== step.leaf ? '3 3' : undefined} />
              <SvgText x={x} y={y + 4} fontSize={13} fontWeight="bold" fill={c.text} textAnchor="middle">
                {String(v)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function PruferLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<PruferMode>(e0.mode);
  const [texts, setTexts] = useState<Record<PruferMode, string>>({ encode: e0.text, decode: '4 4 4 5' });
  const [width, setWidth] = useState(320);
  const text = texts[mode];
  const parsed = parsePrufer(mode, text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PruferResult>(() => solvePrufer(parsePrufer(e0.mode, e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePrufer(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const encode = r.input.mode === 'encode';
  const verts = Array.from({ length: r.n }, (_, i) => i + 1);

  return (
    <Screen title="Prüfer codes" subtitle="Turn a labelled tree into its Prüfer sequence by removing the smallest leaf again and again, and build the tree back from a sequence." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && text === e.text}
                  onPress={() => {
                    setMode(e.mode);
                    setTexts((t) => ({ ...t, [e.mode]: e.text }));
                  }}
                  testID={`pf-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.mode} label={m.label} selected={mode === m.mode} onPress={() => setMode(m.mode)} testID={`pf-mode-${m.mode}`} />
              ))}
            </Row>
            <Input
              label={mode === 'encode' ? 'Edges of the tree, vertices numbered 1 to n (up to 12), such as 1-4, 2-4' : 'Prüfer sequence of n − 2 numbers, each from 1 to n, such as 4 4 4 5'}
              value={text}
              onChangeText={(v) => setTexts((t) => ({ ...t, [mode]: v }))}
              autoCapitalize="none"
              autoCorrect={false}
              testID="pf-input"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{encode ? 'The tree, leaf by leaf' : 'The tree, edge by edge'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Tree on ${r.n} vertices with edges ${r.edges.map(showEdge).join(', ')}. Step ${s.index + 1}: ${step.note}`}
            >
              <TreeDiagram r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="L" label={encode ? 'Smallest leaf, removed now' : 'Smallest leaf, joined now'} />
              <LegendItem color={c.accent} mark="N" label="Its neighbour (the code entry)" />
              <LegendItem color={c.secondary} mark="•" label="Still in play" />
              <LegendItem color={c.textFaint} mark="–" label={encode ? 'Removed already' : 'Used up'} />
            </Row>
            <T variant="small" tone="muted" testID="pf-code">
              {encode ? `Code so far: ${showCode(step.code)}` : `Entries used: ${showCode(step.code)} of ${showCode(r.code)}`}
            </T>
            <MonoTable
              label="Every step"
              header={encode ? ['#', 'Leaf', 'Neighbour', 'Code so far'] : ['#', 'Entry', 'Leaf', 'Edge']}
              rows={
                encode
                  ? r.code.length
                    ? r.steps.map((x, i) => [String(i + 1), String(x.leaf), String(x.other), showCode(x.code)])
                    : [['—', '—', '—', '()']]
                  : r.steps.map((x, i) => [String(i + 1), i < r.code.length ? String(x.other) : 'end', String(x.leaf), showEdge([x.leaf, x.other])])
              }
              testID="pf-table"
            />
            <MonoTable
              label="Degree of each vertex is 1 + the times it appears in the code"
              header={['Vertex', ...verts.map(String)]}
              rows={[
                ['In code', ...verts.map((v) => String(r.code.filter((x) => x === v).length))],
                ['Degree', ...verts.map((v) => String(r.degree[v]))],
              ]}
              testID="pf-degrees"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Encode: remove the leaf with the smallest label and write down its neighbour; repeat until two vertices are left. A tree on n vertices gives n − 2 numbers.'}</T>
            <T variant="small">{'Decode: degree(v) = 1 + the number of times v appears. For each entry, join the smallest vertex of degree 1 to it and lower both degrees; finally join the last two vertices of degree 1.'}</T>
            <T variant="small">{'Leaves are exactly the vertices missing from the code. Each sequence of n − 2 numbers from 1 to n gives exactly one tree, which proves Cayley’s formula: nⁿ⁻² labelled trees on n vertices.'}</T>
            <T variant="caption" tone="faint">
              {'Vertices are numbered 1 to n with no gaps, n is at most 12, and only labelled trees are counted: trees that differ only by renaming vertices count as different here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="prufer" />
      </Stack>
    </Screen>
  );
}
