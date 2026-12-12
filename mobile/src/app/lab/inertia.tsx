import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { inertiaFmt, parseInertia, solveInertia, type InertiaResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; rects: string }[] = [
  { label: 'T-section', rects: '20 80 40 0; 100 20 0 80' },
  { label: 'I-section', rects: '100 10 0 0; 10 80 45 10; 100 10 0 90' },
  { label: 'Angle (L)', rects: '100 10 0 0; 10 90 0 10' },
  { label: 'Channel', rects: '10 100 0 0; 50 10 10 0; 50 10 10 90' },
  { label: 'Box', rects: '100 10 0 0; 10 80 0 10; 10 80 90 10; 100 10 0 90' },
];

/** The section to scale, with the centroid, the centroidal axes and the major principal axis. */
function Section({ r, width, current }: { r: InertiaResult; width: number; current: number }) {
  const { c } = useTheme();
  const rects = r.input.rects;
  const maxX = Math.max(...rects.map((q) => q.x + q.b));
  const maxY = Math.max(...rects.map((q) => q.y + q.h));
  const pad = 26;
  const avail = Math.max(120, width - 2 * pad);
  const k = Math.min(avail / maxX, 240 / maxY);
  const height = maxY * k + 2 * pad;
  const ox = (width - maxX * k) / 2;
  const X = (x: number) => ox + x * k;
  const Y = (y: number) => height - pad - y * k;
  const cx = X(r.xBar);
  const cy = Y(r.yBar);
  const reach = Math.max(maxX, maxY) * k * 0.6;
  const th = r.theta === null ? null : (r.theta * Math.PI) / 180;
  return (
    <Svg width={width} height={height}>
      <G>
        {rects.map((q, i) => (
          <G key={i}>
            <Rect x={X(q.x)} y={Y(q.y + q.h)} width={q.b * k} height={q.h * k} fill={c.accent} fillOpacity={i === current ? 0.45 : 0.15} stroke={i === current ? c.accent : c.text} strokeWidth={i === current ? 2.5 : 1.5} />
            <SvgText x={X(q.x + q.b / 2)} y={Y(q.y + q.h / 2) + 4} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
              {String(i + 1)}
            </SvgText>
          </G>
        ))}
        <Line x1={X(0) - 12} y1={cy} x2={X(maxX) + 12} y2={cy} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="6 4" />
        <Line x1={cx} y1={Y(maxY) - 12} x2={cx} y2={Y(0) + 12} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="6 4" />
        {th !== null && Math.abs(r.theta!) > 0.01 && Math.abs(Math.abs(r.theta!) - 90) > 0.01 ? (
          <Line x1={cx - reach * Math.cos(th)} y1={cy + reach * Math.sin(th)} x2={cx + reach * Math.cos(th)} y2={cy - reach * Math.sin(th)} stroke={c.warning} strokeWidth={2} />
        ) : null}
        <Circle cx={cx} cy={cy} r={5} fill={c.danger} />
        <SvgText x={X(maxX) + 2} y={cy - 5} fontSize={11} fill={c.text} textAnchor="end">
          x
        </SvgText>
        <SvgText x={cx + 5} y={Y(maxY) - 2} fontSize={11} fill={c.text}>
          y
        </SvgText>
        <SvgText x={X(0)} y={height - 6} fontSize={10} fill={c.text}>
          (0, 0)
        </SvgText>
      </G>
    </Svg>
  );
}

export default function InertiaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [rects, setRects] = useState(e0.rects);
  const [width, setWidth] = useState(320);
  const parsed = parseInertia(rects);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<InertiaResult>(() => solveInertia(parseInertia(e0.rects).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInertia(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const tilted = r.theta !== null && Math.abs(r.theta) > 0.01 && Math.abs(Math.abs(r.theta) - 90) > 0.01;

  return (
    <Screen title="Moment of inertia of composite sections" subtitle="Build a section from rectangles: centroid, parallel axis theorem, section modulus and principal axes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={rects === e.rects} onPress={() => setRects(e.rects)} testID={`mi-example-${i}`} />
              ))}
            </Row>
            <Input label='Rectangles as "b h x y" in mm (width, height, bottom-left corner), separated by semicolons' value={rects} onChangeText={setRects} autoCorrect={false} testID="mi-rects" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mi-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mi-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mi-summary">{`A = ${inertiaFmt(r.area)} mm²; kx = ${Number(r.kx.toPrecision(4))} mm; smaller section modulus Z = ${inertiaFmt(Math.min(r.zTop, r.zBottom))} mm³.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The section</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Section of ${r.input.rects.length} rectangles with its centroid at x ${Number(r.xBar.toPrecision(4))} mm, y ${Number(r.yBar.toPrecision(4))} mm.`}
            >
              <Section r={r} width={width} current={s.index} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Rectangle being added" />
              <LegendItem color={c.danger} mark="●" label="Centroid" />
              <LegendItem color={c.secondary} mark="┄" label="Centroidal x and y axes" />
              {tilted ? <LegendItem color={c.warning} mark="—" label="Axis of I1 (largest I)" /> : null}
            </Row>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`mi-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Find the centroid first: ȳ = Σ A·y / Σ A. Then each piece adds its own b·h³/12 plus A·d², where d is the distance from its centroid to the section centroid (the parallel axis theorem).'}</T>
            <T variant="small">{'The section modulus Z = I / y_max sets the bending stress σ = M / Z; for an unsymmetric section the fibre further from the centroid carries the larger stress.'}</T>
            <T variant="small">{'If the section has an axis of symmetry, Ixy = 0 and x and y are principal axes. Angles and other unsymmetric sections bend about tilted principal axes.'}</T>
            <T variant="caption" tone="faint">
              {'Rectangles only, measured in mm from the bottom-left corner; pieces may touch but not overlap, so build holes from the pieces around them. Thin-wall approximations are not used: every value is exact for the rectangles given. The principal angle is measured anticlockwise from the x axis.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="inertia" />
      </Stack>
    </Screen>
  );
}
