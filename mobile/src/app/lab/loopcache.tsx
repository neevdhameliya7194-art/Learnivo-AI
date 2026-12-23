import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { LOOP_PROGRAMS, loopAnswer, loopPercent, parseLoops, solveLoops, type LoopInput, type LoopProgram, type LoopRun } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const BASE = { n: '16', line: '4', lines: '8', ways: '8', block: '4' };
const EXAMPLES = [
  { label: 'Small cache', ...BASE },
  { label: 'A column fits', ...BASE, lines: '16', ways: '16' },
  { label: 'Direct mapped', ...BASE, lines: '16', ways: '1' },
  { label: 'Long lines', ...BASE, n: '24', line: '8', lines: '32', ways: '4', block: '8' },
];

/** One square for each element; the darker, the more often it missed. */
function MissMap({ run, n, line, width }: { run: LoopRun; n: number; line: number; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 320);
  const cell = size / n;
  const most = Math.max(1, ...run.map);
  return (
    <Svg width={size} height={size}>
      {run.map.map((v, i) => {
        const x = (i % n) * cell;
        const y = Math.floor(i / n) * cell;
        return <Rect key={i} x={x + 0.5} y={y + 0.5} width={cell - 1} height={cell - 1} fill={v ? c.danger : c.accent} fillOpacity={v ? 0.25 + (0.7 * v) / most : 0.16} />;
      })}
      {/* Where a new cache line starts. */}
      {run.map.map((_, i) => (i % line === 0 ? <Line key={i} x1={(i % n) * cell} y1={Math.floor(i / n) * cell + 0.5} x2={(i % n) * cell} y2={(Math.floor(i / n) + 1) * cell - 0.5} stroke={c.text} strokeWidth={1.5} /> : null))}
    </Svg>
  );
}

export default function LoopCacheLab() {
  const { c } = useTheme();
  const [f, setF] = useState(BASE);
  const [picked, setPicked] = useState<LoopProgram>('columns');
  const [width, setWidth] = useState(320);
  const parsed = parseLoops(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveLoops(parseLoops(BASE).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveLoops(parsed.values));
  const run = r.runs.find((x) => x.id === picked) ?? r.runs[1]!;
  const program = LOOP_PROGRAMS.find((p) => p.id === run.id)!;
  const { n, line } = r.input;
  const most = Math.max(...run.map);
  const field = (key: keyof LoopInput, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} keyboardType="number-pad" testID={`lc-${key}`} />
    </View>
  );

  return (
    <Screen title="Cache-friendly loops" subtitle="Another order of the loops gives the same result, but many times fewer cache misses." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`lc-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('n', 'Matrix size n')}
              {field('block', 'Block size b')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('line', 'Numbers in a line')}
              {field('lines', 'Lines in cache')}
              {field('ways', 'Ways')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {r.runs.map((x) => (
                <Chip key={x.id} label={LOOP_PROGRAMS.find((p) => p.id === x.id)!.name} selected={x.id === run.id} onPress={() => setPicked(x.id)} testID={`lc-run-${x.id}`} />
              ))}
            </Row>
            <T variant="h3" testID="lc-answer" accessibilityLiveRegion="polite">
              {loopAnswer(run, r)}
            </T>
            <T variant="mono" testID="lc-code">
              {program.code}
            </T>
            <T variant="small">{program.note}</T>
            <T variant="smallStrong">{`Misses at every element of ${run.mapOf}`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Matrix ${run.mapOf} with ${n} rows and columns. ${run.map.filter((v) => v > 0).length} of ${n * n} elements missed at least once; the most misses at one element are ${most}.`}
              style={{ alignItems: 'center' }}
            >
              <MissMap run={run} n={n} line={line} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="■" label={most > 1 ? `missed (up to ${most} times)` : 'missed'} />
              <LegendItem color={c.accent} mark="■" label="always a hit" />
              <LegendItem color={c.text} mark="|" label="new cache line" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">All programs on this cache</T>
            <MonoTable
              label="Misses of every program, in all and for each matrix"
              header={['Program', 'misses', 'rate %', 'A', 'B', 'C']}
              rows={r.runs.map((x) => [LOOP_PROGRAMS.find((p) => p.id === x.id)!.name, String(x.misses), String(loopPercent(x)), ...x.by.map((v) => (v ? String(v) : '–'))])}
              testID="lc-table"
            />
            {r.runs.length < LOOP_PROGRAMS.length ? (
              <T variant="caption" tone="muted">
                The matrix products are shown up to n = 24.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">C and Java programs keep the numbers of one row together, so the inner loop should run along a row. Fortran and MATLAB keep columns together: there it is the other way round.</T>
            <T variant="small">Going along rows, only the first number of each line misses: n²/L misses for lines of L numbers. Going down columns, all n² accesses miss as soon as the n lines of a column do not fit.</T>
            <T variant="small">Blocking (tiling) works on small squares that fit in the cache. Choose b so that all blocks in use fit together.</T>
            <T variant="small">With few ways, rows that lie a power of two apart fall into the same set and push each other out, even when the cache has room.</T>
            <T variant="caption" tone="faint">
              One level of cache with LRU, no prefetching and no other data. Loop variables and the running sum stay in registers. An update such as C += … counts as one access. Real processors fetch the next lines early, which helps the row order even more.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="loopcache" />
      </Stack>
    </Screen>
  );
}
