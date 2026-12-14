import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parsePipes, sig4, solvePipes, type PipesMode, type PipesResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; mode: PipesMode; q: string; l: string; d: string; f: string }[] = [
  { label: 'Three in series', mode: 'series', q: '0.1', l: '1800, 1200, 600', d: '0.3, 0.2, 0.15', f: '0.02' },
  { label: 'Two in parallel', mode: 'parallel', q: '0.3', l: '1000, 1000', d: '0.3, 0.2', f: '0.02' },
  { label: 'Three in parallel', mode: 'parallel', q: '0.5', l: '800, 1200, 600', d: '0.4, 0.3, 0.25', f: '0.02, 0.025, 0.02' },
  { label: 'Series, two f values', mode: 'series', q: '0.05', l: '500, 400', d: '0.25, 0.15', f: '0.018, 0.024' },
];

/** Series: pipes end to end under the falling hydraulic grade line. Parallel: branches between two junctions. */
function PipesDiagram({ r, width }: { r: PipesResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 460));
  const h = r.input.mode === 'series' ? 180 : 70 + 44 * r.pipes.length;
  const left = 14;
  const right = w - 14;
  const maxD = Math.max(...r.pipes.map((p) => p.diameter));
  const thick = (d: number) => Math.max(5, (26 * d) / maxD);
  if (r.input.mode === 'series') {
    const totalL = r.pipes.reduce((a, p) => a + p.length, 0);
    const minW = 44;
    const free = right - left - minW * r.pipes.length;
    const widths = r.pipes.map((p) => minW + (free * p.length) / totalL);
    const xs = widths.reduce<number[]>((a, x) => [...a, a[a.length - 1]! + x], [left]);
    const pipeY = 140;
    const hglTop = 22;
    const hglBottom = 104;
    const lost = r.pipes.reduce<number[]>((a, p) => [...a, a[a.length - 1]! + p.h], [0]);
    const hgl = xs.map((x, i) => `${x},${hglTop + ((hglBottom - hglTop) * lost[i]!) / r.headLoss}`);
    return (
      <Svg width={w} height={h}>
        <G>
          <Polyline points={hgl.join(' ')} fill="none" stroke={c.warning} strokeWidth={2.5} />
          {r.pipes.map((p, i) => {
            const x0 = xs[i]!;
            const t = thick(p.diameter);
            return (
              <G key={i}>
                <Rect x={x0} y={pipeY - t / 2} width={widths[i]!} height={t} fill={c.accent} fillOpacity={0.3} stroke={c.accent} strokeWidth={1.5} />
                <Line x1={x0} y1={hglTop - 6} x2={x0} y2={pipeY + 20} stroke={c.border} strokeWidth={1} strokeDasharray="3 3" />
                <SvgText x={x0 + widths[i]! / 2} y={pipeY + 4} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
                  {String(i + 1)}
                </SvgText>
                <SvgText x={x0 + widths[i]! / 2} y={pipeY + 30} fontSize={9} fill={c.text} textAnchor="middle">
                  {`${sig4(p.h)} m`}
                </SvgText>
              </G>
            );
          })}
          <SvgText x={left} y={hglTop - 10} fontSize={9} fill={c.text}>
            {'Grade line'}
          </SvgText>
          <SvgText x={right} y={hglBottom + 14} fontSize={9} fill={c.text} textAnchor="end">
            {`−${sig4(r.headLoss)} m`}
          </SvgText>
        </G>
      </Svg>
    );
  }
  const jl = left + 16;
  const jr = right - 16;
  const midY = h / 2;
  const ys = r.pipes.map((_, i) => 40 + 44 * i + (h - 80 - 44 * (r.pipes.length - 1)) / 2);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left - 10} y1={midY} x2={jl} y2={midY} stroke={c.accent} strokeWidth={4} />
        <Line x1={jr} y1={midY} x2={right + 10} y2={midY} stroke={c.accent} strokeWidth={4} />
        {r.pipes.map((p, i) => {
          const y = ys[i]!;
          const t = thick(p.diameter);
          return (
            <G key={i}>
              <Line x1={jl} y1={midY} x2={jl + 22} y2={y} stroke={c.text} strokeWidth={1.5} />
              <Line x1={jr - 22} y1={y} x2={jr} y2={midY} stroke={c.text} strokeWidth={1.5} />
              <Rect x={jl + 22} y={y - t / 2} width={jr - jl - 44} height={t} fill={c.accent} fillOpacity={0.3} stroke={c.accent} strokeWidth={1.5} />
              <SvgText x={(jl + jr) / 2} y={y - t / 2 - 4} fontSize={10} fill={c.text} textAnchor="middle">
                {`${i + 1}: ${sig4(p.q)} m³/s (${sig4(p.share * 100)} %)`}
              </SvgText>
            </G>
          );
        })}
        <Circle cx={jl} cy={midY} r={6} fill={c.secondary} stroke={c.text} strokeWidth={1} />
        <Circle cx={jr} cy={midY} r={6} fill={c.secondary} stroke={c.text} strokeWidth={1} />
        <SvgText x={jl} y={h - 6} fontSize={9} fill={c.text} textAnchor="middle">
          A
        </SvgText>
        <SvgText x={jr} y={h - 6} fontSize={9} fill={c.text} textAnchor="middle">
          B
        </SvgText>
      </G>
    </Svg>
  );
}

export default function PipesLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<PipesMode>(e0.mode);
  const [q, setQ] = useState(e0.q);
  const [l, setL] = useState(e0.l);
  const [d, setD] = useState(e0.d);
  const [f, setF] = useState(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parsePipes(mode, q, l, d, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PipesResult>(() => solvePipes(parsePipes(e0.mode, e0.q, e0.l, e0.d, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePipes(parsed.values));
  const r = last;
  const series = r.input.mode === 'series';
  const ps = r.pipes;

  return (
    <Screen title="Pipes in series and parallel" subtitle="Darcy–Weisbach head loss in 2 to 4 pipes joined end to end or side by side: the flow in each, the head loss, and the single equivalent pipe." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && q === e.q && l === e.l && d === e.d && f === e.f}
                  onPress={() => {
                    setMode(e.mode);
                    setQ(e.q);
                    setL(e.l);
                    setD(e.d);
                    setF(e.f);
                  }}
                  testID={`pipe-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Series" selected={mode === 'series'} onPress={() => setMode('series')} testID="pipe-mode-series" />
              <Chip label="Parallel" selected={mode === 'parallel'} onPress={() => setMode('parallel')} testID="pipe-mode-parallel" />
            </Row>
            <Input label="Total flow Q (m³/s)" value={q} onChangeText={setQ} keyboardType="decimal-pad" testID="pipe-q" />
            <Input label="Lengths L (m)" value={l} onChangeText={setL} keyboardType="numbers-and-punctuation" testID="pipe-l" />
            <Input label="Diameters d (m)" value={d} onChangeText={setD} keyboardType="numbers-and-punctuation" testID="pipe-d" />
            <Input label="Darcy friction factor f (one, or one per pipe)" value={f} onChangeText={setF} keyboardType="numbers-and-punctuation" testID="pipe-f" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pipe-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Separate values with commas. Head loss h = f·L·V²/(2·g·d) with g = 9.81 m/s²; f is the Darcy factor (four times the Fanning factor).'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pipe-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${ps.length} pipes in ${r.input.mode}. ${ps.map((p, i) => `Pipe ${i + 1}: ${sig4(p.length)} metres, ${sig4(p.diameter)} metre diameter, flow ${sig4(p.q)} cubic metres per second, head loss ${sig4(p.h)} metres.`).join(' ')}`}
            >
              <PipesDiagram r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Pipe (thickness ∝ diameter)" />
              {series ? <LegendItem color={c.warning} mark="━" label="Hydraulic grade line" /> : <LegendItem color={c.secondary} mark="●" label="Junction" />}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <T variant="small" testID="pipe-step-1">
              {series
                ? `1. The same flow Q = ${sig4(r.input.q)} m³/s passes every pipe, and each loses h = 8·f·L·Q²/(π²·g·d⁵).`
                : `1. Every pipe joins A to B, so each has the same head loss, and Q is shared in proportion to √(d⁵/(f·L)): ${ps.map((p) => sig4(p.share)).join(' : ')}.`}
            </T>
            <T variant="small" testID="pipe-step-2">
              {series
                ? `2. Add the losses: h = ${ps.map((p) => sig4(p.h)).join(' + ')} = ${sig4(r.headLoss)} m, a pressure drop of ${sig4(r.pressureDrop)} kPa for water.`
                : `2. h = 8·f1·L1·Q1²/(π²·g·d1⁵) = ${sig4(r.headLoss)} m in every pipe (${sig4(r.pressureDrop)} kPa for water), and ${ps.map((p) => sig4(p.q)).join(' + ')} = ${sig4(r.input.q)} m³/s.`}
            </T>
            <T variant="small" testID="pipe-step-3">
              {series
                ? `3. Equivalent pipe (Dupuit): f1·ΣL/d⁵ = Σ fi·Li/di⁵ gives d = ${sig4(r.eqDiameter)} m for L = ${sig4(r.eqLength)} m.`
                : `3. Equivalent pipe: √(d⁵/(f1·L1)) = Σ √(di⁵/(fi·Li)) gives d = ${sig4(r.eqDiameter)} m for L = ${sig4(r.eqLength)} m.`}
            </T>
            <MonoTable
              label="Each pipe"
              header={['Pipe', 'L (m)', 'd (m)', 'f', 'Q (m³/s)', 'V (m/s)', 'h (m)']}
              rows={ps.map((p, i) => [String(i + 1), sig4(p.length), sig4(p.diameter), sig4(p.f), sig4(p.q), sig4(p.v), sig4(p.h)])}
              testID="pipe-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Series pipes work like resistors in series: one flow, losses add. Parallel pipes share one head loss and the flows add, so a wider or shorter branch takes more of the flow.'}</T>
            <T variant="small">{'Head loss grows with Q² and with 1/d⁵: halving a diameter multiplies its loss by 32 at the same flow.'}</T>
            <T variant="caption" tone="faint">
              {'Major (friction) losses only, with a fixed friction factor in each pipe. Entry, exit, bend and sudden-change losses, and f changing with the Reynolds number, are left out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pipes" />
      </Stack>
    </Screen>
  );
}
