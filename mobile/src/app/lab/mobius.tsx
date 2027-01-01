import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { mobiusAt, parseMobius, showCx, solveMobius, type CircleShape, type MbCx, type CxPoint, type MobiusFields, type MobiusResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const START: MobiusFields = { mode: 'image', a: '0', b: '1', c: '1', d: '0', shape: 'circle', centre: '1', radius: '1', lx: '0', ly: '1', l0: '1', z: ['1', 'i', '-1'], w: ['i', '0', '-i'] };
const EXAMPLES: { label: string; f: MobiusFields }[] = [
  { label: '1/z: circle to line', f: START },
  { label: '1/z: line to circle', f: { ...START, shape: 'line' } },
  { label: 'Half-plane to disc', f: { ...START, a: '1', b: '-i', c: '1', d: 'i', shape: 'line', l0: '0' } },
  { label: 'Three points', f: { ...START, mode: 'points' } },
  { label: 'With infinity', f: { ...START, mode: 'points', z: ['inf', 'i', '0'], w: ['0', 'i', 'inf'] } },
];

/** Points of the curve that are followed from the left picture to the right one. */
function marks(r: MobiusResult): CxPoint[] {
  if (r.input.mode === 'points') return r.input.z;
  const s = r.from;
  if (s.kind === 'circle') return [0, 90, 180, 270].map((t) => ({ re: s.centre.re + s.radius * Math.cos((t * Math.PI) / 180), im: s.centre.im + s.radius * Math.sin((t * Math.PI) / 180) }));
  const k = s.x * s.x + s.y * s.y;
  const len = Math.sqrt(k);
  return [-1, 0, 1].map((t) => ({ re: (s.x * s.k) / k + (t * s.y) / len, im: (s.y * s.k) / k - (t * s.x) / len }));
}

/** One plane: the curve, the coloured side and the numbered points. */
function Plane({ shape, points, pole, name, color, x0, size }: { shape: CircleShape; points: CxPoint[]; pole: CxPoint; name: string; color: string; x0: number; size: number }) {
  const { c } = useTheme();
  const near = points.filter((p): p is MbCx => p !== null);
  let [mx, my, half] = [0, 0, 1];
  if (shape.kind === 'circle') [mx, my, half] = [shape.centre.re, shape.centre.im, shape.radius * 1.55];
  else {
    const k = shape.x ** 2 + shape.y ** 2;
    [mx, my] = [(shape.x * shape.k) / k, (shape.y * shape.k) / k];
    half = 1.35 * Math.max(0.5, Math.min(6 * Math.max(0.5, Math.hypot(mx, my)), ...[Math.max(...near.map((p) => Math.max(Math.abs(p.re - mx), Math.abs(p.im - my))))].filter(Number.isFinite)));
  }
  const px = (v: number) => x0 + size / 2 + ((v - mx) / half) * (size / 2);
  const py = (v: number) => 24 + size / 2 - ((v - my) / half) * (size / 2);
  const inView = (p: MbCx) => Math.abs(p.re - mx) <= half * 0.97 && Math.abs(p.im - my) <= half * 0.97;
  const box: MbCx[] = [{ re: mx - half, im: my - half }, { re: mx + half, im: my - half }, { re: mx + half, im: my + half }, { re: mx - half, im: my + half }];
  const boxPath = `M${x0},24 h${size} v${size} h${-size} Z`;
  let area = '';
  let edge: MbCx[] = [];
  if (shape.kind === 'circle') {
    const R = (shape.radius / half) * (size / 2);
    const [cx, cy] = [px(shape.centre.re), py(shape.centre.im)];
    const ring = `M${cx - R},${cy} a${R},${R} 0 1 0 ${2 * R},0 a${R},${R} 0 1 0 ${-2 * R},0 Z`;
    area = shape.inside ? ring : `${boxPath} ${ring}`;
  } else {
    // Cut the square of the picture with the line.
    const value = (p: MbCx) => shape.x * p.re + shape.y * p.im - shape.k;
    const kept: MbCx[] = [];
    box.forEach((p, i) => {
      const q = box[(i + 1) % 4]!;
      const [vp, vq] = [value(p), value(q)];
      if (vp >= 0) kept.push(p);
      if (vp * vq < 0) {
        const t = vp / (vp - vq);
        const cut = { re: p.re + t * (q.re - p.re), im: p.im + t * (q.im - p.im) };
        kept.push(cut);
        edge.push(cut);
      } else if (vp === 0) edge.push(p);
    });
    edge = edge.slice(0, 2);
    area = kept.length ? `${kept.map((p, i) => `${i ? 'L' : 'M'}${px(p.re)},${py(p.im)}`).join(' ')} Z` : '';
  }
  const [ax, ay] = [px(0), py(0)];
  return (
    <G>
      <SvgText x={x0 + size / 2} y={15} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        {name}
      </SvgText>
      <Rect x={x0} y={24} width={size} height={size} fill={c.cardAlt} stroke={c.border} strokeWidth={1} />
      <Path d={area} fill={color} fillOpacity={0.24} fillRule="evenodd" />
      {ax > x0 && ax < x0 + size ? <Line x1={ax} y1={24} x2={ax} y2={24 + size} stroke={c.textMuted} strokeWidth={1} /> : null}
      {ay > 24 && ay < 24 + size ? <Line x1={x0} y1={ay} x2={x0 + size} y2={ay} stroke={c.textMuted} strokeWidth={1} /> : null}
      {shape.kind === 'circle' ? (
        <Circle cx={px(shape.centre.re)} cy={py(shape.centre.im)} r={(shape.radius / half) * (size / 2)} stroke={color} strokeWidth={3} fill="none" />
      ) : edge.length === 2 ? (
        <Line x1={px(edge[0]!.re)} y1={py(edge[0]!.im)} x2={px(edge[1]!.re)} y2={py(edge[1]!.im)} stroke={color} strokeWidth={3} />
      ) : null}
      {pole && inView(pole) ? (
        <SvgText x={px(pole.re)} y={py(pole.im) + 6} fontSize={17} fontWeight="700" textAnchor="middle" fill={c.danger}>
          ×
        </SvgText>
      ) : null}
      {points.map((p, i) =>
        p && inView(p) ? (
          <G key={i}>
            <Circle cx={px(p.re)} cy={py(p.im)} r={9} fill={c.card} stroke={c.text} strokeWidth={1.5} />
            <SvgText x={px(p.re)} y={py(p.im) + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {i + 1}
            </SvgText>
          </G>
        ) : null,
      )}
    </G>
  );
}

export default function MobiusLab() {
  const { c } = useTheme();
  const [f, setF] = useState<MobiusFields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseMobius(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MobiusResult>(() => solveMobius(parseMobius(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMobius(parsed.values));
  const r = last;
  const from = marks(r);
  const to = from.map((z) => mobiusAt(r.input.m, z));
  const size = (width - 12) / 2;
  const field = (key: 'a' | 'b' | 'c' | 'd' | 'centre' | 'radius' | 'lx' | 'ly' | 'l0', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} autoCapitalize="none" autoCorrect={false} testID={`mb-${key}`} />
    </View>
  );
  const point = (set: 'z' | 'w', i: number) => (
    <View key={i} style={{ flex: 1 }}>
      <Input label={`${set}${i + 1}`} value={f[set][i]!} onChangeText={(v) => setF({ ...f, [set]: f[set].map((x, j) => (j === i ? v : x)) as [string, string, string] })} autoCapitalize="none" autoCorrect={false} testID={`mb-${set}${i + 1}`} />
    </View>
  );

  return (
    <Screen title="Möbius transformation" subtitle="w = (az + b) / (cz + d) turns circles and lines into circles and lines." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={JSON.stringify(x.f) === JSON.stringify(f)} onPress={() => setF(x.f)} testID={`mb-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Image of a curve" selected={f.mode === 'image'} onPress={() => setF({ ...f, mode: 'image' })} testID="mb-mode-image" />
              <Chip label="Find it from three points" selected={f.mode === 'points'} onPress={() => setF({ ...f, mode: 'points' })} testID="mb-mode-points" />
            </Row>
            {f.mode === 'image' ? (
              <Stack gap={space.sm}>
                <Row gap={space.sm}>
                  {field('a', 'a')}
                  {field('b', 'b')}
                  {field('c', 'c')}
                  {field('d', 'd')}
                </Row>
                <Row wrap gap={space.xs}>
                  <Chip label="Circle" selected={f.shape === 'circle'} onPress={() => setF({ ...f, shape: 'circle' })} testID="mb-shape-circle" />
                  <Chip label="Line" selected={f.shape === 'line'} onPress={() => setF({ ...f, shape: 'line' })} testID="mb-shape-line" />
                </Row>
                {f.shape === 'circle' ? (
                  <Row gap={space.sm}>
                    {field('centre', 'Centre')}
                    {field('radius', 'Radius')}
                  </Row>
                ) : (
                  <Row gap={space.sm}>
                    {field('lx', 'x times')}
                    {field('ly', '+ y times')}
                    {field('l0', '= number')}
                  </Row>
                )}
              </Stack>
            ) : (
              <Stack gap={space.sm}>
                <Row gap={space.sm}>{[0, 1, 2].map((i) => point('z', i))}</Row>
                <Row gap={space.sm}>{[0, 1, 2].map((i) => point('w', i))}</Row>
              </Stack>
            )}
            <T variant="caption" tone="faint">
              {f.mode === 'image' ? 'Write complex numbers like 2, i or 1 − 2i.' : 'z1 goes to w1, z2 to w2 and z3 to w3. Write inf for infinity.'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID="mb-planes" accessible accessibilityRole="image" accessibilityLabel={`Two planes side by side. ${r.answer} Followed points: ${from.map((z, i) => `${showCx(z)} goes to ${showCx(to[i]!)}`).join(', ')}.`}>
              <Svg width={width} height={size + 28}>
                <Plane shape={r.from} points={from} pole={r.pole} name="z-plane" color={c.secondary} x0={1} size={size} />
                <Plane shape={r.to} points={to} pole={null} name="w-plane" color={c.accent} x0={size + 11} size={size} />
              </Svg>
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="z" label="before, with one side coloured" />
              <LegendItem color={c.accent} mark="w" label="after, the same side coloured" />
              <LegendItem color={c.danger} mark="×" label="goes to infinity" />
            </Row>
            {from.map((z, i) => (
              <T key={i} variant="small" testID="mb-point">
                {`Point ${i + 1}: ${showCx(z)} → ${showCx(to[i]!)}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Why?</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="mb-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'w = (az + b) / (cz + d),  ad − bc ≠ 0\n(w−w1)(w2−w3)   (z−z1)(z2−z3)\n───────────── = ─────────────\n(w−w3)(w2−w1)   (z−z3)(z2−z1)'}
            </T>
            <T variant="small">A line is a circle through infinity. So the image is a line exactly when the curve runs through z = −d/c, the point that goes to infinity.</T>
            <T variant="small">Three points fix the whole transformation. If one of them is infinity, leave out the two brackets that contain it.</T>
            <T variant="small">Angles between curves stay the same. Engineers use this to turn a hard shape, such as a half-plane, into an easy one, such as a disc.</T>
            <T variant="caption" tone="faint">
              The two pictures have different scales, and points outside a picture are only listed below it. Numbers are rounded to 4 digits.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mobius" />
      </Stack>
    </Screen>
  );
}
