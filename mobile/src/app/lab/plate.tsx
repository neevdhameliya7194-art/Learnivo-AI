import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parsePlateGrid, plateNote, showPlate, solvePlateGrid, type PlateGridResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'One hot side', top: '100', right: '0', bottom: '0', left: '0', n: '4', w: '1', start: '0' },
  { label: 'Four different sides', top: '100', right: '75', bottom: '0', left: '50', n: '4', w: '1.5', start: '0' },
  { label: 'Finer grid', top: '100', right: '20', bottom: '100', left: '20', n: '8', w: '1', start: '0' },
  { label: 'Finer, best factor', top: '100', right: '20', bottom: '100', left: '20', n: '8', w: '1.45', start: '0' },
];

/** The plate as a heat map: one square around each inner point, warm and cold by tint. */
function Plate({ r, sweep, width }: { r: PlateGridResult; sweep: number; width: number }) {
  const { c } = useTheme();
  const { top, right, bottom, left, n, start } = r.input;
  const u = r.frames[sweep]!;
  const m = n - 1;
  const edge = 44;
  const side = Math.min(width - 2 * edge, 300);
  const [x0, y0] = [(width - side) / 2, 30];
  const size = side / m;
  const all = [top, right, bottom, left, start];
  const [lo, hi] = [Math.min(...all), Math.max(...all)];
  const tint = (t: number) => (hi > lo ? Math.min(1, Math.max(0, (t - lo) / (hi - lo))) : 0.5);
  const fill = (t: number) => (tint(t) >= 0.5 ? c.danger : c.secondary);
  const strength = (t: number) => 0.05 + Math.abs(tint(t) - 0.5) * 0.8;
  const places = size > 52 ? 2 : 0;
  const bars = [
    { t: top, x: x0, y: y0 - 8, w: side, h: 8 },
    { t: bottom, x: x0, y: y0 + side, w: side, h: 8 },
    { t: left, x: x0 - 8, y: y0, w: 8, h: side },
    { t: right, x: x0 + side, y: y0, w: 8, h: side },
  ];
  return (
    <Svg width={width} height={y0 + side + 32}>
      {bars.map((b, i) => (
        <Rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} fill={fill(b.t)} fillOpacity={0.3 + strength(b.t)} />
      ))}
      {u.map((row, i) =>
        row.map((t, j) => (
          <G key={`${i}-${j}`}>
            <Rect x={x0 + j * size} y={y0 + i * size} width={size} height={size} fill={fill(t)} fillOpacity={strength(t)} stroke={c.border} strokeWidth={1} />
            <SvgText x={x0 + (j + 0.5) * size} y={y0 + (i + 0.5) * size + 4} fontSize={size > 40 ? 13 : 11} textAnchor="middle" fill={c.text}>
              {String(Number(t.toFixed(places))).replace('-', '−')}
            </SvgText>
          </G>
        )),
      )}
      <SvgText x={width / 2} y={y0 - 13} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`top ${showPlate(top)}`}
      </SvgText>
      <SvgText x={width / 2} y={y0 + side + 24} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`bottom ${showPlate(bottom)}`}
      </SvgText>
      <SvgText x={x0 - 12} y={y0 + side / 2} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
        {showPlate(left)}
      </SvgText>
      <SvgText x={x0 + side + 12} y={y0 + side / 2} fontSize={12} fontWeight="700" fill={c.text}>
        {showPlate(right)}
      </SvgText>
    </Svg>
  );
}

export default function PlateLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parsePlateGrid(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PlateGridResult>(() => solvePlateGrid(parsePlateGrid(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePlateGrid(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const u = r.frames[s.index]!;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`pl-${key}`} />
    </View>
  );

  return (
    <Screen title="Laplace equation on a plate" subtitle="Hold the four sides of a plate at fixed temperatures and find how warm it settles inside." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`pl-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('top', 'Top')}
              {field('bottom', 'Bottom')}
            </Row>
            <Row gap={space.sm}>
              {field('left', 'Left')}
              {field('right', 'Right')}
            </Row>
            <Row gap={space.sm}>
              {field('n', 'Squares a side')}
              {field('w', 'Factor ω')}
              {field('start', 'First guess')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Plate after sweep ${s.index}. Rows from the top: ${u.map((row) => row.map((t) => showPlate(t)).join(', ')).join('; ')}.`}
            >
              <Plate r={r} sweep={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="+" label="warmer than the middle value" />
              <LegendItem color={c.secondary} mark="−" label="colder than the middle value" />
            </Row>
            <StepControls s={s} note={plateNote(r, s.index)} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="pl-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'∂²u/∂x² + ∂²u/∂y² = 0\nu(i,j) = (up + down + left + right) / 4\nnew = old + ω(average − old)'}
            </T>
            <T variant="small">A steady temperature has no peaks or pits inside: the hottest and coldest places are always on the edge. The same equation gives the voltage in a charge-free region and the height of a stretched film.</T>
            <T variant="small">A finer grid is more accurate but needs many more sweeps. A factor between 1 and 2 overshoots on purpose and saves most of them.</T>
            <T variant="caption" tone="faint">
              A square plate with each side at one temperature, no heat made inside and none lost from the faces. The grid values differ a little from the true plate, most of all near a corner where two different sides meet. Each square of the picture shows one inner point.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="plate" />
      </Stack>
    </Screen>
  );
}
