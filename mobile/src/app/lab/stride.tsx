import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseStride, solveStride, stSig, type StrideResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; procs: string; quanta: string; big: string; seed: string }[] = [
  { label: 'A 100, B 50, C 250', procs: 'A 100\nB 50\nC 250', quanta: '16', big: '10000', seed: '7' },
  { label: 'Two equal jobs', procs: 'A 100\nB 100', quanta: '20', big: '10000', seed: '3' },
  { label: 'Four jobs, 3 : 2 : 1 : 1', procs: 'W 3\nX 2\nY 1\nZ 1', quanta: '28', big: '6', seed: '11' },
  { label: '200 quanta, 1 : 9', procs: 'Small 10\nBig 90', quanta: '200', big: '90', seed: '42' },
];

function useColours() {
  const { c } = useTheme();
  return [c.accent, c.secondary, c.warning, c.success, c.danger, c.text, c.accent, c.secondary];
}

/** Two timelines, stride above lottery, one block per quantum coloured and named by its process. */
function Timeline({ r, width, at }: { r: StrideResult; width: number; at: number }) {
  const { c } = useTheme();
  const cols = useColours();
  const w = Math.min(width, 360);
  const left = 54;
  const q = r.input.quanta;
  const bw = (w - left - 6) / q;
  const lane = 30;
  const h = 2 * lane + 44;
  const names = r.input.procs.map((p) => p.name);
  const lanes: { label: string; y: number; who: (i: number) => number }[] = [
    { label: 'Stride', y: 18, who: (i) => r.steps[i]!.run },
    { label: 'Lottery', y: 18 + lane + 10, who: (i) => r.steps[i]!.lotteryRun },
  ];
  return (
    <Svg width={w} height={h}>
      <G>
        {lanes.map((l) => (
          <G key={l.label}>
            <SvgText x={4} y={l.y + lane / 2 + 4} fontSize={10} fill={c.text}>
              {l.label}
            </SvgText>
            {r.steps.map((_, i) => {
              const p = l.who(i);
              return (
                <G key={i}>
                  <Rect x={left + i * bw} y={l.y} width={bw} height={lane} fill={cols[p]!} fillOpacity={0.35} stroke={i === at ? c.text : c.bg} strokeWidth={i === at ? 2 : bw > 4 ? 0.6 : 0} />
                  {bw >= 11 ? (
                    <SvgText x={left + (i + 0.5) * bw} y={l.y + lane / 2 + 4} fontSize={bw >= 16 ? 10 : 8} fill={c.text} textAnchor="middle">
                      {names[p]!.slice(0, bw >= 22 ? 3 : 1)}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </G>
        ))}
        <Line x1={left} y1={h - 14} x2={left + q * bw} y2={h - 14} stroke={c.textMuted} strokeWidth={0.8} />
        <SvgText x={left} y={h - 2} fontSize={9} fill={c.text}>
          0
        </SvgText>
        <SvgText x={left + q * bw} y={h - 2} fontSize={9} fill={c.text} textAnchor="end">
          {`${q} quanta`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** Fair share, stride and lottery quanta per process as grouped bars. */
function Shares({ r, width }: { r: StrideResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const h = 170;
  const base = h - 34;
  const top = 18;
  const most = Math.max(...r.rows.flatMap((x) => [x.expected, x.strideGot, x.lotteryGot]), 1);
  const group = (w - 20) / r.rows.length;
  const bar = Math.min(16, (group - 10) / 3);
  const y = (v: number) => base - (v / most) * (base - top);
  const kinds: { key: 'expected' | 'strideGot' | 'lotteryGot'; colour: string }[] = [
    { key: 'expected', colour: c.textMuted },
    { key: 'strideGot', colour: c.accent },
    { key: 'lotteryGot', colour: c.warning },
  ];
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={10} y1={base} x2={w - 10} y2={base} stroke={c.textMuted} strokeWidth={0.8} />
        {r.rows.map((row, g) => {
          const x0 = 10 + g * group + (group - 3 * bar) / 2;
          return (
            <G key={row.name}>
              {kinds.map((k, j) => (
                <G key={k.key}>
                  <Rect x={x0 + j * bar} y={y(row[k.key])} width={bar - 2} height={Math.max(base - y(row[k.key]), 0.5)} fill={k.colour} fillOpacity={0.55} stroke={k.colour} strokeWidth={1} />
                  <SvgText x={x0 + j * bar + (bar - 2) / 2} y={y(row[k.key]) - 4} fontSize={8} fill={c.text} textAnchor="middle">
                    {stSig(row[k.key])}
                  </SvgText>
                </G>
              ))}
              <SvgText x={x0 + 1.5 * bar} y={base + 14} fontSize={10} fill={c.text} textAnchor="middle">
                {row.name}
              </SvgText>
              <SvgText x={x0 + 1.5 * bar} y={base + 26} fontSize={8} fill={c.text} textAnchor="middle">
                {`${row.tickets} t`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function StrideLab() {
  const { c } = useTheme();
  const cols = useColours();
  const e0 = EXAMPLES[0]!;
  const [procs, setProcs] = useState(e0.procs);
  const [quanta, setQuanta] = useState(e0.quanta);
  const [big, setBig] = useState(e0.big);
  const [seed, setSeed] = useState(e0.seed);
  const [width, setWidth] = useState(320);
  const parsed = parseStride(procs, quanta, big, seed);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StrideResult>(() => solveStride(parseStride(e0.procs, e0.quanta, e0.big, e0.seed).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStride(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const names = r.input.procs.map((p) => p.name);
  const runner = r.rows[step.run]!;
  const winner = r.rows[step.lotteryRun]!;
  const note = `Quantum ${step.t}: passes ${names.map((n, i) => `${n} ${stSig(step.passBefore[i]!)}`).join(', ')}. ${runner.name} has the smallest${step.passBefore.filter((p) => p === step.passBefore[step.run]).length > 1 ? ' (a tie, so the first listed)' : ''} and runs; its pass becomes ${stSig(step.passBefore[step.run]! + runner.stride)}. Lottery draws ticket ${step.ticket}, held by ${winner.name} (${winner.from}–${winner.to}).`;

  return (
    <Screen title="Stride and lottery scheduling" subtitle="Proportional-share CPU scheduling: each process gets a share of the CPU in proportion to its tickets, exactly with stride scheduling or on average with a lottery." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={procs === e.procs && quanta === e.quanta && big === e.big && seed === e.seed}
                  onPress={() => {
                    setProcs(e.procs);
                    setQuanta(e.quanta);
                    setBig(e.big);
                    setSeed(e.seed);
                  }}
                  testID={`sp-example-${n}`}
                />
              ))}
            </Row>
            <Input label="Processes and tickets (one per line, e.g. A 100)" value={procs} onChangeText={setProcs} multiline testID="sp-procs" />
            <Input label="Time slices (quanta) to run" value={quanta} onChangeText={setQuanta} keyboardType="number-pad" testID="sp-quanta" />
            <Input label="Large number L (stride = L ÷ tickets)" value={big} onChangeText={setBig} keyboardType="number-pad" testID="sp-big" />
            <Input label="Lottery seed (same seed, same draws)" value={seed} onChangeText={setSeed} keyboardType="number-pad" testID="sp-seed" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="sp-working">
              {`Total ${r.total} tickets. Strides L ÷ tickets: ${r.rows.map((x) => `${x.name} ${stSig(r.input.big)} ÷ ${x.tickets} = ${stSig(x.stride)}`).join('; ')}. Along the way stride scheduling was never more than ${stSig(r.strideMaxGap)} quanta from any fair share; the lottery strayed up to ${stSig(r.lotteryMaxGap)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who runs in each quantum</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Two timelines of ${r.input.quanta} quanta. Stride: ${r.steps
                .slice(0, 24)
                .map((x) => names[x.run])
                .join(' ')}${r.steps.length > 24 ? ' …' : ''}. Lottery: ${r.steps
                .slice(0, 24)
                .map((x) => names[x.lotteryRun])
                .join(' ')}${r.steps.length > 24 ? ' …' : ''}.`}
            >
              <Timeline r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.md}>
              {r.rows.map((row, i) => (
                <LegendItem key={row.name} color={cols[i]!} mark={row.name.slice(0, 1)} label={`${row.name}: ${row.tickets} tickets`} />
              ))}
            </Row>
            <StepControls s={s} note={note} />
            <MonoTable
              label="Pass values before the current quantum"
              header={['Process', 'Tickets', 'Stride', 'Pass now', 'Tickets held']}
              rows={r.rows.map((row, i) => [row.name, String(row.tickets), stSig(row.stride), stSig(step.passBefore[i]!), `${row.from}–${row.to}`])}
              testID="sp-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Share of the CPU</T>
            <View style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={r.rows.map((row) => `${row.name}: fair ${stSig(row.expected)}, stride ${row.strideGot}, lottery ${row.lotteryGot}`).join('; ')}>
              <Shares r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.textMuted} mark="▮" label="Fair share" />
              <LegendItem color={c.accent} mark="▮" label="Stride" />
              <LegendItem color={c.warning} mark="▮" label="Lottery" />
            </Row>
            <MonoTable
              label="Quanta received by each process"
              header={['Process', 'Share', 'Fair', 'Stride', 'Lottery']}
              rows={r.rows.map((row) => [row.name, `${stSig(row.share * 100)}%`, stSig(row.expected), String(row.strideGot), String(row.lotteryGot)])}
              testID="sp-shares"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Tickets say how big a share each process should get: share = tickets ÷ total tickets.'}</T>
            <T variant="small">{'Lottery scheduling draws a random winning ticket every quantum. It needs almost no state and handles new jobs easily, but it is fair only on average: over n quanta a share is typically off by about √n.'}</T>
            <T variant="small">{'Stride scheduling is the deterministic version: stride = L ÷ tickets, run the smallest pass, add the stride. Every pass stays within one stride of the others, so shares are exact after each full cycle.'}</T>
            <T variant="caption" tone="faint">
              {'All processes are ready from the start and use their whole quantum. A process that joins later should start at the current smallest pass, or it would hog the CPU. The lottery uses a seeded generator (mulberry32) so the example can be repeated; a real kernel draws fresh random numbers. Linux CFS uses the same idea with virtual runtime.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stride" />
      </Stack>
    </Screen>
  );
}
