import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { blockCost, parseBlockConv, showBlock, solveBlockConv, type BlockConvMethod, type BlockConvResult, type BlockConvStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three-tap filter', x: '1 2 −1 2 3 −2 −3 −1 1 1 2 −1', h: '1 2 3', n: '5' },
  { label: 'Moving average', x: '4 8 6 2 0 4 8 10 6 2 4 6 8 4', h: '0.25 0.25 0.25 0.25', n: '8' },
  { label: 'Echo', x: '5 3 1 0 0 0 4 2 0 0', h: '1 0 0 0.5', n: '6' },
];
const METHODS: { id: BlockConvMethod; name: string }[] = [
  { id: 'add', name: 'Overlap-add' },
  { id: 'save', name: 'Overlap-save' },
];

interface Bar {
  v: number;
  color: string;
  faint: boolean;
}

/** One row of bars from a zero line; `lo` and `hi` are the scale of the row. */
function Bars({ name, bars, y, h, x, step }: { name: string; bars: (Bar | null)[]; y: number; h: number; x: (i: number) => number; step: number }) {
  const { c } = useTheme();
  const vs = bars.map((b) => b?.v ?? 0);
  const hi = Math.max(0.001, ...vs);
  const lo = Math.min(0, ...vs);
  const yy = (v: number) => y + ((hi - v) / (hi - lo)) * h;
  return (
    <G>
      <SvgText x={0} y={yy(0) + 5} fontSize={14} fontWeight="700" fill={c.text}>
        {name}
      </SvgText>
      {bars.map((b, i) => (b ? <Rect key={i} x={x(i) + 1} y={Math.min(yy(0), yy(b.v)) - 0.75} width={step - 2} height={Math.abs(yy(b.v) - yy(0)) + 1.5} fill={b.color} fillOpacity={b.faint ? 0.35 : 1} /> : null))}
      <Line x1={x(0)} y1={yy(0)} x2={x(bars.length)} y2={yy(0)} stroke={c.textMuted} strokeWidth={1} />
    </G>
  );
}

function Picture({ r, step, width }: { r: BlockConvResult; step: BlockConvStep; width: number }) {
  const { c } = useTheme();
  const total = r.y.length;
  const left = 20;
  const w = (width - left - 2) / total;
  const x = (i: number) => left + i * w;
  const m = r.m;
  const add = r.input.method === 'add';
  const newFrom = add ? step.start : step.start + m - 1;
  const xs: Bar[] = r.input.x.map((v, i) => {
    const fresh = i >= newFrom && i < newFrom + r.fresh;
    const again = !add && i >= step.start && i < newFrom;
    return { v, color: fresh ? c.accent : again ? c.warning : c.textMuted, faint: !fresh && !again };
  });
  const ys = step.y.map((v, i): Bar | null => (v === null ? null : { v, color: i >= step.ready ? c.warning : i >= newFrom ? c.accent : c.textMuted, faint: i < newFrom }));
  const a = Math.max(0, step.start);
  const b = Math.min(total, step.start + r.input.n);
  return (
    <Svg width={width} height={226}>
      <Rect x={x(a)} y={4} width={x(b) - x(a)} height={218} fill={c.secondary} fillOpacity={0.13} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5,4" />
      <Bars name="x" bars={xs} y={14} h={84} x={x} step={w} />
      <Bars name="y" bars={ys} y={122} h={90} x={x} step={w} />
    </Svg>
  );
}

export default function BlockConvolutionLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [method, setMethod] = useState<BlockConvMethod>('add');
  const [width, setWidth] = useState(320);
  const parsed = parseBlockConv({ ...f, method });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<BlockConvResult>(() => solveBlockConv(parseBlockConv({ ...e0, method: 'add' }).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveBlockConv(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const { m } = r;
  const add = r.input.method === 'add';
  const row = (name: string, a: (number | null | undefined)[]) => [name, ...a.map((v) => (v === null || v === undefined ? '·' : showBlock(v)))];
  const long = blockCost(256, 1024);
  const field = (key: keyof typeof e0, label: string) => <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} autoCapitalize="none" autoCorrect={false} testID={`bc-${key}`} />;

  return (
    <Screen title="Overlap-add and overlap-save" subtitle="A long signal cannot wait until its end. Filter it block by block." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`bc-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {METHODS.map((o) => (
                <Chip key={o.id} label={o.name} selected={method === o.id} onPress={() => setMethod(o.id)} testID={`bc-${o.id}`} />
              ))}
            </Row>
            {field('x', 'Signal x')}
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 2 }}>{field('h', 'Filter h')}</View>
              <View style={{ flex: 1 }}>{field('n', 'Block length N')}</View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Signal and results after block ${s.index + 1}. Results so far: ${step.y.filter((v) => v !== null).map((v) => showBlock(v!)).join(', ')}.`}
            >
              <Picture r={r} step={step} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="□" label="this block" />
              <LegendItem color={c.accent} mark="■" label={add ? 'new values, final results' : 'new values and results'} />
              <LegendItem color={c.warning} mark="■" label={add ? 'waits for the next block' : 'input used again'} />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Block ${s.index + 1} in numbers`}</T>
            <MonoTable
              label={`Block ${s.index + 1}: input, filter and circular convolution`}
              header={['', ...step.block.map((_, i) => String(i))]}
              rows={[row('block', step.block), row('h', step.block.map((_, i) => r.input.h[i] ?? 0)), row('result', step.out)]}
              testID="bc-block"
            />
            <T variant="small">
              {m === 1
                ? 'With a single filter value nothing overlaps.'
                : add
                  ? `The ${m - 1} zero${m === 2 ? '' : 's'} at the end leave${m === 2 ? 's' : ''} room, so nothing wraps round. The last ${m === 2 ? 'result overlaps' : `${m - 1} results overlap`} the next block and must be added there.`
                  : `The end of the block wraps round into the first ${m === 2 ? 'result' : `${m - 1} results`}. ${m === 2 ? 'It is' : 'They are'} wrong and not used.`}
            </T>
            <T variant="smallStrong">All results</T>
            <MonoTable label="All results y" header={['n', ...r.y.map((_, i) => String(i))]} rows={[row('y', r.y)]} testID="bc-y" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'M = length of h\nL = N − M + 1 new values per block'}
            </T>
            <T variant="small">Overlap-add: cut the input into separate pieces, pad with zeros, add the tails.</T>
            <T variant="small">Overlap-save: let the input pieces overlap by M − 1, throw away the first M − 1 results. Nothing has to be added.</T>
            <T variant="small" testID="bc-cost">
              {`Why bother? The circular convolution can be done by FFT. A filter with 256 values needs ${long.direct} multiplications for each result directly, but about ${Math.round(long.blocks)} with blocks of 1024. For short filters such as these, direct is faster.`}
            </T>
            <T variant="caption" tone="faint">
              Count: two FFTs of N/2·log₂N complex products and N products in between, 4 real multiplications each; the FFT of h is done once. Better FFTs and real signals need fewer.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="blockconv" />
      </Stack>
    </Screen>
  );
}
