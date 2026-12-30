import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { ZORDER_EXAMPLES, mortonCell, mortonKey, parseZorder, solveZorder, type ZorderResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { bits: number; cell: string; xs: string; ys: string };

/** The map with y growing downwards, every key, the curve through the keys and the window. */
function MapGrid({ r, width }: { r: ZorderResult; width: number }) {
  const { c } = useTheme();
  const { side } = r;
  const { bits, x1, x2, y1, y2, x, y } = r.input;
  const left = 20;
  const w = Math.min(Math.max(width, 260), 400);
  const s = (w - left - 2) / side;
  const at = (v: number) => left + (v + 0.5) * s;
  const top = (v: number) => 18 + (v + 0.5) * s;
  const path = Array.from({ length: side * side }, (_, z) => mortonCell(z, bits)).map((q) => `${at(q.x).toFixed(1)},${top(q.y).toFixed(1)}`).join(' ');
  const every = side === 16 ? 5 : 1;
  const small = side === 16;
  return (
    <Svg width={w} height={18 + side * s + 2}>
      <G>
        {Array.from({ length: side }, (_, i) =>
          i % every ? null : (
            <G key={i}>
              <SvgText x={at(i)} y={12} fontSize={11} textAnchor="middle" fill={c.textMuted}>
                {String(i)}
              </SvgText>
              <SvgText x={left - 6} y={top(i) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
                {String(i)}
              </SvgText>
            </G>
          ),
        )}
        {Array.from({ length: side * side }, (_, k) => {
          const [i, j] = [k % side, Math.floor(k / side)];
          const inside = i >= x1 && i <= x2 && j >= y1 && j <= y2;
          return <Rect key={k} x={left + i * s} y={18 + j * s} width={s} height={s} fill={inside ? c.accent : c.textMuted} fillOpacity={inside ? 0.28 : 0.04} stroke={c.border} strokeWidth={1} />;
        })}
        <Polyline points={path} fill="none" stroke={c.secondary} strokeWidth={small ? 1.2 : 1.6} strokeOpacity={small ? 0.8 : 0.45} />
        <Rect x={left + x * s + 1.5} y={18 + y * s + 1.5} width={s - 3} height={s - 3} fill="none" stroke={c.warning} strokeWidth={2.5} />
        {small ? (
          <Circle cx={at(x)} cy={top(y)} r={3} fill={c.warning} />
        ) : (
          Array.from({ length: side * side }, (_, k) => {
            const [i, j] = [k % side, Math.floor(k / side)];
            return (
              <SvgText key={k} x={at(i)} y={top(j) + 4.5} fontSize={13} fontWeight={i === x && j === y ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {String(mortonKey(i, j, bits))}
              </SvgText>
            );
          })
        )}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ bits: e.bits, cell: e.cell, xs: e.xs, ys: e.ys });
const START = pickFields(ZORDER_EXAMPLES[0]);
const solve = (f: Fields) => {
  const v = parseZorder(f.bits, f);
  return v.values ? { r: solveZorder(v.values) } : { error: v.error };
};
const SIZES = [2, 3, 4];
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export default function ZorderLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ZorderResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { x, y, bits } = r.input;
  const runs = r.runs.map(([a, b]) => (a === b ? String(a) : `${a}–${b}`));
  const better = r.zPages < r.rowPages ? 'Z-order reads fewer pages here.' : r.zPages > r.rowPages ? 'Row order reads fewer pages here.' : 'Both read the same number of pages here.';

  return (
    <Screen title="Z-order index" subtitle="Turn two map coordinates into one key, so an ordinary index can search an area." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ZORDER_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`zo-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SIZES.map((b) => (
                <Chip key={b} label={`${2 ** b} × ${2 ** b} map`} selected={f.bits === b} onPress={() => setF({ ...f, bits: b })} testID={`zo-bits-${b}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 90, flexGrow: 1 }}>
                <Input label="Cell: x y" value={f.cell} onChangeText={(t) => setF({ ...f, cell: t })} autoCorrect={false} testID="zo-cell" />
              </View>
              <View style={{ flexBasis: 110, flexGrow: 1 }}>
                <Input label="Window x: from to" value={f.xs} onChangeText={(t) => setF({ ...f, xs: t })} autoCorrect={false} testID="zo-xs" />
              </View>
              <View style={{ flexBasis: 110, flexGrow: 1 }}>
                <Input label="Window y: from to" value={f.ys} onChangeText={(t) => setF({ ...f, ys: t })} autoCorrect={false} testID="zo-ys" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="zo-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="zo-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The map and its keys</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`An ${r.side} by ${r.side} map with a zigzag line through the keys in order. The window covers ${r.cells} cells.`} style={{ alignItems: 'center' }}>
              <MapGrid r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="Z" label="keys in order" />
              <LegendItem color={c.accent} mark="■" label="window" />
              <LegendItem color={c.warning} mark="□" label="your cell" />
            </Row>
            <T variant="small" testID="zo-key">{`x = ${x} is ${r.xBits} and y = ${y} is ${r.yBits} in binary. Taking one bit in turn, y first, gives ${r.zBits} = ${r.z}.`}</T>
            <T variant="small" tone="muted">
              x grows to the right and y grows downwards.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Searching the window</T>
            <T variant="small" testID="zo-runs">{`Exact runs: ${runs.join(', ')}.`}</T>
            <T variant="small" testID="zo-scan">{`One simple scan from the smallest key ${r.zMin} to the largest ${r.zMax} reads ${r.zMax - r.zMin + 1} cells, ${r.extra ? `${r.extra} of them outside the window` : 'all of them inside the window'}.`}</T>
            <MonoTable label="Z-order and row order compared" header={['', 'Z-order', 'Row order']} rows={[['Runs', String(r.runs.length), String(r.rowRuns.length)], ['Pages read', String(r.zPages), String(r.rowPages)]]} testID="zo-table" />
            <T variant="small" testID="zo-pages">{`With 4 cells on a disk page, Z-order touches ${plural(r.zPages, 'page')} and row order (one row after another) ${plural(r.rowPages, 'page')}. ${better}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A B+ tree sorts by one key only. Taking the bits of x and y in turn gives one key that respects both, so nearby cells usually have nearby keys.'}</T>
            <T variant="small">{'A square whose side is a power of 2, lined up with the grid, is always one run. Other windows split into several runs, and the curve sometimes jumps a long way between neighbours.'}</T>
            <T variant="small">{'If searches are mostly along one row, plain row order is better.'}</T>
            <T variant="caption" tone="faint">
              {`Limits: whole-number cells on a map up to 16 × 16 (${bits} bits each here), one record in each cell and 4 cells on a page. Real systems use 32 bits or more, and jump over the gaps between runs.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="zorder" />
      </Stack>
    </Screen>
  );
}
