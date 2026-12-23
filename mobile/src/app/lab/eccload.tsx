import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseEccLoad, showEccLoad, solveEccLoad, type EccLoadInput, type EccLoadResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const BASE = { p: '600', b: '3', d: '2', ex: '300', ey: '0' };
const EXAMPLES = [
  { label: 'Inside the kern', ...BASE },
  { label: 'Edge of the middle third', ...BASE, ex: '500' },
  { label: 'Too far out', ...BASE, ex: '900' },
  { label: 'Two directions', ...BASE, ex: '−300', ey: '200' },
  { label: 'In the middle', ...BASE, ex: '0' },
];

/** Plan of the section with the kern, the load, the corner stresses and the line of zero stress. */
function Plan({ r, width }: { r: EccLoadResult; width: number }) {
  const { c } = useTheme();
  const { b, d, ex, ey } = r.input;
  const scale = Math.min((width - 90) / b, 190 / d);
  const w = b * scale;
  const h = d * scale;
  const cx = width / 2;
  const cy = 24 + h / 2;
  const px = (x: number) => cx + x * w;
  const py = (y: number) => cy - y * h;
  // Clip the rectangle to the side where the stress is negative (coordinates as shares of b and d).
  const s = (x: number, y: number) => 1 + 2 * r.kx * x + 2 * r.ky * y;
  const box: [number, number][] = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];
  const pulled: [number, number][] = [];
  const zero: [number, number][] = [];
  box.forEach((a, i) => {
    const q = box[(i + 1) % 4]!;
    const [sa, sq] = [s(...a), s(...q)];
    if (sa < 0) pulled.push(a);
    if (sa * sq < 0) {
      const t = sa / (sa - sq);
      const z: [number, number] = [a[0] + t * (q[0] - a[0]), a[1] + t * (q[1] - a[1])];
      pulled.push(z);
      zero.push(z);
    }
  });
  const pts = (a: [number, number][]) => a.map(([x, y]) => `${px(x)},${py(y)}`).join(' ');
  return (
    <Svg width={width} height={h + 50}>
      <Rect x={px(-0.5)} y={py(0.5)} width={w} height={h} fill={c.accent} fillOpacity={0.16} />
      {pulled.length > 2 && !r.inside ? <Polygon points={pts(pulled)} fill={c.danger} fillOpacity={0.3} /> : null}
      <Polygon points={pts([[1 / 6, 0], [0, 1 / 6], [-1 / 6, 0], [0, -1 / 6]])} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1.5} />
      <Rect x={px(-0.5)} y={py(0.5)} width={w} height={h} fill="none" stroke={c.text} strokeWidth={2} />
      <Line x1={px(-0.5)} y1={cy} x2={px(0.5)} y2={cy} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4,4" />
      <Line x1={cx} y1={py(0.5)} x2={cx} y2={py(-0.5)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4,4" />
      {zero.length === 2 && !r.inside ? <Line x1={px(zero[0]![0])} y1={py(zero[0]![1])} x2={px(zero[1]![0])} y2={py(zero[1]![1])} stroke={c.danger} strokeWidth={2.5} /> : null}
      <Circle cx={px(ex / 1000 / b)} cy={py(ey / 1000 / d)} r={7} fill={c.secondary} stroke={c.text} strokeWidth={1.5} />
      {box.map(([x, y], i) => (
        <G key={i}>
          <SvgText x={px(x)} y={y > 0 ? py(y) - 8 : py(y) + 18} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
            {showEccLoad(r.corners[i]!)}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

/** Pressure along the side on which the load is off centre, drawn downwards; on soil as a second shape. */
function Pressure({ r, width }: { r: EccLoadResult; width: number }) {
  const { c } = useTheme();
  const alongB = r.input.ey === 0;
  const k = alongB ? r.kx : r.ky;
  const e = (alongB ? r.input.ex / r.input.b : r.input.ey / r.input.d) / 1000;
  const left = 40;
  const w = width - 80;
  const x = (u: number) => left + (u + 0.5) * w;
  const top = Math.max(r.max, r.soil?.max ?? 0);
  const low = Math.min(0, r.min);
  const y0 = 40 + (-low / (top - low)) * 96;
  const y = (v: number) => y0 + (v / (top - low)) * 96;
  const [q1, q2] = [r.mean * (1 - k), r.mean * (1 + k)];
  const sign = e >= 0 ? 1 : -1;
  const edge = sign * 0.5;
  return (
    <Svg width={width} height={164}>
      <Polygon points={`${x(-0.5)},${y0} ${x(-0.5)},${y(q1)} ${x(0.5)},${y(q2)} ${x(0.5)},${y0}`} fill={c.accent} fillOpacity={0.22} stroke={c.accent} strokeWidth={2} />
      {r.soil ? <Polygon points={`${x(edge)},${y0} ${x(edge)},${y(r.soil.max)} ${x(edge - (sign * r.soil.length) / r.soil.side)},${y0}`} fill={c.warning} fillOpacity={0.2} stroke={c.warning} strokeWidth={2} strokeDasharray="6,4" /> : null}
      <Line x1={x(-0.5)} y1={y0} x2={x(0.5)} y2={y0} stroke={c.text} strokeWidth={3} />
      <Line x1={x(e)} y1={4} x2={x(e)} y2={y0 - 5} stroke={c.secondary} strokeWidth={3} />
      <Polygon points={`${x(e) - 6},${y0 - 10} ${x(e) + 6},${y0 - 10} ${x(e)},${y0 - 1}`} fill={c.secondary} />
      <SvgText x={x(e) + (e > 0.3 ? -8 : 8)} y={15} fontSize={13} fontWeight="700" textAnchor={e > 0.3 ? 'end' : 'start'} fill={c.text}>
        P
      </SvgText>
      <SvgText x={left - 5} y={y(q1) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        {showEccLoad(Number(q1.toPrecision(3)))}
      </SvgText>
      <SvgText x={left + w + 5} y={y(q2) + 4} fontSize={11} fill={c.text}>
        {showEccLoad(Number(q2.toPrecision(3)))}
      </SvgText>
    </Svg>
  );
}

export default function EccentricLoadLab() {
  const { c } = useTheme();
  const [f, setF] = useState(BASE);
  const [width, setWidth] = useState(320);
  const parsed = parseEccLoad(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<EccLoadResult>(() => solveEccLoad(parseEccLoad(BASE).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveEccLoad(parsed.values));
  const oneAxis = r.input.ex === 0 || r.input.ey === 0;
  const field = (key: keyof EccLoadInput, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} testID={`ec-${key}`} />
    </View>
  );

  return (
    <Screen title="Eccentric load" subtitle="Press beside the middle and the base bends too. When does it lift?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`ec-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('p', 'Load P (kN)')}
              {field('b', 'Width b (m)')}
              {field('d', 'Depth d (m)')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('ex', 'ex (mm)')}
              {field('ey', 'ey (mm)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ec-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ec-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Section seen from above. Stress in kPa at the corners: left bottom ${showEccLoad(r.corners[0])}, right bottom ${showEccLoad(r.corners[1])}, right top ${showEccLoad(r.corners[2])}, left top ${showEccLoad(r.corners[3])}. The load is ${r.inside ? 'inside' : 'outside'} the kern.`}
            >
              <Plan r={r} width={width} />
              {oneAxis ? <Pressure r={r} width={width} /> : null}
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="●" label="load" />
              <LegendItem color={c.accent} mark="◆" label="kern" />
              {r.inside ? null : <LegendItem color={c.danger} mark="■" label="tension" />}
              {r.soil ? <LegendItem color={c.warning} mark="- -" label="pressure on soil" /> : null}
            </Row>
            <T variant="small" testID="ec-soil">
              {r.inside
                ? 'Corner stresses in kPa, compression positive. The load is inside the kern, so soil or masonry can carry it without a gap.'
                : r.soil
                  ? `Soil cannot pull. The base lifts on one side, only ${showEccLoad(r.soil.length)} m of ${showEccLoad(r.soil.side)} m stay in contact, and the pressure rises to ${showEccLoad(r.soil.max)} kPa.`
                  : 'Soil cannot pull, so there part of the base would lift. For a load off both axes that pressure needs a longer calculation, which is not done here.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <View testID="ec-working">
              {r.working.map((w) => (
                <T key={w} variant="small">
                  {w}
                </T>
              ))}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'σ = P/A · (1 ± 6ex/b ± 6ey/d)\nno tension: 6|ex|/b + 6|ey|/d ≤ 1'}
            </T>
            <T variant="small">A load beside the middle is the same load in the middle plus a moment P·e.</T>
            <T variant="small">Middle-third rule: on one axis the load may move b/6 to each side. At exactly b/6 the far edge has zero stress and the near edge twice the mean.</T>
            <T variant="small">Dams, walls and footings are checked like this, because soil and masonry joints cannot pull.</T>
            <T variant="caption" tone="faint">
              For a short, stiff block with elastic stresses. A slender column also bends sideways, which makes e larger. A round section has a round kern with the radius D/8.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="eccload" />
      </Stack>
    </Screen>
  );
}
