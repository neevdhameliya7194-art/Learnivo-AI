import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseInfoFlow, solveInfoFlow, type InfoFlowResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; calls: string; loc: string }[] = [
  {
    label: 'Structure chart with a log',
    calls: 'main > read process print; process > validate compute; compute > log; print > log',
    loc: 'main 40, read 25, process 60, print 30, validate 20, compute 80, log 10',
  },
  { label: 'Shared module, no LOC', calls: 'a > b c; d > b; b > e f g', loc: '' },
  { label: 'Mutual recursion', calls: 'main > parse; parse > expr; expr > term; term > expr', loc: 'main 15, parse 30, expr 45, term 35' },
];

/** Where each module is drawn: its level, or its distance from a top module when there is a cycle. */
function rowsOf(r: InfoFlowResult): string[][] {
  const place = new Map<string, number>();
  if (!r.cycle) for (const row of r.rows) place.set(row.module, row.level!);
  else {
    const roots = r.rows.filter((x) => x.fanIn === 0).map((x) => x.module);
    const queue = roots.length ? [...roots] : [r.modules[0]!];
    for (const m of queue) place.set(m, 0);
    for (let i = 0; i < queue.length; i++) {
      const m = queue[i]!;
      for (const n of r.rows.find((x) => x.module === m)!.callees)
        if (!place.has(n)) {
          place.set(n, place.get(m)! + 1);
          queue.push(n);
        }
    }
    for (const m of r.modules) if (!place.has(m)) place.set(m, 0);
  }
  const depth = Math.max(...place.values()) + 1;
  return Array.from({ length: depth }, (_, k) => r.modules.filter((m) => place.get(m) === k));
}

/** The call graph drawn top-down as a structure chart; the most complex module is outlined. */
function Chart({ r, width }: { r: InfoFlowResult; width: number }) {
  const { c } = useTheme();
  const levels = rowsOf(r);
  const gapY = 74;
  const boxH = 34;
  const h = levels.length * gapY + 10;
  const pos = new Map<string, { x: number; y: number; w: number }>();
  levels.forEach((ms, k) => {
    const slot = width / ms.length;
    const w = Math.min(96, slot - 8);
    ms.forEach((m, i) => pos.set(m, { x: slot * i + slot / 2, y: 12 + k * gapY, w }));
  });
  return (
    <Svg width={width} height={h}>
      <G>
        {r.input.calls.map(([a, b]) => {
          const p = pos.get(a)!;
          const q = pos.get(b)!;
          const down = q.y > p.y;
          const x1 = p.x;
          const y1 = down ? p.y + boxH : p.y;
          const x2 = q.x;
          const y2 = down ? q.y : q.y + boxH;
          const len = Math.hypot(x2 - x1, y2 - y1) || 1;
          const ux = (x2 - x1) / len;
          const uy = (y2 - y1) / len;
          const head = `${x2},${y2} ${x2 - 8 * ux - 4 * uy},${y2 - 8 * uy + 4 * ux} ${x2 - 8 * ux + 4 * uy},${y2 - 8 * uy - 4 * ux}`;
          return (
            <G key={`${a}>${b}`}>
              <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={down ? c.text : c.danger} strokeWidth={1.5} strokeDasharray={down ? undefined : '5 3'} />
              <Polygon points={head} fill={down ? c.text : c.danger} />
            </G>
          );
        })}
      </G>
      <G>
        {r.rows.map((row) => {
          const p = pos.get(row.module)!;
          const worst = row.module === r.worst && (row.hk ?? row.flow) > 0;
          return (
            <G key={row.module}>
              <Rect x={p.x - p.w / 2} y={p.y} width={p.w} height={boxH} rx={6} fill={c.card} />
              <Rect
                x={p.x - p.w / 2}
                y={p.y}
                width={p.w}
                height={boxH}
                rx={6}
                fill={worst ? c.warning : c.accent}
                fillOpacity={worst ? 0.25 : 0.15}
                stroke={worst ? c.warning : c.accent}
                strokeWidth={worst ? 3 : 1.5}
              />
              <SvgText x={p.x} y={p.y + 14} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
                {row.module}
              </SvgText>
              <SvgText x={p.x} y={p.y + 27} fontSize={9} textAnchor="middle" fill={c.text}>
                {`in ${row.fanIn} · out ${row.fanOut}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function InfoFlowLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [calls, setCalls] = useState(e0.calls);
  const [loc, setLoc] = useState(e0.loc);
  const [width, setWidth] = useState(320);
  const parsed = parseInfoFlow(calls, loc);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<InfoFlowResult>(() => solveInfoFlow(parseInfoFlow(e0.calls, e0.loc).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInfoFlow(parsed.values));
  const r = last;
  const hasLoc = r.input.loc !== null;

  return (
    <Screen title="Information flow metrics" subtitle="Fan-in and fan-out of every module in a call graph, (fan-in × fan-out)², the Henry–Kafura complexity, and the depth and width of the structure chart." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={calls === e.calls && loc === e.loc}
                  onPress={() => {
                    setCalls(e.calls);
                    setLoc(e.loc);
                  }}
                  testID={`if-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Calls: caller > modules it calls, separated by ;" value={calls} onChangeText={setCalls} autoCapitalize="none" multiline testID="if-calls" />
            <Input label="Lines of code per module (optional)" value={loc} onChangeText={setLoc} autoCapitalize="none" testID="if-loc" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="if-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="if-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="if-shape">
              {r.cycle
                ? 'The calls form a cycle (recursion), so the chart has no well-defined depth or width.'
                : `The chart is ${r.depth} level${r.depth === 1 ? '' : 's'} deep and ${r.width} module${r.width === 1 ? '' : 's'} wide at its widest.`}
            </T>
            {r.totalHk !== null ? (
              <T variant="small" testID="if-total">
                {`Total Henry–Kafura complexity of the program: ${r.totalHk}.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every module</T>
            <MonoTable
              label="Fan-in, fan-out and complexity of every module"
              header={hasLoc ? ['Module', 'In', 'Out', '(in×out)²', 'LOC', 'HK', 'Level'] : ['Module', 'In', 'Out', '(in×out)²', 'Level']}
              rows={r.rows.map((x) => {
                const lv = x.level === null ? 'cycle' : String(x.level);
                return hasLoc ? [x.module, String(x.fanIn), String(x.fanOut), String(x.flow), String(x.loc), String(x.hk), lv] : [x.module, String(x.fanIn), String(x.fanOut), String(x.flow), lv];
              })}
              testID="if-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The structure chart</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Call graph of ${r.modules.length} modules drawn top-down. ${r.rows.map((x) => `${x.module}: fan-in ${x.fanIn}, fan-out ${x.fanOut}`).join('. ')}.`}
            >
              <Chart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▢" label="Module (in = fan-in, out = fan-out)" />
              <LegendItem color={c.warning} mark="▣" label="Most complex" />
              <LegendItem color={c.text} mark="→" label="Calls" />
              <LegendItem color={c.danger} mark="┄" label="Call back up (cycle)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Fan-in is how many distinct modules call a module; fan-out is how many distinct modules it calls. High fan-in means good reuse; high fan-out means the module coordinates a lot and is harder to change.'}</T>
            <T variant="small">{'Henry–Kafura: complexity = length × (fan-in × fan-out)². Squaring makes a module that both gathers and spreads information stand out; a top module (fan-in 0) or a leaf (fan-out 0) scores 0.'}</T>
            <T variant="small">{'Depth is the number of levels in the structure chart and width the most modules on one level. A good design keeps fan-out moderate (about 7 or fewer) and fan-in high in the lower levels.'}</T>
            <T variant="caption" tone="faint">
              {'Calls only: the original metric also counts data read from and written to global structures and parameters, which this lab leaves out. Self-calls are not allowed; a call that is typed twice counts once.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="infoflow" />
      </Stack>
    </Screen>
  );
}
