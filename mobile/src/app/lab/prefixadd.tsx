import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parsePrefix, prefixCost, PREFIX_NETS, solvePrefix, type PrefixInput, type PrefixResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Long carry', a: '181', b: '75' },
  { label: 'No carry', a: '170', b: '85' },
  { label: 'Everywhere', a: '255', b: '255' },
];

/** Columns are bits (bit 0 on the right), rows are stages. A big circle is a cell, a small one only passes on. */
function Net({ r, shown, width }: { r: PrefixResult; shown: number; width: number }) {
  const { c } = useTheme();
  const n = r.input.bits;
  const w = width / n;
  const x = (i: number) => width - (i + 0.5) * w;
  const gap = r.stages.length > 7 ? 26 : 44;
  const y = (row: number) => 58 + row * gap;
  const rad = Math.min(10, w * 0.4);
  const end = y(r.stages.length);
  const size = n === 16 ? 11 : 14;
  const bit = (v: number, i: number) => String(Math.floor(v / 2 ** i) % 2);
  const done = shown > r.stages.length;
  return (
    <Svg width={width} height={end + 48}>
      {r.rows[0]!.map((_, i) => (
          <G key={i}>
            <SvgText x={x(i)} y={13} fontSize={size} textAnchor="middle" fill={c.text}>
              {bit(r.input.a, i)}
            </SvgText>
            <SvgText x={x(i)} y={31} fontSize={size} textAnchor="middle" fill={c.text}>
              {bit(r.input.b, i)}
            </SvgText>
            <Line x1={x(i)} y1={y(0)} x2={x(i)} y2={end} stroke={c.textMuted} strokeWidth={1} strokeOpacity={0.6} />
          </G>
        ))}
      {r.stages.map((cells, k) => cells.map((cell) => <Line key={`${k}-${cell.at}`} x1={x(cell.from)} y1={y(k)} x2={x(cell.at)} y2={y(k + 1)} stroke={k + 1 === shown ? c.secondary : c.textMuted} strokeWidth={k + 1 === shown ? 2.5 : 1} />))}
      {r.rows.map((row, k) =>
        row.map((v, i) => {
          const cell = k === 0 || r.stages[k - 1]!.some((q) => q.at === i);
          const known = k <= shown;
          const q = cell ? rad : 3;
          return (
            <G key={`${k}-${i}`}>
              <Circle cx={x(i)} cy={y(k)} r={q} fill={c.card} />
              <Circle cx={x(i)} cy={y(k)} r={q} fill={!known ? c.card : v.g ? c.accent : v.p ? c.warning : c.card} fillOpacity={known && !v.g && v.p ? 0.55 : 1} stroke={k === shown && cell ? c.secondary : c.textMuted} strokeWidth={k === shown && cell ? 2.5 : 1} />
            </G>
          );
        }),
      )}
      {done ? <Rect x={1} y={end + 21} width={width - 2} height={24} rx={5} fill={c.accent} fillOpacity={0.18} /> : null}
      {done
        ? r.rows[0]!.map((_, i) => (
            <SvgText key={i} x={x(i)} y={end + 38} fontSize={size} fontWeight="700" textAnchor="middle" fill={c.text}>
              {bit(r.sum, i)}
            </SvgText>
          ))
        : null}
    </Svg>
  );
}

export default function PrefixAdderLab() {
  const { c } = useTheme();
  const [f, setF] = useState({ a: EXAMPLES[0]!.a, b: EXAMPLES[0]!.b });
  const [o, setO] = useState<Pick<PrefixInput, 'cin' | 'bits' | 'net'>>({ cin: 0, bits: 8, net: 'kogge' });
  const [width, setWidth] = useState(320);
  const parsed = parsePrefix({ ...f, ...o });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<PrefixResult>(() => solvePrefix(parsePrefix({ a: EXAMPLES[0]!.a, b: EXAMPLES[0]!.b, cin: 0, bits: 8, net: 'kogge' }).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solvePrefix(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const n = r.input.bits;

  return (
    <Screen title="Parallel-prefix adder" subtitle="Join neighbours, then pairs, then fours: all carries are ready at once." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={e.a === f.a && e.b === f.b} onPress={() => { setF(e); setO({ ...o, bits: o.bits === 4 ? 8 : o.bits }); }} testID={`pa-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Input label="a" value={f.a} onChangeText={(a) => setF({ ...f, a })} testID="pa-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="b" value={f.b} onChangeText={(b) => setF({ ...f, b })} testID="pa-b" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              {PREFIX_NETS.map((k) => (
                <Chip key={k.id} label={k.name} selected={o.net === k.id} onPress={() => setO({ ...o, net: k.id })} testID={`pa-${k.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {([4, 8, 16] as const).map((bits) => (
                <Chip key={bits} label={`${bits} bits`} selected={o.bits === bits} onPress={() => setO({ ...o, bits })} testID={`pa-bits-${bits}`} />
              ))}
              <Chip label="Carry-in 1" selected={o.cin === 1} onPress={() => setO({ ...o, cin: o.cin ? 0 : 1 })} testID="pa-cin" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pa-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pa-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Network with ${r.stages.length} stages and ${n} columns, bit 0 on the right. Carries into the bits from ${n} down to 0: ${[...r.carries].reverse().join(' ')}.`}
            >
              <Net r={r} shown={step.stage} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="group makes a carry" />
              <LegendItem color={c.warning} mark="●" label="group passes a carry on" />
              <LegendItem color={c.textMuted} mark="○" label="neither" />
              <LegendItem color={c.secondary} mark="○" label="this stage" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Networks for ${n} bits`}</T>
            <MonoTable
              label="Cells, stages and load of the networks"
              header={['', 'stages', 'cells', 'load']}
              rows={PREFIX_NETS.map((k) => {
                const v = prefixCost(k.id, n);
                return [k.name, String(v.stages), String(v.cells), String(v.fan)];
              })}
              testID="pa-table"
            />
            <T variant="small">Stages make the delay, cells the area. Load is the largest number of cells in one stage that a single group must drive; a high load makes that stage slow.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'g = a·b     p = a ⊕ b\nG = G₁ + P₁·G₀\nP = P₁·P₀\nsum bit = p ⊕ carry'}
            </T>
            <T variant="small">Joining groups is associative, so the brackets may be placed freely. That is what lets log₂n stages do the work of n − 1.</T>
            <T variant="small">Kogge–Stone is fast with little load but needs many cells and wires. Brent–Kung needs few cells but almost twice the stages. Sklansky has few stages and a high load.</T>
            <T variant="caption" tone="faint">
              Wire length, which matters a lot on a real chip, is not counted. Bit 0 already contains the carry-in.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="prefixadd" />
      </Stack>
    </Screen>
  );
}
