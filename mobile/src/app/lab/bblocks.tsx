import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseBasicBlocks, solveBasicBlocks, type BbEdge, type BbResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  {
    label: 'Matrix to identity',
    text: '1) i = 1\n2) j = 1\n3) t1 = 10 * i\n4) t2 = t1 + j\n5) t3 = 8 * t2\n6) t4 = t3 - 88\n7) a[t4] = 0.0\n8) j = j + 1\n9) if j <= 10 goto (3)\n10) i = i + 1\n11) if i <= 10 goto (2)\n12) i = 1\n13) t5 = i - 1\n14) t6 = 88 * t5\n15) a[t6] = 1.0\n16) i = i + 1\n17) if i <= 10 goto (13)',
  },
  { label: 'If-else', text: 't1 = a < b\nif t1 goto 5\nx = b\ngoto 6\nx = a\ny = x * 2' },
  { label: 'While loop sum', text: 'sum = 0\ni = 1\nif i > n goto 7\nsum = sum + i\ni = i + 1\ngoto 3\nreturn sum' },
  { label: 'Dead code', text: 'x = 1\ngoto 5\ny = 2\nz = 3\nreturn x' },
];

const LINE = 13;
const HEAD = 18;
const GAP = 24;
const LANE = 9;

const blockName = (r: BbResult, i: number) => (i < 0 ? 'EXIT' : r.blocks[i]!.name);

/** Blocks stacked top to bottom; jumps forward run down the right, back edges up the left. */
function FlowGraph({ r, width }: { r: BbResult; width: number }) {
  const { c } = useTheme();
  const last = r.blocks.length - 1;
  const straight = (e: BbEdge) => (e.to < 0 ? e.from === last : e.to === e.from + 1);
  const left = r.edges.filter((e) => e.to >= 0 && e.to <= e.from);
  const right = r.edges.filter((e) => !straight(e) && !(e.to >= 0 && e.to <= e.from));
  const x0 = 6 + left.length * LANE + 4;
  const x1 = width - 6 - right.length * LANE - 4;
  const tops: number[] = [];
  let y = 6;
  for (const b of r.blocks) {
    tops.push(y);
    y += HEAD + (b.last - b.first + 1) * LINE + 6 + GAP;
  }
  const exitTop = y;
  const height = exitTop + 28;
  const top = (i: number) => (i < 0 ? exitTop : tops[i]!);
  const bottom = (i: number) => tops[i]! + HEAD + (r.blocks[i]!.last - r.blocks[i]!.first + 1) * LINE + 6;
  const headers = new Set(r.loops.map((l) => l.header));
  const maxChars = Math.max(8, Math.floor((x1 - x0 - 12) / 6.2));
  const outCount = new Map<number, number>();
  const nextOut = (from: number) => {
    const k = outCount.get(from) ?? 0;
    outCount.set(from, k + 1);
    return k;
  };
  const arrow = (x: number, yy: number, dir: 'down' | 'left' | 'right', colour: string, key: string) => {
    const pts = dir === 'down' ? `${x - 4},${yy - 6} ${x + 4},${yy - 6} ${x},${yy}` : dir === 'right' ? `${x - 6},${yy - 4} ${x - 6},${yy + 4} ${x},${yy}` : `${x + 6},${yy - 4} ${x + 6},${yy + 4} ${x},${yy}`;
    return <Polygon key={key} points={pts} fill={colour} />;
  };
  return (
    <Svg width={width} height={height}>
      {r.blocks.map((b) => {
        const lines = r.input.lines.slice(b.first - 1, b.last);
        const header = headers.has(b.index);
        const stroke = header ? c.secondary : c.accent;
        return (
          <G key={b.name} opacity={b.reachable ? 1 : 0.5}>
            <Rect x={x0} y={top(b.index)} width={x1 - x0} height={bottom(b.index) - top(b.index)} rx={6} fill={stroke} fillOpacity={0.1} stroke={stroke} strokeWidth={header ? 2.2 : 1.4} strokeDasharray={b.reachable ? undefined : '5 3'} />
            <SvgText x={x0 + 6} y={top(b.index) + 13} fontSize={11} fontWeight="700" fill={c.text}>
              {`${b.name} · line${b.first === b.last ? ` ${b.first}` : `s ${b.first}–${b.last}`}${header ? ' · loop header' : ''}${b.reachable ? '' : ' · never runs'}`}
            </SvgText>
            {lines.map((l, k) => (
              <SvgText key={l.n} x={x0 + 6} y={top(b.index) + HEAD + 9 + k * LINE} fontSize={10} fontFamily="monospace" fill={c.text}>
                {`${String(l.n).padStart(2, ' ')}  ${l.text.length > maxChars - 4 ? `${l.text.slice(0, maxChars - 5)}…` : l.text}`}
              </SvgText>
            ))}
          </G>
        );
      })}
      <Rect x={x0} y={exitTop} width={56} height={22} rx={11} fill={c.textFaint} fillOpacity={0.15} stroke={c.textMuted} strokeWidth={1.2} />
      <SvgText x={x0 + 28} y={exitTop + 15} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        EXIT
      </SvgText>
      {r.edges.map((e, k) => {
        const key = `e${k}`;
        if (straight(e)) {
          const x = x0 + 30;
          const colour = e.kind === 'jump' ? c.accent : c.text;
          return (
            <G key={key}>
              <Line x1={x} y1={bottom(e.from)} x2={x} y2={top(e.to)} stroke={colour} strokeWidth={1.5} />
              {arrow(x, top(e.to), 'down', colour, `${key}a`)}
            </G>
          );
        }
        const off = nextOut(e.from) * 5;
        const y1 = bottom(e.from) - 8 - off;
        const y2 = top(e.to) + (e.to < 0 ? 11 : 10);
        if (e.to >= 0 && e.to <= e.from) {
          const lane = left.indexOf(e);
          const lx = x0 - 4 - (lane + 0.5) * LANE;
          const colour = e.back ? c.warning : c.danger;
          return (
            <G key={key}>
              <Polyline points={`${x0},${y1} ${lx},${y1} ${lx},${y2} ${x0},${y2}`} fill="none" stroke={colour} strokeWidth={1.6} />
              {arrow(x0, y2, 'right', colour, `${key}a`)}
            </G>
          );
        }
        const lane = right.indexOf(e);
        const rx = x1 + 4 + (lane + 0.5) * LANE;
        const tx = e.to < 0 ? x0 + 56 : x1;
        return (
          <G key={key}>
            <Polyline points={`${x1},${y1} ${rx},${y1} ${rx},${y2} ${tx},${y2}`} fill="none" stroke={c.accent} strokeWidth={1.5} />
            {arrow(tx, y2, 'left', c.accent, `${key}a`)}
          </G>
        );
      })}
    </Svg>
  );
}

export default function BasicBlocksLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseBasicBlocks(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BbResult>(() => solveBasicBlocks(parseBasicBlocks(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBasicBlocks(parsed.values));
  const r = last;
  const name = (i: number) => blockName(r, i);

  return (
    <Screen title="Basic blocks and flow graphs" subtitle="Find the leaders in three-address code, split it into basic blocks, draw the control-flow graph and find its loops from dominators and back edges." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`bb-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Three-address code, one instruction per line. Jumps: goto 7, if a < b goto 7, return"
              value={text}
              onChangeText={setText}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 160 }}
              testID="bb-text"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="bb-leaders">
              {`Leaders: line${r.leaders.length === 1 ? '' : 's'} ${r.leaders.map((l) => l.line).join(', ')}.`}
            </T>
            {r.loops.map((l) => (
              <T key={l.header} variant="small" testID={`bb-loop-${l.header}`}>
                {`Loop headed by ${name(l.header)}: ${l.blocks.map(name).join(', ')}.`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Flow graph</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Flow graph. ${r.blocks.map((b) => `${b.name}, lines ${b.first} to ${b.last}, goes to ${b.succ.map(name).join(' and ')}`).join('. ')}.`}
            >
              <FlowGraph r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="↓" label="Falls through" />
              <LegendItem color={c.accent} mark="→" label="Jump forward" />
              <LegendItem color={c.warning} mark="↺" label="Back edge (makes a loop)" />
              <LegendItem color={c.secondary} mark="▢" label="Loop header" />
              {r.edges.some((e) => e.to >= 0 && e.to <= e.from && !e.back) ? <LegendItem color={c.danger} mark="↺" label="Jump up that is not a back edge" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Leaders</T>
            <MonoTable label="Each leader line and the rule that makes it a leader" header={['Line', 'Leader because it is']} rows={r.leaders.map((l) => [String(l.line), l.reason])} testID="bb-leader-table" />
            <T variant="h3">Blocks</T>
            <MonoTable
              label="Each block with its lines, successors and predecessors"
              header={['Block', 'Lines', 'Goes to', 'Comes from']}
              rows={r.blocks.map((b) => [
                b.name,
                b.first === b.last ? String(b.first) : `${b.first}–${b.last}`,
                b.succ.map(name).join(', '),
                b.index === 0 ? ['ENTRY', ...b.pred.map(name)].join(', ') : b.pred.map(name).join(', ') || '—',
              ])}
              testID="bb-blocks"
            />
            <T variant="h3">Dominators</T>
            <MonoTable
              label="The blocks that dominate each block: every path from the entry passes through them"
              header={['Block', 'Dominated by']}
              rows={r.blocks.map((b) => [b.name, b.reachable ? r.dom[b.index]!.map(name).join(', ') : 'never runs'])}
              testID="bb-dom"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A leader is the first instruction, any jump target, or the instruction just after a jump. Each block runs from a leader up to the next one, so control enters only at its top and leaves only at its bottom.'}</T>
            <T variant="small">{'Block D dominates B when every path from the entry to B passes through D. An edge B → H where H dominates B is a back edge; H heads a natural loop made of H and every block that reaches B without passing through H.'}</T>
            <T variant="caption" tone="faint">
              {'Jumps name line numbers, not labels. Each line is one instruction; only goto, if … goto and return change the flow (no calls, switch tables or computed jumps). Loops with the same header are merged, and loops are found from back edges only, so an irreducible cycle is not reported as a loop.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bblocks" />
      </Stack>
    </Screen>
  );
}
