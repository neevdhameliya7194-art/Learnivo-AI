import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { fmtCnn, parseCnn, solveCnn, type CnnPool, type CnnResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const IMG = '1 2 3 0 1\n0 1 2 3 1\n1 0 1 2 2\n2 1 0 1 0\n0 2 1 0 1';
const EXAMPLES: { label: string; input: string; kernel: string; stride: string; pad: string; relu: boolean; pool: CnnPool; channels: string; filters: string }[] = [
  { label: 'Vertical edge, 5 × 5', input: IMG, kernel: '1 0 -1\n1 0 -1\n1 0 -1', stride: '1', pad: '0', relu: false, pool: 'none', channels: '3', filters: '16' },
  { label: 'Same padding, ReLU, max pool', input: IMG, kernel: '1 0 -1\n1 0 -1\n1 0 -1', stride: '1', pad: '1', relu: true, pool: 'max', channels: '1', filters: '8' },
  { label: 'Stride 2, 2 × 2 kernel', input: '1 2 3 4\n5 6 7 8\n9 10 11 12\n13 14 15 16', kernel: '1 1\n1 1', stride: '2', pad: '0', relu: false, pool: 'none', channels: '64', filters: '128' },
  { label: 'Laplacian, average pool', input: IMG, kernel: '0 1 0\n1 -4 1\n0 1 0', stride: '2', pad: '1', relu: false, pool: 'avg', channels: '1', filters: '1' },
];

interface GridProps {
  m: number[][];
  x: number;
  y: number;
  cell: number;
  /** Cells to outline: [top, left, rows, cols]. */
  box?: [number, number, number, number];
  colour: string;
  pad?: number;
}

/** A matrix drawn as cells; padding cells dashed, an optional window outlined. */
function Grid({ m, x, y, cell, box, colour, pad = 0 }: GridProps) {
  const { c } = useTheme();
  const H = m.length;
  const W = m[0]!.length;
  return (
    <G>
      {m.map((row, i) =>
        row.map((v, j) => {
          const isPad = i < pad || j < pad || i >= H - pad || j >= W - pad;
          const inBox = box && i >= box[0] && i < box[0] + box[2] && j >= box[1] && j < box[1] + box[3];
          return (
            <G key={`${i}-${j}`}>
              <Rect x={x + j * cell} y={y + i * cell} width={cell - 2} height={cell - 2} rx={2} fill={colour} fillOpacity={inBox ? 0.3 : 0.06} stroke={inBox ? colour : c.text} strokeOpacity={inBox ? 1 : isPad ? 0.25 : 0.4} strokeDasharray={isPad ? '2 2' : undefined} />
              <SvgText x={x + j * cell + (cell - 2) / 2} y={y + i * cell + cell / 2 + 3} fontSize={cell < 26 ? 9 : 10} fontWeight={inBox ? 'bold' : 'normal'} textAnchor="middle" fill={c.text} fillOpacity={isPad ? 0.6 : 1}>
                {fmtCnn(v)}
              </SvgText>
            </G>
          );
        }),
      )}
    </G>
  );
}

function Picture({ r, step, width }: { r: CnnResult; step: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const cellNow = r.cells[step]!;
  const P = r.padded.length;
  const PW = r.padded[0]!.length;
  const cell = Math.min(32, Math.floor((w - 8) / PW));
  const kh = r.input.kernel.length;
  const kw = r.input.kernel[0]!.length;
  const topH = P * cell + 22;
  const outCell = Math.min(32, Math.floor((w - 8 - kw * 28 - 24) / r.outW));
  const lowY = topH + 26;
  const lowH = Math.max(kh * 28, r.outH * outCell) + 30;
  const ox = 8 + kw * 28 + 24;
  return (
    <Svg width={w} height={lowY + lowH}>
      <SvgText x={8} y={14} fontSize={11} fontWeight="bold" fill={c.text}>
        {r.input.pad ? `Input with padding ${r.input.pad}` : 'Input'}
      </SvgText>
      <Grid m={r.padded} x={8} y={20} cell={cell} box={[cellNow.top, cellNow.left, kh, kw]} colour={c.accent} pad={r.input.pad} />
      <SvgText x={8} y={lowY - 6} fontSize={11} fontWeight="bold" fill={c.text}>
        Kernel
      </SvgText>
      <Grid m={r.input.kernel} x={8} y={lowY} cell={28} colour={c.secondary} box={[0, 0, kh, kw]} />
      <SvgText x={ox} y={lowY - 6} fontSize={11} fontWeight="bold" fill={c.text}>
        {`Feature map ${r.outH} × ${r.outW}${r.input.relu ? ' (ReLU)' : ''}`}
      </SvgText>
      <Grid m={r.map} x={ox} y={lowY} cell={outCell} box={[cellNow.row, cellNow.col, 1, 1]} colour={c.warning} />
    </Svg>
  );
}

export default function CnnLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [input, setInput] = useState(e0.input);
  const [kernel, setKernel] = useState(e0.kernel);
  const [stride, setStride] = useState(e0.stride);
  const [pad, setPad] = useState(e0.pad);
  const [relu, setRelu] = useState(e0.relu);
  const [pool, setPool] = useState<CnnPool>(e0.pool);
  const [channels, setChannels] = useState(e0.channels);
  const [filters, setFilters] = useState(e0.filters);
  const [width, setWidth] = useState(320);
  const parsed = parseCnn(input, kernel, stride, pad, relu, pool, channels, filters);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CnnResult>(() => solveCnn(parseCnn(e0.input, e0.kernel, e0.stride, e0.pad, e0.relu, e0.pool, e0.channels, e0.filters).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCnn(parsed.values));
  const r = last;
  const s = useStepper(r.cells.length, JSON.stringify(r.input));
  const cell = r.cells[s.index]!;
  const products = cell.products.map((v) => (v < 0 ? `(${fmtCnn(v)})` : fmtCnn(v))).join(' + ');
  const note = `Output row ${cell.row + 1}, column ${cell.col + 1}: the window starts at row ${cell.top + 1}, column ${cell.left + 1} of the ${r.input.pad ? 'padded ' : ''}input. ${products} = ${fmtCnn(cell.sum)}${r.input.relu && cell.sum < 0 ? ', and ReLU makes it 0' : ''}.`;

  return (
    <Screen title="CNN convolution and pooling" subtitle="A convolution layer step by step: the kernel sliding over a padded input with a stride, each multiply-and-add, ReLU, 2 × 2 pooling, the output size formula and the layer's parameters." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={input === e.input && kernel === e.kernel && stride === e.stride && pad === e.pad && relu === e.relu && pool === e.pool && channels === e.channels && filters === e.filters}
                  onPress={() => {
                    setInput(e.input);
                    setKernel(e.kernel);
                    setStride(e.stride);
                    setPad(e.pad);
                    setRelu(e.relu);
                    setPool(e.pool);
                    setChannels(e.channels);
                    setFilters(e.filters);
                  }}
                  testID={`cn-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Input (one row per line, up to 8 × 8)" value={input} onChangeText={setInput} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 130, fontFamily: 'monospace' }} testID="cn-input" />
            <Input label="Kernel (up to 5 × 5)" value={kernel} onChangeText={setKernel} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 90, fontFamily: 'monospace' }} testID="cn-kernel" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Stride" value={stride} onChangeText={setStride} keyboardType="number-pad" testID="cn-stride" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Zero padding" value={pad} onChangeText={setPad} keyboardType="number-pad" testID="cn-pad" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="ReLU" selected={relu} onPress={() => setRelu(!relu)} testID="cn-relu" />
              <Chip label="No pooling" selected={pool === 'none'} onPress={() => setPool('none')} testID="cn-pool-none" />
              <Chip label="2 × 2 max pool" selected={pool === 'max'} onPress={() => setPool('max')} testID="cn-pool-max" />
              <Chip label="2 × 2 average pool" selected={pool === 'avg'} onPress={() => setPool('avg')} testID="cn-pool-avg" />
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Input channels" value={channels} onChangeText={setChannels} keyboardType="number-pad" testID="cn-channels" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Filters in the layer" value={filters} onChangeText={setFilters} keyboardType="number-pad" testID="cn-filters" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cn-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The kernel sliding, one output at a time</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Convolution step ${s.index + 1} of ${r.cells.length}. ${note} Feature map rows: ${r.map.map((row) => row.map(fmtCnn).join(' ')).join('; ')}.`}
            >
              <Picture r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="window under the kernel" />
              <LegendItem color={c.secondary} mark="■" label="kernel" />
              <LegendItem color={c.warning} mark="■" label="output being filled" />
              {r.input.pad ? <LegendItem color={c.textMuted} mark="┅" label="zero padding" /> : null}
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Feature map{r.pooled ? ' and pooling' : ''}</T>
            <MonoTable label="Feature map" header={r.map[0]!.map((_, j) => `c${j + 1}`)} rows={r.map.map((row) => row.map(fmtCnn))} testID="cn-map" />
            {r.pooled ? (
              <MonoTable label={`After 2 × 2 ${r.input.pool === 'max' ? 'max' : 'average'} pooling`} header={r.pooled[0]!.map((_, j) => `p${j + 1}`)} rows={r.pooled.map((row) => row.map(fmtCnn))} testID="cn-pooled" />
            ) : null}
            <T variant="small" testID="cn-params">
              {`Parameters: (${r.input.kernel.length}·${r.input.kernel[0]!.length}·${r.input.channels} weights + 1 bias) × ${r.input.filters} filters = ${r.params}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Output size = ⌊(n + 2p − k) / s⌋ + 1. With stride 1, padding p = (k − 1) / 2 keeps the size ("same"); no padding shrinks it ("valid").'}</T>
            <T variant="small">{'Deep-learning libraries do not flip the kernel (cross-correlation); signal processing convolution does. A kernel like [1 0 −1] responds to vertical edges.'}</T>
            <T variant="small">{'Each filter has k × k weights per input channel and one bias, so a layer has (k·k·C + 1) × F parameters, whatever the image size. Pooling has none.'}</T>
            <T variant="caption" tone="faint">{'One channel is drawn; with C channels each filter adds the C channel results. Pooling uses 2 × 2 windows with stride 2 and drops a leftover row or column. Inputs up to 8 × 8.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="cnn" />
      </Stack>
    </Screen>
  );
}
