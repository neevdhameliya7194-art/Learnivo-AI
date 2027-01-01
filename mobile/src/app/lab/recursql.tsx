import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { parseRecursql, solveRecursql, type RecursqlResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const NONE = { all: false, depth: false, limit: '' };
const LOOP = 'A B, B C, C A, C D';
const EXAMPLES = [
  { label: 'Parts of a machine', edges: 'A B, A C, B D, C D, D E', start: 'A', ...NONE },
  { label: 'Same, UNION ALL', edges: 'A B, A C, B D, C D, D E', start: 'A', ...NONE, all: true },
  { label: 'Loop, UNION', edges: LOOP, start: 'A', ...NONE },
  { label: 'Loop, never ends', edges: LOOP, start: 'A', ...NONE, all: true },
  { label: 'Depth limit', edges: LOOP, start: 'A', all: false, depth: true, limit: '4' },
];

/** The table as a graph on a circle. Filled: new in this round. Ringed: found in an earlier one. */
function Graph({ r, at, width }: { r: RecursqlResult; at: number; width: number }) {
  const { c } = useTheme();
  const names = [...new Set(r.input.edges.flat())];
  const [cx, cy, big] = [width / 2, 135, Math.min(104, width / 2 - 34)];
  const dot = names.length > 14 ? 10 : 17;
  const pos = new Map(names.map((v, i) => [v, [cx + big * Math.sin((2 * Math.PI * i) / names.length), cy - big * Math.cos((2 * Math.PI * i) / names.length)] as const]));
  const fresh = new Set(r.rounds[at]!.added.map((x) => x.node));
  const old = new Set(r.rounds.slice(0, at).flatMap((x) => x.added.map((y) => y.node)));
  const from = new Set(at > 0 ? r.rounds[at - 1]!.added.map((x) => x.node) : []);
  const used = r.rounds[at]!.added.length + r.rounds[at]!.dropped.length > 0;
  return (
    <Svg width={width} height={270}>
      {r.input.edges.map(([a, b], i) => {
        const on = used && from.has(a);
        const color = on ? c.warning : c.textMuted;
        const [x1, y1] = pos.get(a)!;
        const [x2, y2] = pos.get(b)!;
        if (a === b) return <Circle key={i} cx={x1 + ((x1 - cx) / big) * 20} cy={y1 + ((y1 - cy) / big) * 20} r={11} fill="none" stroke={color} strokeWidth={on ? 3 : 1.5} />;
        const len = Math.hypot(x2 - x1, y2 - y1);
        const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
        // Bend a pair of opposite arrows apart.
        const pair = r.input.edges.some((e) => e[0] === b && e[1] === a);
        const bend = pair ? 7 : 0;
        const [sx, sy] = [x1 + ux * dot - uy * bend, y1 + uy * dot + ux * bend];
        const [ex, ey] = [x2 - ux * (dot + 9) - uy * bend, y2 - uy * (dot + 9) + ux * bend];
        return (
          <G key={i}>
            <Line x1={sx} y1={sy} x2={ex} y2={ey} stroke={color} strokeWidth={on ? 3 : 1.5} />
            <Polygon points={`${ex + ux * 9},${ey + uy * 9} ${ex - uy * 5},${ey + ux * 5} ${ex + uy * 5},${ey - ux * 5}`} fill={color} />
          </G>
        );
      })}
      {names.map((v) => {
        const [x, y] = pos.get(v)!;
        const isNew = fresh.has(v);
        return (
          <G key={v}>
            <Circle cx={x} cy={y} r={dot} fill={c.card} />
            <Circle cx={x} cy={y} r={dot} fill={isNew ? c.accent : c.card} fillOpacity={isNew ? 0.3 : 1} stroke={isNew ? c.accent : old.has(v) ? c.secondary : c.textMuted} strokeWidth={isNew || old.has(v) ? 3 : 1.5} />
            {isNew ? <Path d={`M${x + dot * 0.5},${y - dot - 1}h8m-4,-4v8`} stroke={c.accent} strokeWidth={2.5} /> : null}
            <SvgText x={x} y={y + 4} textAnchor="middle" fontSize={v.length > 3 ? 9 : 13} fontWeight="700" fill={c.text}>
              {v}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function RecursqlLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseRecursql(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RecursqlResult>(() => solveRecursql(parseRecursql(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRecursql(parsed.values));
  const r = last;
  const s = useStepper(r.rounds.length, JSON.stringify(r.input));
  const round = r.rounds[s.index]!;
  const text = (rows: { node: string; depth: number }[]) => (rows.length ? rows.map((x) => (r.input.depth ? `(${x.node}, ${x.depth})` : x.node)).join(' ') : '–');

  return (
    <Screen title="WITH RECURSIVE" subtitle="A query that reads its own newest rows." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`rq-example-${i}`} />
              ))}
            </Row>
            <Input label="Table edge: parent child, …" value={f.edges} onChangeText={(v) => setF({ ...f, edges: v })} autoCapitalize="characters" testID="rq-edges" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Start" value={f.start} onChangeText={(v) => setF({ ...f, start: v })} autoCapitalize="characters" testID="rq-start" />
              </View>
              {f.depth ? (
                <View style={{ flex: 1 }}>
                  <Input label="Depth limit (or empty)" value={f.limit} onChangeText={(v) => setF({ ...f, limit: v })} keyboardType="number-pad" testID="rq-limit" />
                </View>
              ) : null}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="UNION" selected={!f.all} onPress={() => setF({ ...f, all: false })} testID="rq-union" />
              <Chip label="UNION ALL" selected={f.all} onPress={() => setF({ ...f, all: true })} testID="rq-all" />
              <Chip label="Count the depth" selected={f.depth} onPress={() => setF({ ...f, depth: !f.depth })} testID="rq-depth" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="rq-sql">
              {r.sql}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The table as a graph with ${r.input.edges.length} arrows. New in this round: ${text(round.added)}.`}
            >
              <Graph r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="+" label="new in this round" />
              <LegendItem color={c.secondary} mark="○" label="found before" />
              <LegendItem color={c.warning} mark="→" label="rows joined in this round" />
            </Row>
            <StepControls s={s} note={round.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Round by round</T>
            <MonoTable
              label="New rows, dropped rows and rows in the result after every round"
              testID="rq-table"
              header={['round', 'total', 'new', ...(r.input.all ? [] : ['dropped'])]}
              rows={r.rounds.map((x, i) => [String(x.n), String(r.rounds.slice(0, i + 1).reduce((n, y) => n + y.added.length, 0)), text(x.added), ...(r.input.all ? [] : [text(x.dropped)])])}
            />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="rq-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">The first SELECT runs once. The second runs again and again, and each time it sees only the rows of the round before, not the whole result.</T>
            <T variant="small">The query ends when a round adds nothing. In a tree or any table without loops this always happens.</T>
            <T variant="small">With a loop, use UNION on the names alone, or stop at a depth. UNION together with a depth column does not help, because every visit has a new depth.</T>
            <T variant="small">An ordinary join goes a fixed number of steps. Only recursion can follow a path of any length: managers of managers, parts of parts, flights with changes.</T>
            <T variant="caption" tone="faint">
              The steps are those that the PostgreSQL manual describes. SQL promises no order for the rows; the lab lists them in the order they are found. SQL Server leaves out the word RECURSIVE and allows only UNION ALL. The lab stops at 400 rows.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="recursql" />
      </Stack>
    </Screen>
  );
}
