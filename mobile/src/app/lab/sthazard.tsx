import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { kmapLayout, parseSthazard, solveSthazard, sthazardTerm, type SthazardResult, type SthazardTrace } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: "AB' + BC", sop: "AB' + BC" },
  { label: "AB + A'C", sop: "AB + A'C" },
  { label: 'Four variables', sop: "A'B + AC + BC'D" },
  { label: 'Majority (safe)', sop: 'AB + BC + AC' },
];

/** K-map of F with each hazard pair joined by a red line (or red stubs to the edge when the pair wraps). */
function Kmap({ r }: { r: SthazardResult }) {
  const { c } = useTheme();
  const k = kmapLayout(r.input.vars);
  const cw = 52;
  const ch = 40;
  const ox = 56;
  const oy = 40;
  const rows = k.cells.length;
  const cols = k.cells[0]!.length;
  const where = new Map<number, { row: number; col: number }>();
  k.cells.forEach((row, i) => row.forEach((m, j) => where.set(m, { row: i, col: j })));
  const cx = (j: number) => ox + j * cw + cw / 2;
  const cy = (i: number) => oy + i * ch + ch / 2;
  return (
    <Svg width={ox + cols * cw + 12} height={oy + rows * ch + 12}>
      <G>
        <SvgText x={ox - 8} y={oy - 24} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="end">
          {`${k.rowVars} \\ ${k.colVars}`}
        </SvgText>
        {k.colLabels.map((l, j) => (
          <SvgText key={l} x={cx(j)} y={oy - 8} fontSize={12} fill={c.text} textAnchor="middle">
            {l}
          </SvgText>
        ))}
        {k.rowLabels.map((l, i) => (
          <SvgText key={l} x={ox - 8} y={cy(i) + 4} fontSize={12} fill={c.text} textAnchor="end">
            {l}
          </SvgText>
        ))}
        {k.cells.map((row, i) =>
          row.map((m, j) => {
            const one = r.ones.includes(m);
            return (
              <G key={m}>
                <Rect x={ox + j * cw} y={oy + i * ch} width={cw} height={ch} fill={one ? c.accent : c.card} fillOpacity={one ? 0.18 : 1} stroke={c.border} strokeWidth={1} />
                <SvgText x={cx(j)} y={cy(i) + 5} fontSize={14} fontWeight="bold" fill={c.text} textAnchor="middle">
                  {one ? '1' : '0'}
                </SvgText>
                <SvgText x={ox + j * cw + 4} y={oy + i * ch + 11} fontSize={9} fill={c.text} textAnchor="start">
                  {String(m)}
                </SvgText>
              </G>
            );
          }),
        )}
        {r.hazards.map((h, n) => {
          const a = where.get(h.high)!;
          const b = where.get(h.low)!;
          const near = Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
          if (near) return <Line key={n} x1={cx(a.col)} y1={cy(a.row) + 10} x2={cx(b.col)} y2={cy(b.row) + 10} stroke={c.danger} strokeWidth={3} />;
          // The pair wraps round the map: a stub from each cell to the outer edge.
          const stub = (p: { row: number; col: number }) =>
            a.row === b.row
              ? { x1: cx(p.col), y1: cy(p.row) + 10, x2: p.col === 0 ? ox : ox + cols * cw, y2: cy(p.row) + 10 }
              : { x1: cx(p.col) + 10, y1: cy(p.row), x2: cx(p.col) + 10, y2: p.row === 0 ? oy : oy + rows * ch };
          return (
            <G key={n}>
              <Line {...stub(a)} stroke={c.danger} strokeWidth={3} />
              <Line {...stub(b)} stroke={c.danger} strokeWidth={3} />
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** Square-wave timing of the changing input and the output, before and after the fix. */
function Timing({ trace, label, width }: { trace: SthazardTrace; label: string; width: number }) {
  const { c } = useTheme();
  const w = Math.max(240, Math.min(width, 420));
  const left = 64;
  const step = (w - left - 10) / (trace.times.length - 1);
  const wave = (vals: number[], top: number) =>
    vals
      .flatMap((v, t) => {
        const y = top + (v ? 0 : 22);
        const x0 = left + t * step;
        return t < vals.length - 1 ? [`${x0},${y}`, `${x0 + step},${y}`] : [`${x0},${y}`];
      })
      .join(' ');
  return (
    <Svg width={w} height={96}>
      <G>
        <SvgText x={4} y={24} fontSize={11} fontWeight="bold" fill={c.text}>
          {label}
        </SvgText>
        <SvgText x={4} y={68} fontSize={11} fontWeight="bold" fill={c.text}>
          F
        </SvgText>
        {trace.glitch.map((t) => (
          <Rect key={t} x={left + t * step} y={44} width={step} height={30} fill={c.danger} fillOpacity={0.2} />
        ))}
        <Polyline points={wave(trace.input, 8)} stroke={c.secondary} strokeWidth={2.5} fill="none" />
        <Polyline points={wave(trace.output, 48)} stroke={c.accent} strokeWidth={2.5} fill="none" />
        {trace.times.map((t) => (
          <SvgText key={t} x={left + t * step} y={92} fontSize={9} fill={c.text} textAnchor="middle">
            {String(t)}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

export default function SthazardLab() {
  const { c } = useTheme();
  const [sop, setSop] = useState(EXAMPLES[0]!.sop);
  const [width, setWidth] = useState(320);
  const parsed = parseSthazard(sop);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SthazardResult>(() => solveSthazard(parseSthazard(EXAMPLES[0]!.sop).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSthazard(parsed.values));
  const r = last;
  const first = r.hazards[0];
  const changing = first ? r.input.vars[first.variable]! : '';

  return (
    <Screen title="Static hazards" subtitle="Static-1 hazards in an AND-OR circuit: uncovered neighbouring 1-cells on the K-map, the consensus terms that fix them, and the glitch in a gate-delay timing diagram." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={sop === e.sop} onPress={() => setSop(e.sop)} testID={`sh-example-${i}`} />
              ))}
            </Row>
            <Input label="Sum of products in A to D (' means NOT)" value={sop} onChangeText={setSop} autoCapitalize="characters" autoCorrect={false} testID="sh-sop" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sh-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="sh-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">K-map</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`K-map with 1s on minterms ${r.ones.join(', ')}. ${r.hazards.length ? r.hazards.map((h) => `Hazard between ${h.high} and ${h.low}`).join('. ') : 'No hazards'}.`}
            >
              <Kmap r={r} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="1" label="F = 1" />
              <LegendItem color={c.danger} mark="━" label="Uncovered neighbours (hazard)" />
            </Row>
            <T variant="caption" tone="faint">
              {`Terms: ${r.input.terms.map((t) => sthazardTerm(t, r.input.vars)).join(', ')}. The small number in each cell is its minterm.`}
            </T>
          </Stack>
        </Card>

        {r.before && r.after ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">{`Timing when ${changing} falls`}</T>
              <View
                onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                accessible
                accessibilityRole="image"
                accessibilityLabel={`Before the fix the output is 0 at t = ${r.before.glitch.join(', ') || 'no time'}. After the fix it stays 1.`}
              >
                <Stack gap={space.xs}>
                  <T variant="smallStrong">Before the fix</T>
                  <Timing trace={r.before} label={changing} width={width} />
                  <T variant="smallStrong">With the consensus terms</T>
                  <Timing trace={r.after} label={changing} width={width} />
                </Stack>
              </View>
              <Row wrap gap={space.md}>
                <LegendItem color={c.secondary} mark="━" label={`Input ${changing}`} />
                <LegendItem color={c.accent} mark="━" label="Output F" />
                <LegendItem color={c.danger} mark="▮" label="Glitch" />
              </Row>
              <T variant="caption" tone="faint">
                The inverter, each AND gate and the OR gate each take 1 time unit. The other inputs stay fixed.
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A static-1 hazard: the output should stay 1 while one input changes, but the term that held it at 1 turns off before the next term turns on, so a short 0 appears.'}</T>
            <T variant="small">{'On the K-map it is two neighbouring 1-cells in different groups with no group covering both. Add the consensus term (both terms with the changing variable removed) to cover them.'}</T>
            <T variant="small">{'Adding redundant terms costs gates but makes the output glitch-free; the function itself does not change.'}</T>
            <T variant="caption" tone="faint">
              {'Two-level AND-OR circuits with one input changing at a time. Static-0 hazards (in OR-AND circuits), dynamic hazards and function hazards from several inputs changing together are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sthazard" />
      </Stack>
    </Screen>
  );
}
