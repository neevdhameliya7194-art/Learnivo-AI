import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { fmtDram, parseDram, showDramTime, solveDram, type DramResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '2048 rows, 4 ms', rows: '2048', period: '4', row: '100', groups: '1' },
  { label: 'DDR4: 8K rows, 64 ms', rows: '8K', period: '64', row: '350', groups: '1' },
  { label: 'Small chip, 128 rows', rows: '128', period: '2', row: '60', groups: '1' },
  { label: '4 chips one after another', rows: '1024', period: '2', row: '100', groups: '4' },
];

const MAX_TICKS = 64;

/** One refresh period drawn twice (burst and distributed), and a zoom on the first few distributed refreshes. */
function Timelines({ r, width }: { r: DramResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const L = 6;
  const full = w - L - 6;
  const periodNs = r.input.periodMs * 1e6;
  const n = r.input.rows * r.input.groups;
  const ticks = Math.min(n, MAX_TICKS);
  const tickW = Math.max(1.5, ((r.input.rowNs * (n / ticks)) / periodNs) * full);
  const zoomN = Math.min(4, n);
  const zoomSpan = zoomN * r.intervalNs;
  const row = (y: number, label: string) => (
    <G>
      <SvgText x={L} y={y - 6} fontSize={11} fill={c.text}>
        {label}
      </SvgText>
      <Rect x={L} y={y} width={full} height={20} rx={3} fill={c.success} fillOpacity={0.14} stroke={c.border} />
    </G>
  );
  return (
    <Svg width={w} height={196}>
      {row(18, `Burst: one block of ${showDramTime(r.burstNs)} per ${fmtDram(r.input.periodMs)} ms`)}
      <Rect x={L} y={18} width={Math.max(2, (r.busyNs / periodNs) * full)} height={20} fill={c.danger} fillOpacity={0.6} />
      {row(70, `Distributed: ${n} refreshes spread evenly${n > MAX_TICKS ? `, drawn as ${ticks} marks` : ''}`)}
      {Array.from({ length: ticks }, (_, k) => (
        <Rect key={`t-${k}`} x={L + (k / ticks) * full} y={70} width={tickW} height={20} fill={c.danger} fillOpacity={0.6} />
      ))}
      {row(124, `Zoom: the first ${zoomN} refresh${zoomN === 1 ? '' : 'es'} (${showDramTime(zoomSpan)})`)}
      {Array.from({ length: zoomN }, (_, k) => (
        <G key={`z-${k}`}>
          <Rect x={L + ((k * r.intervalNs) / zoomSpan) * full} y={124} width={Math.max(1.5, (r.input.rowNs / zoomSpan) * full)} height={20} fill={c.danger} fillOpacity={0.6} />
          <Line x1={L + ((k * r.intervalNs) / zoomSpan) * full} y1={146} x2={L + ((k * r.intervalNs) / zoomSpan) * full} y2={152} stroke={c.text} />
        </G>
      ))}
      <SvgText x={L} y={166} fontSize={10} fill={c.text}>
        {`refresh ${showDramTime(r.input.rowNs)}, then free until the next one ${showDramTime(r.intervalNs)} later`}
      </SvgText>
      <SvgText x={L} y={186} fontSize={10} fill={c.text}>
        {`0 → ${fmtDram(r.input.periodMs)} ms (top two bars to the same scale)`}
      </SvgText>
    </Svg>
  );
}

export default function DramLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [rows, setRows] = useState(e0.rows);
  const [period, setPeriod] = useState(e0.period);
  const [rowNs, setRowNs] = useState(e0.row);
  const [groups, setGroups] = useState(e0.groups);
  const [width, setWidth] = useState(320);
  const parsed = parseDram(rows, period, rowNs, groups);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DramResult>(() => solveDram(parseDram(e0.rows, e0.period, e0.row, e0.groups).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDram(parsed.values));
  const r = last;

  return (
    <Screen title="DRAM refresh" subtitle="DRAM cells leak, so every row must be read and rewritten within the refresh period. How much time does that cost, and how is it spread out?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={rows === x.rows && period === x.period && rowNs === x.row && groups === x.groups}
                  onPress={() => {
                    setRows(x.rows);
                    setPeriod(x.period);
                    setRowNs(x.row);
                    setGroups(x.groups);
                  }}
                  testID={`dr-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Rows in each chip (8K = 8192)" value={rows} onChangeText={setRows} autoCapitalize="characters" testID="dr-rows" />
            <Input label="Refresh period (ms)" value={period} onChangeText={setPeriod} keyboardType="decimal-pad" testID="dr-period" />
            <Input label="Time to refresh one row (ns)" value={rowNs} onChangeText={setRowNs} keyboardType="decimal-pad" testID="dr-row" />
            <Input label="Chips refreshed one after another (1 = all at once)" value={groups} onChangeText={setGroups} keyboardType="number-pad" testID="dr-groups" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="dr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l, i) => (
              <T key={l} variant="small" testID={`dr-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One refresh period</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Burst refresh blocks ${showDramTime(r.burstNs)} at once; distributed refresh spends ${showDramTime(r.input.rowNs)} every ${showDramTime(r.intervalNs)}.`}>
              <Timelines r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="▮" label="refreshing (memory busy)" />
              <LegendItem color={c.success} mark="▭" label="free for reads and writes" />
            </Row>
            <MonoTable
              label="Burst and distributed refresh compared"
              header={['', 'Burst', 'Distributed']}
              rows={[
                ['Busy per period', showDramTime(r.busyNs), showDramTime(r.busyNs)],
                ['Longest block', showDramTime(r.burstNs), showDramTime(r.input.rowNs)],
                ['Blocks per period', '1', String(r.input.rows * r.input.groups)],
              ]}
              testID="dr-table"
            />
            <T variant="small" testID="dr-rate">
              {`${fmtDram(r.perSecond)} row refreshes every second.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'overhead = rows × row time ÷ period\ndistributed interval = period ÷ rows'}
            </T>
            <T variant="small">{'One refresh cycle refreshes a whole row (all its columns at once), so the cost depends on the number of rows, not on the capacity.'}</T>
            <T variant="small">{'Both schemes lose the same total time. Burst refresh freezes memory for a long stretch; distributed refresh makes each wait short, which is why it is normally used.'}</T>
            <T variant="caption" tone="faint">
              {'Simple model: each refresh blocks the whole memory for one row time. Real DRAMs refresh several banks per command and can hide some refresh behind other banks.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dram" />
      </Stack>
    </Screen>
  );
}
