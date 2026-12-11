import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseAmat, sig4, solveAmat, type AmatMode, type AmatResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; levels: string; memory: string; mode: AmatMode }[] = [
  { label: 'One cache', levels: '10 0.8', memory: '100', mode: 'hierarchical' },
  { label: 'L1 and L2', levels: '2 0.9, 10 0.8', memory: '100', mode: 'hierarchical' },
  { label: 'L1 and L2 at once', levels: '2 0.9, 10 0.8', memory: '100', mode: 'simultaneous' },
  { label: 'Three levels', levels: '1 0.95, 5 0.7, 20 0.6', memory: '120', mode: 'hierarchical' },
];

const pct = (x: number) => `${sig4(x * 100)}%`;

/** One row per level: the share of accesses it serves, and its share of the average time. */
function Bars({ r, width }: { r: AmatResult; width: number }) {
  const { c } = useTheme();
  const labelW = 92;
  const barW = Math.max(60, width - labelW - 8);
  const rowH = 46;
  return (
    <Svg width={width} height={r.rows.length * rowH + 4}>
      {r.rows.map((row, i) => {
        const y = 2 + i * rowH;
        const servedW = Math.max(1, row.served * barW);
        const shareW = Math.max(1, (row.share / r.amat) * barW);
        return (
          <G key={row.name}>
            <SvgText x={0} y={y + 14} fontSize={12} fontWeight="700" fill={c.text}>
              {row.name === 'Main memory' ? 'Memory' : row.name}
            </SvgText>
            <SvgText x={0} y={y + 30} fontSize={10} fill={c.text}>
              {`${sig4(row.cost)} ns each`}
            </SvgText>
            <Rect x={labelW} y={y + 3} width={barW} height={16} rx={4} fill={c.text} fillOpacity={0.06} />
            <Rect x={labelW} y={y + 3} width={servedW} height={16} rx={4} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1} />
            <SvgText x={labelW + 4} y={y + 15} fontSize={10} fontWeight="700" fill={c.text}>
              {`serves ${pct(row.served)}`}
            </SvgText>
            <Rect x={labelW} y={y + 22} width={barW} height={16} rx={4} fill={c.text} fillOpacity={0.06} />
            <Rect x={labelW} y={y + 22} width={shareW} height={16} rx={4} fill={c.warning} fillOpacity={0.35} stroke={c.warning} strokeWidth={1} />
            <SvgText x={labelW + 4} y={y + 34} fontSize={10} fontWeight="700" fill={c.text}>
              {`${sig4(row.share)} ns of the average (${pct(row.share / r.amat)})`}
            </SvgText>
            {i < r.rows.length - 1 ? <Line x1={0} y1={y + rowH - 3} x2={width} y2={y + rowH - 3} stroke={c.text} strokeOpacity={0.12} /> : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function AmatLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[1]!;
  const [levels, setLevels] = useState(e0.levels);
  const [memory, setMemory] = useState(e0.memory);
  const [mode, setMode] = useState<AmatMode>(e0.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseAmat(levels, memory, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AmatResult>(() => solveAmat(parseAmat(e0.levels, e0.memory, e0.mode).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAmat(parsed.values));
  const r = last;

  return (
    <Screen title="Average memory access time" subtitle="Caches in front of main memory: how many accesses each level serves, what each costs, and the average, searched one after another or all at once." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={levels === e.levels && memory === e.memory && mode === e.mode}
                  onPress={() => {
                    setLevels(e.levels);
                    setMemory(e.memory);
                    setMode(e.mode);
                  }}
                  testID={`amat-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Cache levels L1, L2…: access time in ns and hit ratio, separated by commas" value={levels} onChangeText={setLevels} autoCapitalize="none" autoCorrect={false} testID="amat-levels" />
            <Input label="Main memory access time (ns)" value={memory} onChangeText={setMemory} keyboardType="decimal-pad" testID="amat-memory" />
            <Row wrap gap={space.xs}>
              <Chip label="Hierarchical: one after another" selected={mode === 'hierarchical'} onPress={() => setMode('hierarchical')} testID="amat-hier" />
              <Chip label="Simultaneous: all at once" selected={mode === 'simultaneous'} onPress={() => setMode('simultaneous')} testID="amat-sim" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="amat-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="amat-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="amat-formula">
              {`${r.formula} = ${sig4(r.amat)} ns`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the time goes</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.rows.map((row) => `${row.name} serves ${pct(row.served)} of accesses at ${sig4(row.cost)} nanoseconds each, adding ${sig4(row.share)} nanoseconds`).join('. ')}
            >
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▬" label="Accesses served here" />
              <LegendItem color={c.warning} mark="▬" label="Share of the average time" />
            </Row>
            <MonoTable
              label="Each level: time, local hit ratio, accesses reaching it, accesses served, cost of one served access and its share of the average"
              header={['Level', 'Hit', 'Reach', 'Served', 'Cost', 'Adds']}
              rows={r.rows.map((row) => [row.name === 'Main memory' ? 'Mem' : row.name, sig4(row.hit), pct(row.reach), pct(row.served), `${sig4(row.cost)}`, sig4(row.share)])}
              testID="amat-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Hierarchical (look-through): every access pays L1, and only misses go on, so AMAT = t1 + m1 × (t2 + m2 × Tm). This is hit time + miss rate × miss penalty, applied level by level.'}</T>
            <T variant="small">{'Simultaneous (look-aside): all levels are searched at once, so an access served by a level costs only that level’s time: AMAT = h1·t1 + m1·h2·t2 + … + (m1·m2…)·Tm. It is never slower, but needs every level wired to the processor.'}</T>
            <T variant="small">{'Hit ratios here are local: L2’s ratio counts only the accesses that missed L1. The global miss ratio is the product of all the local miss ratios.'}</T>
            <T variant="caption" tone="faint">
              {'Reads only, one word per access: no block transfer time, write policies, TLB or page faults. Up to 4 cache levels; times in nanoseconds.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="amat" />
      </Stack>
    </Screen>
  );
}
