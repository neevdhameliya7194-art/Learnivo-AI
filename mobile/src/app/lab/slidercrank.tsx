import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseSlider, showPlate, sliderAt, solveSlider, type SliderResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Car engine', r: '50', L: '200', rpm: '3000', deg: '30', m: '0', gas: '0' },
  { label: 'With gas force', r: '50', L: '200', rpm: '1500', deg: '30', m: '1.2', gas: '15000' },
  { label: 'Inertia only', r: '50', L: '200', rpm: '3000', deg: '30', m: '1.2', gas: '0' },
  { label: 'Short rod', r: '100', L: '160', rpm: '300', deg: '120', m: '0', gas: '0' },
];

/** Crank, connecting rod and piston to scale, with the piston's direction of travel. */
function Mechanism({ r, width }: { r: SliderResult; width: number }) {
  const { c } = useTheme();
  const { r: rad, L, deg } = r.input;
  const block = 40;
  const k = (width - 20 - block) / (2 * rad + L);
  const R = rad * k;
  const cy = Math.max(R, 26) + 26;
  const cx = 8 + R;
  const t = (deg * Math.PI) / 180;
  const [px, py] = [cx + R * Math.cos(t), cy - R * Math.sin(t)];
  const gx = cx + (rad + L - r.x) * k;
  const [tdc, bdc] = [cx + R + L * k, cx - R + L * k];
  const dir = r.v > 0 ? -1 : 1;
  const ax = gx + block / 2 - 8;
  return (
    <Svg width={width} height={2 * cy + 10}>
      <Line x1={bdc - 12} y1={cy - 19} x2={width - 2} y2={cy - 19} stroke={c.textMuted} strokeWidth={4} />
      <Line x1={bdc - 12} y1={cy + 19} x2={width - 2} y2={cy + 19} stroke={c.textMuted} strokeWidth={4} />
      <Line x1={cx} y1={cy} x2={width - 2} y2={cy} stroke={c.textMuted} strokeWidth={1} strokeDasharray="6 4" />
      <Circle cx={cx} cy={cy} r={R} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4 4" fill="none" />
      <Rect x={gx - 8} y={cy - 16} width={block} height={32} rx={4} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={2} />
      <Line x1={cx} y1={cy} x2={px} y2={py} stroke={c.warning} strokeWidth={6} strokeLinecap="round" />
      <Line x1={px} y1={py} x2={gx} y2={cy} stroke={c.accent} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={cx} cy={cy} r={5} fill={c.text} />
      <Circle cx={px} cy={py} r={5} fill={c.text} />
      <Circle cx={gx} cy={cy} r={4} fill={c.text} />
      {r.v ? (
        <G>
          <Line x1={ax - dir * 14} y1={cy - 34} x2={ax + dir * 6} y2={cy - 34} stroke={c.danger} strokeWidth={3} />
          <Polygon points={`${ax + dir * 14},${cy - 34} ${ax + dir * 4},${cy - 40} ${ax + dir * 4},${cy - 28}`} fill={c.danger} />
        </G>
      ) : null}
      <Line x1={tdc} y1={cy + 22} x2={tdc} y2={cy + 30} stroke={c.text} strokeWidth={2} />
      <Line x1={bdc} y1={cy + 22} x2={bdc} y2={cy + 30} stroke={c.text} strokeWidth={2} />
      <SvgText x={tdc} y={cy + 43} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        TDC
      </SvgText>
      <SvgText x={bdc} y={cy + 43} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        BDC
      </SvgText>
    </Svg>
  );
}

/** Speed and acceleration over one turn, each drawn against its own largest value. */
function Curves({ r, width }: { r: SliderResult; width: number }) {
  const { c } = useTheme();
  const [x0, x1, top, bottom] = [10, width - 10, 22, 172];
  const mid = (top + bottom) / 2;
  const pts = Array.from({ length: 121 }, (_, i) => ({ deg: i * 3, ...sliderAt(r.input, i * 3) }));
  const vMax = Math.max(...pts.map((p) => Math.abs(p.v)));
  const aMax = Math.max(...pts.map((p) => Math.max(Math.abs(p.a), Math.abs(p.aApprox))));
  const X = (d: number) => x0 + (d / 360) * (x1 - x0);
  const Y = (f: number) => mid - f * ((bottom - top) / 2);
  const path = (f: (p: (typeof pts)[number]) => number) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.deg).toFixed(1)},${Y(f(p)).toFixed(1)}`).join('');
  const now = X(r.input.deg);
  return (
    <Svg width={width} height={198}>
      <SvgText x={x0} y={13} fontSize={12} fontWeight="700" fill={c.text}>
        towards the crank ↑
      </SvgText>
      <Line x1={x0} y1={mid} x2={x1} y2={mid} stroke={c.textMuted} strokeWidth={1.2} />
      <Line x1={now} y1={top} x2={now} y2={bottom} stroke={c.text} strokeWidth={1.2} strokeDasharray="4 4" />
      <Path d={path((p) => p.aApprox / aMax)} stroke={c.warning} strokeWidth={1.8} strokeDasharray="5 4" fill="none" />
      <Path d={path((p) => p.a / aMax)} stroke={c.secondary} strokeWidth={2.6} fill="none" />
      <Path d={path((p) => p.v / vMax)} stroke={c.accent} strokeWidth={2.6} fill="none" />
      <Circle cx={now} cy={Y(r.v / vMax)} r={5} fill={c.accent} />
      <Circle cx={now} cy={Y(r.a / aMax)} r={5} fill={c.secondary} />
      {[0, 90, 180, 270, 360].map((d) => (
        <SvgText key={d} x={X(d)} y={190} fontSize={12} textAnchor={d === 0 ? 'start' : d === 360 ? 'end' : 'middle'} fill={c.text}>
          {`${d}°`}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function SliderCrankLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSlider(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SliderResult>(() => solveSlider(parseSlider(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSlider(parsed.values));
  const r = last;
  const turn = (by: number) => setF({ ...f, deg: String((r.input.deg + by + 360) % 360) });
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`sk-${key}`} />
    </View>
  );

  return (
    <Screen title="Slider-crank mechanism" subtitle="How an engine turns the push on a piston into rotation, one crank angle at a time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`sk-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('r', 'Crank radius (mm)')}
              {field('L', 'Rod length (mm)')}
            </Row>
            <Row gap={space.sm}>
              {field('rpm', 'Speed (rev/min)')}
              {field('deg', 'Crank angle (°)')}
            </Row>
            <Row gap={space.sm}>
              {field('m', 'Piston mass (kg)')}
              {field('gas', 'Gas force (N)')}
            </Row>
            <T variant="caption" tone="faint">
              The angle is 0 at top dead centre (TDC). Leave mass and gas force at 0 to look at the motion alone.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Crank at ${showPlate(r.input.deg)} degrees, rod leaning ${showPlate(Math.abs(r.phi))} degrees, piston ${showPlate(r.x * 1000)} mm from top dead centre.`}
            >
              <Mechanism r={r} width={width} />
            </View>
            <Row wrap gap={space.xs}>
              <Chip label="15° back" onPress={() => turn(-15)} testID="sk-back" />
              <Chip label="15° forward" onPress={() => turn(15)} testID="sk-forward" />
            </Row>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="r" label="crank" />
              <LegendItem color={c.accent} mark="L" label="connecting rod" />
              <LegendItem color={c.secondary} mark="■" label="piston" />
              <LegendItem color={c.danger} mark="→" label="direction of travel" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One full turn</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Piston speed and acceleration against crank angle. The top speed is ${showPlate(r.top.v)} m/s at ${showPlate(r.top.deg)} degrees.`}>
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="v" label="speed" />
              <LegendItem color={c.secondary} mark="a" label="acceleration" />
              <LegendItem color={c.warning} mark="- -" label="usual formula for a" />
            </Row>
            <T variant="caption" tone="faint">
              Each curve is scaled to its own largest value.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="sk-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'v ≈ ωr(sin θ + sin 2θ/2n)\na ≈ ω²r(cos θ + cos 2θ/n)\nn = L/r'}
            </T>
            <T variant="small">At 90° of crank the piston is already past the middle of its stroke, because the leaning rod pulls it further. The shorter the rod, the bigger the effect.</T>
            <T variant="small">The acceleration is largest at top dead centre, ω²r(1 + 1/n). It grows with the square of the speed, which is why fast engines need light pistons.</T>
            <T variant="caption" tone="faint">
              The cylinder is in line with the crank (no offset), and the crank turns at a steady speed. Friction, the weight of the piston and the inertia of the rod itself are left out. The usual formulas drop the small terms in 1/n³, so they drift from the exact values when the rod is short.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="slidercrank" />
      </Stack>
    </Screen>
  );
}
