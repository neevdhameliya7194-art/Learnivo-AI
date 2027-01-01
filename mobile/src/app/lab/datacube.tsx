import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseDatacube, showCubeValue, solveDatacube, type CubeMode, type DatacubeResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Region and year', table: 'region year sales\nNorth 2025 10\nNorth 2026 20\nSouth 2025 5\nSouth 2026 15' },
  { label: 'Three columns', table: 'region item year sales\nNorth Pen 2025 10\nNorth Pen 2026 12\nNorth Ink 2025 7\nSouth Pen 2025 5\nSouth Ink 2026 9' },
  { label: 'Date parts', table: 'year month sales\n2025 Nov 40\n2025 Dec 55\n2026 Jan 30\n2026 Feb 35\n2026 Feb 5' },
];
const MODES: { id: CubeMode; label: string }[] = [
  { id: 'rollup', label: 'ROLLUP' },
  { id: 'cube', label: 'CUBE' },
];

/** The lattice of groupings: finest on top, the grand total at the bottom, one column fewer along each line. */
function Lattice({ r, width }: { r: DatacubeResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.dims.length;
  const size = (keep: readonly boolean[]) => keep.filter(Boolean).length;
  const at = r.groupings.map((g) => {
    const level = r.groupings.filter((h) => size(h.keep) === size(g.keep));
    return { x: ((level.indexOf(g) + 0.5) / level.length) * width, y: 26 + (n - size(g.keep)) * 74 };
  });
  const box = Math.min(width / (n === 3 ? 3 : 2) - 8, 150);
  return (
    <Svg width={width} height={26 + n * 74 + 28}>
      {r.groupings.flatMap((g, i) =>
        r.groupings.map((h, j) =>
          size(h.keep) === size(g.keep) - 1 && h.keep.every((k, d) => !k || g.keep[d]) ? (
            <Line key={`${i}-${j}`} x1={at[i]!.x} y1={at[i]!.y + 20} x2={at[j]!.x} y2={at[j]!.y - 20} stroke={g.used && h.used ? c.accent : c.textMuted} strokeWidth={g.used && h.used ? 2 : 1} strokeDasharray={g.used && h.used ? undefined : '4 4'} />
          ) : null,
        ),
      )}
      {r.groupings.map((g, i) => (
        <G key={g.name}>
          <Rect x={at[i]!.x - box / 2} y={at[i]!.y - 20} width={box} height={40} rx={8} fill={c.bgElevated} />
          <Rect x={at[i]!.x - box / 2} y={at[i]!.y - 20} width={box} height={40} rx={8} fill={c.accent} fillOpacity={g.used ? 0.18 : 0} stroke={g.used ? c.accent : c.textMuted} strokeWidth={g.used ? 2 : 1} strokeDasharray={g.used ? undefined : '4 4'} />
          <SvgText x={at[i]!.x} y={at[i]!.y - 2} fontSize={Math.max(7, Math.min(11.5, (box * 1.95) / g.name.length))} fontWeight="700" textAnchor="middle" fill={c.text}>
            {g.name}
          </SvgText>
          <SvgText x={at[i]!.x} y={at[i]!.y + 13} fontSize={11} textAnchor="middle" fill={c.text}>
            {g.used ? `${g.rows.length} row${g.rows.length === 1 ? '' : 's'}` : 'not computed'}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function DatacubeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [table, setTable] = useState(e0.table);
  const [mode, setMode] = useState<CubeMode>('rollup');
  const [width, setWidth] = useState(320);
  const parsed = parseDatacube({ table, mode });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DatacubeResult>(() => solveDatacube(parseDatacube({ table: e0.table, mode: 'rollup' }).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDatacube(parsed.values));
  const r = last;
  const used = r.groupings.filter((g) => g.used);

  return (
    <Screen title="Data cube: ROLLUP and CUBE" subtitle="One query that returns the details, the subtotals and the grand total together." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={table === x.table} onPress={() => setTable(x.table)} testID={`dc-example-${i}`} />
              ))}
            </Row>
            <Input label="Table: column names, then one row on each line" value={table} onChangeText={setTable} multiline numberOfLines={6} autoCorrect={false} testID="dc-table" />
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`dc-mode-${m.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              The last column is the amount that is added up.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Groupings from finest to the grand total. ${r.groupings.map((g) => `${g.name}: ${g.used ? `${g.rows.length} rows` : 'not computed'}`).join('; ')}.`}
            >
              <Lattice r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▭" label="In the result" />
              <LegendItem color={c.textMuted} mark="┄" label="Left out by ROLLUP" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What the query returns</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="dc-sql">
              {r.sql}
            </T>
            <MonoTable label="Rows of the result" header={[...r.input.dims, 'sum', 'rows']} rows={used.flatMap((g) => g.rows.map((x) => [...x.keys.map((k) => k ?? 'NULL'), showCubeValue(x.total), String(x.count)]))} testID="dc-rows" />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="dc-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">ROLLUP(a, b, c) gives n + 1 groupings: (a, b, c), (a, b), (a) and (). It suits columns that nest, such as year then month, and the order matters. CUBE(a, b, c) gives all 2ⁿ groupings, and the order does not matter.</T>
            <T variant="small">NULL in a result row means “all values of this column”. If the table itself can hold NULL, use GROUPING(column): it is 1 on a subtotal row and 0 otherwise.</T>
            <T variant="small">A coarser total can be added up from a finer one, following a line downwards. That is how a warehouse avoids reading the table again. It works for SUM, COUNT, MIN and MAX, but an average needs its sum and count.</T>
            <T variant="caption" tone="faint">
              Shown here: SUM over 2 or 3 columns and up to 12 rows. MySQL writes GROUP BY a, b WITH ROLLUP and has no CUBE. The row order is this page’s choice; SQL promises none without ORDER BY.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="datacube" />
      </Stack>
    </Screen>
  );
}
