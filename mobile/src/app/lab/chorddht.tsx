import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseChord, solveChord, type ChordResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three hops', bits: '6', nodes: '1, 8, 14, 21, 32, 38, 42, 48, 51, 56', start: '8', key: '54' },
  { label: 'Round the ring', bits: '6', nodes: '1, 8, 14, 21, 32, 38, 42, 48, 51, 56', start: '42', key: '10' },
  { label: 'Three nodes', bits: '3', nodes: '0, 1, 3', start: '3', key: '1' },
  { label: 'Full ring', bits: '4', nodes: '0 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15', start: '0', key: '15' },
  { label: 'Own key', bits: '5', nodes: '4, 9, 18, 27', start: '9', key: '7' },
];

/** The ring with the path so far, and under it the finger table of the node that has the lookup. */
function Drawing({ r, step, width }: { r: ChordResult; step: number; width: number }) {
  const { c } = useTheme();
  const { bits, nodes, key } = r.input;
  const now = r.frames[step]!;
  const R = Math.min(118, width / 2 - 34);
  const [cx, cy] = [width / 2, R + 30];
  const at = (n: number, radius = R): [number, number] => {
    const a = (n / 2 ** bits) * 2 * Math.PI - Math.PI / 2;
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
  };
  const seen = r.path.slice(0, step + 1);
  const [kx, ky] = at(key, R - 17);
  const top = cy + R + 34;
  const cols = 2;
  const perCol = Math.ceil(bits / cols);
  const colW = width / cols;
  const others = [...new Set(now.fingers.map((x) => x.node))].filter((n) => n !== now.node);
  return (
    <Svg width={width} height={top + 24 + perCol * 26}>
      <Circle cx={cx} cy={cy} r={R} stroke={c.textMuted} strokeWidth={1.5} fill="none" />
      {others.map((n) => {
        const [[x1, y1], [x2, y2]] = [at(now.node), at(n)];
        return <Line key={n} x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="4 4" />;
      })}
      {seen.slice(1).map((n, i) => {
        const [[x1, y1], [x2, y2]] = [at(seen[i]!), at(n)];
        // The arrow head stops at the edge of the node's circle.
        const len = Math.hypot(x2 - x1, y2 - y1) || 1;
        const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
        const [ex, ey] = [x2 - ux * 9, y2 - uy * 9];
        return (
          <G key={n}>
            <Line x1={x1} y1={y1} x2={ex} y2={ey} stroke={c.accent} strokeWidth={3} />
            <Path d={`M${ex},${ey}L${ex - ux * 9 - uy * 5},${ey - uy * 9 + ux * 5}L${ex - ux * 9 + uy * 5},${ey - uy * 9 - ux * 5}Z`} fill={c.accent} />
          </G>
        );
      })}
      {nodes.map((n) => {
        const [x, y] = at(n);
        const [tx, ty] = at(n, R + 18);
        const on = seen.includes(n);
        return (
          <G key={n}>
            <Circle cx={x} cy={y} r={n === now.node ? 8 : 6} fill={on ? c.accent : c.card} stroke={on ? c.accent : c.text} strokeWidth={2} />
            <SvgText x={tx} y={ty + 4} fontSize={12} fontWeight={on ? '700' : '400'} textAnchor="middle" fill={c.text}>
              {n}
            </SvgText>
          </G>
        );
      })}
      <Path d={`M${kx},${ky - 7}L${kx + 6},${ky}L${kx},${ky + 7}L${kx - 6},${ky}Z`} fill={c.warning} />
      <SvgText x={2} y={top + 6} fontSize={12} fontWeight="700" fill={c.text}>
        {`Finger table of node ${now.node}`}
      </SvgText>
      {now.fingers.map((x, i) => {
        const [left, y] = [2 + Math.floor(i / perCol) * colW, top + 16 + (i % perCol) * 26];
        const used = now.used === i && step < r.frames.length - 1;
        return (
          <G key={i}>
            <Rect x={left} y={y} width={colW - 8} height={22} rx={5} fill={used ? c.accent : c.card} fillOpacity={used ? 0.22 : 1} stroke={used ? c.accent : c.textMuted} strokeWidth={used ? 2 : 1} />
            <SvgText x={left + 8} y={y + 15} fontSize={12} fontWeight={used ? '700' : '400'} fill={c.text}>
              {`row ${i}: ${x.from} → node ${x.node}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function ChordLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseChord(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ChordResult>(() => solveChord(parseChord(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveChord(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;
  const field = (key: 'bits' | 'start' | 'key', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`ch-${key}`} />
    </View>
  );

  return (
    <Screen title="Chord: finding a key without a server" subtitle="Ask one computer, and be passed on in ever smaller jumps." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`ch-example-${i}`} />
              ))}
            </Row>
            <Input label="Nodes on the ring" value={f.nodes} onChangeText={(nodes) => setF({ ...f, nodes })} autoCorrect={false} autoCapitalize="none" testID="ch-nodes" />
            <Row gap={space.sm}>
              {field('bits', 'Bits (m)')}
              {field('start', 'Start node')}
              {field('key', 'Key')}
            </Row>
            <T variant="caption" tone="faint">
              Hash functions give every computer and every key a number on the ring. A key is kept by the first node at or after its number.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ch-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ch-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A ring of ${2 ** r.input.bits} places with nodes ${r.input.nodes.join(', ')}. The lookup for key ${r.input.key} is at node ${now.node}. Its fingers point to ${now.fingers.map((x) => x.node).join(', ')}. ${now.note}`}
            >
              <Drawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="path so far" />
              <LegendItem color={c.secondary} mark="2" label="fingers of this node" />
              <LegendItem color={c.warning} mark="◆" label="the key" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ch-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'row i → first node at or after\n        (n + 2^i) mod 2^m\nhops: about log₂ N, not N'}
            </T>
            <T variant="small">Every jump at least halves the distance that is left to the last node before the key. That is why few hops are enough.</T>
            <T variant="small">A node knows many near neighbours and a few far ones. The table has m rows, however many nodes there are.</T>
            <T variant="small">When a node leaves or joins, only the keys of one stretch of the ring move to another node.</T>
            <T variant="caption" tone="faint">
              The ring stands still: no node joins, leaves or fails during the lookup, and every finger table is up to date. Each node also knows the node before it, so it can tell which keys are its own. The answer sent back to the start is not counted as a hop.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="chorddht" />
      </Stack>
    </Screen>
  );
}
