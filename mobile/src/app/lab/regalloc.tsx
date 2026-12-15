import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseRegAlloc, solveRegAlloc, type RegAllocResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; edges: string; k: string }[] = [
  { label: 'Five variables, 3 registers', edges: 'a-b, a-c, b-c, b-d, c-d, d-e', k: '3' },
  { label: 'K4 needs a spill', edges: 'a-b, a-c, a-d, b-c, b-d, c-d', k: '3' },
  { label: 'Optimistic: 4-cycle, K = 2', edges: 'a-b, b-c, c-d, d-a', k: '2' },
  { label: 'Triangle and tail, K = 2', edges: 'a-b, a-c, b-c, c-d, d-e', k: '2' },
];

/** Interference graph with the nodes on a circle, coloured by register up to the current step. */
function Graph({ r, step, width, palette }: { r: RegAllocResult; step: number; width: number; palette: string[] }) {
  const { c } = useTheme();
  const w = Math.min(width, 340);
  const h = 250;
  const n = r.input.nodes.length;
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) / 2 - 30;
  const pos = r.input.nodes.map((_, i) => ({ x: cx + R * Math.sin((2 * Math.PI * i) / n), y: cy - R * Math.cos((2 * Math.PI * i) / n) }));
  const done = r.steps.slice(0, step + 1);
  const removed = new Set(done.filter((s) => s.phase !== 'select').map((s) => s.node));
  const reg = new Map(done.filter((s) => s.phase === 'select').map((s) => [s.node, s.reg!]));
  const current = r.steps[step]!.node;
  const visible = (v: number) => !removed.has(v) || reg.has(v);
  return (
    <Svg width={w} height={h}>
      {r.input.edges.map(([a, b]) => (
        <G key={`${a}-${b}`}>
          <Line x1={pos[a]!.x} y1={pos[a]!.y} x2={pos[b]!.x} y2={pos[b]!.y} stroke={c.text} strokeOpacity={visible(a) && visible(b) ? 0.55 : 0.12} strokeWidth={1.5} strokeDasharray={visible(a) && visible(b) ? undefined : '4 4'} />
        </G>
      ))}
      {r.input.nodes.map((name, i) => {
        const g = reg.get(i);
        const colour = g === undefined ? c.text : g === 0 ? c.danger : palette[(g - 1) % palette.length]!;
        const shown = visible(i);
        return (
          <G key={name}>
            <Circle cx={pos[i]!.x} cy={pos[i]!.y} r={18} fill={colour} fillOpacity={g === undefined ? 0.04 : 0.22} stroke={colour} strokeOpacity={shown ? 1 : 0.3} strokeWidth={i === current ? 3.5 : 2} strokeDasharray={g === 0 || !shown ? '4 3' : undefined} />
            <SvgText x={pos[i]!.x} y={pos[i]!.y + 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text} fillOpacity={shown ? 1 : 0.45}>
              {name}
            </SvgText>
            {g !== undefined ? (
              <SvgText x={pos[i]!.x + (pos[i]!.x >= cx ? 22 : -22)} y={pos[i]!.y - 14} fontSize={11} fontWeight="bold" textAnchor={pos[i]!.x >= cx ? 'start' : 'end'} fill={c.text}>
                {g ? `R${g}` : 'spill'}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function RegAllocLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [edges, setEdges] = useState(e0.edges);
  const [k, setK] = useState(e0.k);
  const [width, setWidth] = useState(320);
  const parsed = parseRegAlloc(edges, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RegAllocResult>(() => solveRegAlloc(parseRegAlloc(e0.edges, e0.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRegAlloc(parsed.values));
  const r = last;
  const names = r.input.nodes;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const st = r.steps[s.index]!;
  const palette = [c.accent, c.secondary, c.warning, c.success, c.text, c.accent, c.secondary, c.warning];

  return (
    <Screen title="Register allocation: graph colouring" subtitle="Chaitin–Briggs colouring of an interference graph with K registers: simplify, possible spills, select with the lowest free register, actual spills and the fewest registers possible." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={edges === e.edges && k === e.k}
                  onPress={() => {
                    setEdges(e.edges);
                    setK(e.k);
                  }}
                  testID={`ra-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Interference edges (variables live at the same time), such as a-b, b-c" value={edges} onChangeText={setEdges} testID="ra-edges" />
            <Input label="Registers K" value={k} onChangeText={setK} keyboardType="number-pad" testID="ra-k" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ra-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ra-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Interference graph, step by step</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Interference graph of ${names.join(', ')} with edges ${r.input.edges.map(([a, b]) => `${names[a]}-${names[b]}`).join(', ')}. Step ${s.index + 1}: ${st.note}`}
            >
              <Graph r={r} step={s.index} width={width} palette={palette} />
            </View>
            <Row wrap gap={space.md}>
              {Array.from({ length: Math.min(r.input.k, 4) }, (_, i) => (
                <LegendItem key={i} color={palette[i]!} mark="●" label={`R${i + 1}`} />
              ))}
              <LegendItem color={c.danger} mark="┅" label="spilled" />
              <LegendItem color={c.textMuted} mark="┅" label="removed, on the stack" />
            </Row>
            <StepControls s={s} note={st.note} />
            <T variant="small" testID="ra-stack">
              {`Stack (bottom first): ${st.stack.length ? st.stack.map((v) => names[v]).join(', ') : 'empty'}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Simplify and select steps"
              header={['Step', 'Phase', 'Variable', 'Result']}
              rows={r.steps.map((x, i) => [String(i + 1), x.phase === 'simplify' ? 'simplify' : x.phase === 'spill' ? 'possible spill' : 'select', names[x.node]!, x.phase === 'select' ? (x.reg ? `R${x.reg}` : 'spilled') : `${x.degree} left`])}
              testID="ra-steps"
            />
            <MonoTable label="Final registers" header={['Variable', 'Neighbours', 'Register']} rows={names.map((v, i) => [v, String(r.degree[i]), r.reg[i] ? `R${r.reg[i]}` : 'memory'])} testID="ra-final" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Two variables interfere when both are live at the same point; they then need different registers. Registers are colours, so K registers means colouring the graph with K colours.'}</T>
            <T variant="small">{'A variable with fewer than K neighbours can always be coloured later, so simplify removes it. When none is left, Briggs pushes one anyway as a possible spill: it may still find a free register when popped, as in the 4-cycle with K = 2.'}</T>
            <T variant="small">{'An actual spill keeps the variable in memory, adds loads and stores, and the allocator then rebuilds the graph and tries again.'}</T>
            <T variant="caption" tone="faint">{'Ties are broken alphabetically and the possible spill is the variable with the most neighbours left; real compilers weigh spill cost by use counts and loop depth, and also coalesce moves. Up to 10 variables.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="regalloc" />
      </Stack>
    </Screen>
  );
}
