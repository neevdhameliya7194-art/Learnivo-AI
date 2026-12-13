import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { extremaPlot, parseExtrema, sig4, solveExtrema, type ExtremaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; coef: string; line: string }[] = [
  { label: 'Bowl and a line', coef: '1, 0, 1, −4, −6, 13', line: '1, 1, 1' },
  { label: 'Saddle', coef: '1, 3, 1, −5, −5, 0', line: '' },
  { label: 'Hill top', coef: '−1, 1, −1, 3, 0, 0', line: '' },
  { label: 'Largest xy with x + y = 10', coef: '0, 1, 0, 0, 0, 0', line: '1, 1, 10' },
];

const PAD = 30;
const TOP = 10;
const BOTTOM = 26;

const KIND_WORD = { min: 'minimum', max: 'maximum', saddle: 'saddle point', none: 'no stationary point', line: 'a line of stationary points' } as const;

/** Contours of f with lighter cells where f is low, the stationary point and the constraint line. */
function ContourPlot({ r, width }: { r: ExtremaResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 360);
  const inner = size - PAD - 10;
  const pl = extremaPlot(r);
  const sx = (x: number) => PAD + ((x - pl.x0) / (pl.x1 - pl.x0)) * inner;
  const sy = (y: number) => TOP + inner - ((y - pl.y0) / (pl.y1 - pl.y0)) * inner;
  const cell = inner / pl.n;
  const cp = r.constrained?.point;
  return (
    <Svg width={size} height={TOP + inner + BOTTOM}>
      <G>
        {pl.shade.map((t, k) => (
          <Rect key={k} x={PAD + (k % pl.n) * cell} y={TOP + inner - (Math.floor(k / pl.n) + 1) * cell} width={cell + 0.5} height={cell + 0.5} fill={c.secondary} fillOpacity={0.04 + 0.4 * t} />
        ))}
      </G>
      <G>
        {pl.segments.map((s, k) => (
          <Line key={k} x1={sx(s.x1)} y1={sy(s.y1)} x2={sx(s.x2)} y2={sy(s.y2)} stroke={c.text} strokeOpacity={0.45} strokeWidth={1} />
        ))}
      </G>
      <Rect x={PAD} y={TOP} width={inner} height={inner} fill="none" stroke={c.text} strokeOpacity={0.3} />
      {pl.x0 < 0 && pl.x1 > 0 ? <Line x1={sx(0)} y1={TOP} x2={sx(0)} y2={TOP + inner} stroke={c.text} strokeOpacity={0.25} strokeDasharray="3 3" /> : null}
      {pl.y0 < 0 && pl.y1 > 0 ? <Line x1={PAD} y1={sy(0)} x2={PAD + inner} y2={sy(0)} stroke={c.text} strokeOpacity={0.25} strokeDasharray="3 3" /> : null}
      {pl.line ? <Line x1={sx(pl.line.x1)} y1={sy(pl.line.y1)} x2={sx(pl.line.x2)} y2={sy(pl.line.y2)} stroke={c.accent} strokeWidth={2.5} /> : null}
      {r.point ? <Circle cx={sx(r.point.x)} cy={sy(r.point.y)} r={6} fill={c.danger} fillOpacity={0.35} stroke={c.danger} strokeWidth={2} /> : null}
      {cp ? <Rect x={sx(cp.x) - 6} y={sy(cp.y) - 6} width={12} height={12} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={2} /> : null}
      <SvgText x={PAD} y={TOP + inner + 14} fontSize={10} textAnchor="start" fill={c.text}>
        {sig4(pl.x0)}
      </SvgText>
      <SvgText x={PAD + inner} y={TOP + inner + 14} fontSize={10} textAnchor="end" fill={c.text}>
        {sig4(pl.x1)}
      </SvgText>
      <SvgText x={PAD + inner / 2} y={TOP + inner + 22} fontSize={10} textAnchor="middle" fill={c.text}>
        x
      </SvgText>
      <SvgText x={PAD - 4} y={TOP + inner} fontSize={10} textAnchor="end" fill={c.text}>
        {sig4(pl.y0)}
      </SvgText>
      <SvgText x={PAD - 4} y={TOP + 9} fontSize={10} textAnchor="end" fill={c.text}>
        {sig4(pl.y1)}
      </SvgText>
      <SvgText x={10} y={TOP + inner / 2} fontSize={10} textAnchor="middle" fill={c.text}>
        y
      </SvgText>
    </Svg>
  );
}

export default function ExtremaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [coef, setCoef] = useState(e0.coef);
  const [line, setLine] = useState(e0.line);
  const [width, setWidth] = useState(320);
  const parsed = parseExtrema(coef, line);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ExtremaResult>(() => solveExtrema(parseExtrema(e0.coef, e0.line).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveExtrema(parsed.values));
  const r = last;
  const k = r.constrained;

  return (
    <Screen title="Maxima and minima" subtitle="For f(x, y): find where both partial derivatives vanish, classify the point with rt − s², and add a constraint with a Lagrange multiplier." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={coef === e.coef && line === e.line}
                  onPress={() => {
                    setCoef(e.coef);
                    setLine(e.line);
                  }}
                  testID={`ex-example-${i}`}
                />
              ))}
            </Row>
            <Input label="a, b, c, d, e, g in f = ax² + bxy + cy² + dx + ey + g" value={coef} onChangeText={setCoef} testID="ex-coef" />
            <Input label="Constraint p, q, r for px + qy = r (leave empty for none)" value={line} onChangeText={setLine} testID="ex-line" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ex-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="small" testID="ex-f">{`f(x, y) = ${r.fText}`}</T>
            <T variant="h3" testID="ex-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Contours of f</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Contour map of f. ${r.point ? `The ${KIND_WORD[r.kind]} is at (${sig4(r.point.x)}, ${sig4(r.point.y)}).` : `There is ${KIND_WORD[r.kind]}.`}${k?.point ? ` On the line ${k.text} the ${k.kind === 'min' ? 'minimum' : 'maximum'} is at (${sig4(k.point.x)}, ${sig4(k.point.y)}).` : ''}`}
            >
              <ContourPlot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="Darker = larger f" />
              <LegendItem color={c.text} mark="─" label="Contour (f constant)" />
              <LegendItem color={c.danger} mark="●" label="Stationary point" />
              {k ? <LegendItem color={c.accent} mark="■" label={`Best point on ${k.text}`} /> : null}
            </Row>
            <T variant="caption" tone="muted">
              {'Closed rings around a point mean a maximum or minimum; contours crossing in an X mean a saddle. On a constraint line, the optimum is where the line just touches a contour.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <T variant="small" testID="ex-partials">{`f_x = ${r.fxText} = 0 and f_y = ${r.fyText} = 0`}</T>
            <T variant="small" testID="ex-test">{`r = f_xx = ${sig4(r.r)}, s = f_xy = ${sig4(r.s)}, t = f_yy = ${sig4(r.t)}, rt − s² = ${sig4(r.disc)}`}</T>
            {r.point ? <T variant="small">{`Stationary point (${sig4(r.point.x)}, ${sig4(r.point.y)}), f = ${sig4(r.point.f)}: ${KIND_WORD[r.kind]}.`}</T> : null}
            {k ? (
              <T variant="small" testID="ex-lagrange">
                {`Lagrange: f_x = λp, f_y = λq and ${k.text}. Bordered Hessian |0 p q; p r s; q s t| = ${sig4(k.bordered)}${k.kind === 'min' ? ' < 0, so a minimum' : k.kind === 'max' ? ' > 0, so a maximum' : ' = 0, so no maximum or minimum on the line'}.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'At a stationary point f_x = f_y = 0. With r = f_xx, s = f_xy, t = f_yy: rt − s² > 0 and r > 0 is a minimum, rt − s² > 0 and r < 0 is a maximum, rt − s² < 0 is a saddle, and rt − s² = 0 means the test cannot decide.'}</T>
            <T variant="small">{'For an extremum on g(x, y) = 0, solve ∇f = λ∇g with the constraint. λ tells how fast the best value changes if the constraint’s right-hand side is moved.'}</T>
            <T variant="caption" tone="faint">
              {'This lab handles quadratic f and one straight-line constraint exactly; then the stationary point is the only candidate and is a global optimum when it is a maximum or minimum. For other functions there can be several stationary points, and each must be checked. The picture is drawn on a grid, so contours are approximate.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="extrema" />
      </Stack>
    </Screen>
  );
}
