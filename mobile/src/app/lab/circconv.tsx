import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { fmtCircConv, parseCircConv, solveCircConv, type CircConvResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { x: string; h: string; N: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'N = 4: two samples wrap', f: { x: '1 2 3 4', h: '1 1 1', N: '4' } },
  { label: 'N = 6: same as linear', f: { x: '1 2 3 4', h: '1 1 1', N: '6' } },
  { label: 'Textbook 4-point', f: { x: '2 1 2 1', h: '1 2 3 4', N: '4' } },
  { label: 'Negative values', f: { x: '1 -1 2', h: '3 0 -2', N: '3' } },
  { label: 'Zero padding to 8', f: { x: '1 2 3 4', h: '1 1 1', N: '8' } },
];

const f4 = fmtCircConv;

/**
 * The concentric-circle method for output sample n: x[k] on the outer circle anticlockwise,
 * h[(n − k) mod N] on the inner circle beside it. Multiply the pairs and add.
 */
function Circles({ r, n, width }: { r: CircConvResult; n: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 360);
  const h = 250;
  const cx = w / 2;
  const cy = h / 2;
  const N = r.input.N;
  const outer = 100;
  const inner = 62;
  const pos = (k: number, rad: number) => {
    const a = -Math.PI / 2 - (2 * Math.PI * k) / N;
    return { x: cx + rad * Math.cos(a), y: cy + rad * Math.sin(a) };
  };
  const font = N > 12 ? 8 : 10;
  return (
    <Svg width={w} height={h}>
      <Circle cx={cx} cy={cy} r={outer} fill="none" stroke={c.secondary} strokeWidth={1.5} />
      <Circle cx={cx} cy={cy} r={inner} fill={c.accent} fillOpacity={0.08} stroke={c.accent} strokeWidth={1.5} />
      {r.xp.map((xv, k) => {
        const hv = r.matrix[n]![k]!;
        const po = pos(k, outer);
        const pi = pos(k, inner);
        const pl = pos(k, outer + 16);
        const active = xv !== 0 && hv !== 0;
        return (
          <G key={k}>
            <Line x1={pi.x} y1={pi.y} x2={po.x} y2={po.y} stroke={active ? c.danger : c.textMuted} strokeWidth={active ? 2 : 1} strokeDasharray={active ? undefined : '2 3'} />
            <Circle cx={po.x} cy={po.y} r={11} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} />
            <SvgText x={po.x} y={po.y + 3.5} fontSize={font} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {f4(xv)}
            </SvgText>
            <Circle cx={pi.x} cy={pi.y} r={11} fill={c.accent} fillOpacity={0.25} stroke={c.accent} />
            <SvgText x={pi.x} y={pi.y + 3.5} fontSize={font} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {f4(hv)}
            </SvgText>
            <SvgText x={pl.x} y={pl.y + 3} fontSize={8} textAnchor="middle" fill={c.text}>
              {`k${k}`}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={cx} y={cy - 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`y[${n}]`}
      </SvgText>
      <SvgText x={cx} y={cy + 12} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`= ${f4(r.y[n]!)}`}
      </SvgText>
    </Svg>
  );
}

/** Stems of the linear convolution (wrapped samples in red) above the circular result. */
function Stems({ r, width }: { r: CircConvResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const rowH = 96;
  const h = rowH * 2 + 50;
  const left = 30;
  const count = Math.max(r.linear.length, r.input.N);
  const step = (w - left - 14) / count;
  const peak = Math.max(1, ...r.linear.map(Math.abs), ...r.y.map(Math.abs));
  const X = (n: number) => left + step * (n + 0.5);
  const row = (vals: number[], base: number, color: (n: number) => string, key: string) =>
    vals.map((v, n) => {
      const y = base - (v / peak) * (rowH / 2 - 14);
      return (
        <G key={`${key}${n}`}>
          <Line x1={X(n)} y1={base} x2={X(n)} y2={y} stroke={color(n)} strokeWidth={2} />
          <Circle cx={X(n)} cy={y} r={3.5} fill={color(n)} />
          <SvgText x={X(n)} y={v >= 0 ? y - 5 : y + 12} fontSize={9} textAnchor="middle" fill={c.text}>
            {f4(v)}
          </SvgText>
          <SvgText x={X(n)} y={v >= 0 ? base + 11 : base - 4} fontSize={8} textAnchor="middle" fill={c.text}>
            {String(n)}
          </SvgText>
        </G>
      );
    });
  const b1 = rowH / 2 + 20;
  const b2 = rowH + 44 + rowH / 2;
  return (
    <Svg width={w} height={h}>
      <SvgText x={4} y={12} fontSize={10} fontWeight="bold" fill={c.text}>
        linear x * h
      </SvgText>
      <Line x1={left} y1={b1} x2={w - 8} y2={b1} stroke={c.textMuted} strokeWidth={1} />
      {r.wraps.length ? <Line x1={X(r.input.N) - step / 2} y1={10} x2={X(r.input.N) - step / 2} y2={b1 + rowH / 2 - 10} stroke={c.danger} strokeWidth={1} strokeDasharray="4 3" /> : null}
      {row(r.linear, b1, (n) => (n >= r.input.N ? c.danger : c.secondary), 'l')}
      <SvgText x={4} y={rowH + 40} fontSize={10} fontWeight="bold" fill={c.text}>
        {`circular, N = ${r.input.N}`}
      </SvgText>
      <Line x1={left} y1={b2} x2={w - 8} y2={b2} stroke={c.textMuted} strokeWidth={1} />
      {row(r.y, b2, () => c.accent, 'c')}
    </Svg>
  );
}

export default function CircConvLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [n, setN] = useState(0);
  const [width, setWidth] = useState(320);
  const parsed = parseCircConv(f.x, f.h, f.N);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CircConvResult>(() => solveCircConv(parseCircConv(e0.f.x, e0.f.h, e0.f.N).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCircConv(parsed.values));
  const r = last;
  const N = r.input.N;
  const sel = Math.min(n, N - 1);

  return (
    <Screen title="Circular convolution" subtitle="The N-point circular convolution of two short sequences by the concentric-circle and circulant matrix methods, compared with linear convolution to show time aliasing." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`cc-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 140, flexGrow: 2 }}>
                <Input label="x[n] from n = 0" value={f.x} onChangeText={(v) => setF({ ...f, x: v })} testID="cc-x" />
              </View>
              <View style={{ flexBasis: 140, flexGrow: 2 }}>
                <Input label="h[n] from n = 0" value={f.h} onChangeText={(v) => setF({ ...f, h: v })} testID="cc-h" />
              </View>
              <View style={{ flexBasis: 80, flexGrow: 1 }}>
                <Input label="Points N" value={f.N} onChangeText={(v) => setF({ ...f, N: v })} keyboardType="number-pad" testID="cc-n" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cc-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Concentric circles</T>
            <T variant="small">{'Pick an output sample. x sits on the outer circle anticlockwise; h, folded and turned by n, sits on the inner circle. Multiply each pair and add.'}</T>
            <Row wrap gap={space.xs}>
              {r.y.map((_, k) => (
                <Chip key={k} label={`y[${k}]`} selected={k === sel} onPress={() => setN(k)} testID={`cc-pick-${k}`} />
              ))}
            </Row>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Concentric circles for y[${sel}]. ${r.terms[sel]}.`}
              style={{ alignItems: 'center' }}
            >
              <Circles r={r} n={sel} width={width} />
            </View>
            <T variant="small" testID="cc-term">
              {r.terms[sel]}
            </T>
            <T variant="h3">Linear against circular</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Linear convolution ${r.linear.map(f4).join(', ')}. Circular convolution ${r.y.map(f4).join(', ')}.${r.wraps.length ? ` Samples ${r.wraps.map((w) => w.from).join(', ')} wrap round.` : ''}`}
              style={{ alignItems: 'center' }}
            >
              <Stems r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="●" label="x[k] / linear sample" />
              <LegendItem color={c.accent} mark="●" label="h / circular sample" />
              <LegendItem color={c.danger} mark="●" label="wraps round (n ≥ N)" />
            </Row>
            <T variant="small" testID="cc-wraps">
              {r.wraps.length
                ? `Time aliasing: ${r.wraps.map((w) => `linear sample ${w.from} (${f4(w.value)}) adds to y[${w.to}]`).join('; ')}.`
                : 'No sample wraps round: N is at least L + M − 1.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Circulant matrix</T>
            <T variant="small">{'Row n holds h[(n − k) mod N]; each row is the one above turned one place to the right. y is this matrix times the column x.'}</T>
            <MonoTable
              label="Circulant matrix of h times x"
              header={[...r.matrix.map((_, k) => `k${k}`), '× x', '= y']}
              rows={r.matrix.map((row, i) => [...row.map(f4), f4(r.xp[i]!), f4(r.y[i]!)])}
              testID="cc-matrix"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Circular convolution treats both sequences as one period of a repeating signal, so indices are taken mod N. It is what multiplying two N-point DFTs gives.'}</T>
            <T variant="small">{'It equals linear convolution only when N ≥ L + M − 1. With a smaller N, the tail of the linear result wraps round onto the start: time aliasing. That is why FFT convolution pads with zeros first.'}</T>
            <T variant="caption" tone="faint">{'Both sequences start at n = 0 and hold at most 12 samples; N is at most 24. Values are shown to 4 significant figures. Overlap-add and overlap-save for long signals are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="circconv" />
      </Stack>
    </Screen>
  );
}
