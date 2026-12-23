import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { parseBandBrake, showBrake, solveBandBrake, type BandBrakeFields, type BandBrakeResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: ({ label: string } & BandBrakeFields)[] = [
  { label: 'Simple', find: 'force', drum: '600', mu: '0.25', wrap: '270', a: '0', b: '125', lever: '750', given: '400' },
  { label: 'Differential', find: 'force', drum: '600', mu: '0.25', wrap: '270', a: '30', b: '150', lever: '750', given: '400' },
  { label: 'Locks by itself', find: 'force', drum: '600', mu: '0.25', wrap: '270', a: '50', b: '120', lever: '750', given: '400' },
  { label: 'From the hand force', find: 'torque', drum: '400', mu: '0.3', wrap: '210', a: '20', b: '100', lever: '500', given: '150' },
];

/** Drum, band and lever. The angle of contact is true; the lengths are not to scale. */
function Brake({ r, side, width }: { r: BandBrakeResult; side: 0 | 1; width: number }) {
  const { c } = useTheme();
  const { a, b, wrap } = r.input;
  const s = r.sides[side];
  const [px, ly, R] = [Math.min(96, width * 0.28), 236, 58];
  const pinB = px + 76;
  const pinA = px - (76 * a) / b;
  const [cx, cy] = [(pinA + pinB) / 2 + 6, 84];
  const end = width - 26;
  const half = (wrap * Math.PI) / 360;
  const at = (phi: number, rad: number) => ({ x: cx + rad * Math.sin(phi), y: cy - rad * Math.cos(phi) });
  const [left, right] = [at(-half, R + 3), at(half, R + 3)];
  const [leftColor, rightColor] = side === 0 ? [c.warning, c.accent] : [c.accent, c.warning];
  const top = at(0, R + 3);
  // The turning arrow inside the drum.
  const dir = side === 0 ? 1 : -1;
  const [from, to] = [at(-0.9 * dir, 34), at(0.9 * dir, 34)];
  const tension = (v: number | null) => (v === null ? '' : ` ${showBrake(v)} N`);
  return (
    <Svg width={width} height={290}>
      <Circle cx={cx} cy={cy} r={R} fill={c.textMuted} fillOpacity={0.2} stroke={c.textMuted} strokeWidth={2} />
      <Path d={`M${from.x},${from.y} A34,34 0 0 ${dir > 0 ? 1 : 0} ${to.x},${to.y}`} stroke={c.text} strokeWidth={2.5} fill="none" />
      <Polygon points={`${to.x + dir * 6},${to.y + 8} ${to.x - dir * 8},${to.y + 3} ${to.x + dir * 5},${to.y - 7}`} fill={c.text} />
      <Circle cx={cx} cy={cy} r={4} fill={c.text} />
      <Path d={`M${left.x},${left.y} A${R + 3},${R + 3} 0 ${wrap / 2 > 180 ? 1 : 0} 1 ${top.x},${top.y}`} stroke={leftColor} strokeWidth={6} fill="none" />
      <Path d={`M${top.x},${top.y} A${R + 3},${R + 3} 0 ${wrap / 2 > 180 ? 1 : 0} 1 ${right.x},${right.y}`} stroke={rightColor} strokeWidth={6} fill="none" />
      <Line x1={left.x} y1={left.y} x2={pinA} y2={ly} stroke={leftColor} strokeWidth={5} />
      <Line x1={right.x} y1={right.y} x2={pinB} y2={ly} stroke={rightColor} strokeWidth={5} />
      <Line x1={pinA - 6} y1={ly} x2={end} y2={ly} stroke={c.text} strokeWidth={6} />
      <Polygon points={`${px},${ly + 2} ${px - 12},${ly + 24} ${px + 12},${ly + 24}`} fill={c.secondary} />
      <Circle cx={pinA} cy={ly} r={5} fill={leftColor} stroke={c.text} strokeWidth={1.5} />
      <Circle cx={pinB} cy={ly} r={5} fill={rightColor} stroke={c.text} strokeWidth={1.5} />
      {s.force ? (
        <G>
          <Line x1={end - 4} y1={ly - 56} x2={end - 4} y2={ly - 14} stroke={c.secondary} strokeWidth={4} />
          <Polygon points={`${end - 4},${ly - 4} ${end - 12},${ly - 17} ${end + 4},${ly - 17}`} fill={c.secondary} />
        </G>
      ) : null}
      <SvgText x={end + 8} y={ly - 64} fontSize={13} fontWeight="700" textAnchor="end" fill={c.text}>
        {s.force ? `P = ${showBrake(s.force)} N` : 'no force needed'}
      </SvgText>
      <SvgText x={cx + R + 18} y={cy - 26} fontSize={13} fontWeight="700" fill={c.text}>
        {s.torque === null ? 'locked' : `${showBrake(s.torque)} N·m`}
      </SvgText>
      <SvgText x={width - 6} y={cy + 2} fontSize={12} textAnchor="end" fill={c.text}>
        {`tight${tension(s.tight)}`}
      </SvgText>
      <SvgText x={width - 6} y={cy + 20} fontSize={12} textAnchor="end" fill={c.text}>
        {`slack${tension(s.slack)}`}
      </SvgText>
      {a > 0 ? (
        <SvgText x={(pinA + px) / 2} y={ly + 40} fontSize={12} textAnchor="middle" fill={c.text}>
          a
        </SvgText>
      ) : null}
      <SvgText x={(pinB + px) / 2} y={ly + 40} fontSize={12} textAnchor="middle" fill={c.text}>
        b
      </SvgText>
      <SvgText x={(end + pinB) / 2} y={ly + 40} fontSize={12} textAnchor="middle" fill={c.text}>
        lever L, from the pivot
      </SvgText>
    </Svg>
  );
}

export default function BandBrakeLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<BandBrakeFields>(e0);
  const [side, setSide] = useState<0 | 1>(0);
  const [width, setWidth] = useState(320);
  const parsed = parseBandBrake(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BandBrakeResult>(() => solveBandBrake(parseBandBrake(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBandBrake(parsed.values));
  const r = last;
  const s = r.sides[side];
  const field = (key: 'drum' | 'mu' | 'wrap' | 'a' | 'b' | 'lever' | 'given', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={`bb-${key}`} />
    </View>
  );

  return (
    <Screen title="Band brake" subtitle="A band round a drum, pulled by a lever. The turning direction changes the force you need." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`bb-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Find the force" selected={f.find === 'force'} onPress={() => setF({ ...f, find: 'force' })} testID="bb-find-force" />
              <Chip label="Find the torque" selected={f.find === 'torque'} onPress={() => setF({ ...f, find: 'torque' })} testID="bb-find-torque" />
            </Row>
            <Row gap={space.sm}>
              {field('drum', 'Drum (mm)')}
              {field('mu', 'Friction μ')}
              {field('wrap', 'Contact (°)')}
            </Row>
            <Row gap={space.sm}>
              {field('a', 'a (mm)')}
              {field('b', 'b (mm)')}
              {field('lever', 'Lever L (mm)')}
            </Row>
            {field('given', f.find === 'force' ? 'Wanted torque (N·m)' : 'Hand force P (N)')}
            <T variant="caption" tone="faint">
              a and b are the distances of the two band ends from the pivot. With a = 0 it is a simple band brake.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row wrap gap={space.xs}>
              <Chip label="Drum turns clockwise" selected={side === 0} onPress={() => setSide(0)} testID="bb-side-0" />
              <Chip label="Anticlockwise" selected={side === 1} onPress={() => setSide(1)} testID="bb-side-1" />
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A band lies over a drum that turns ${s.way}. Its ends pull up on a lever on both sides of the pivot. The ${side === 0 ? 'left' : 'right'} end is the tight one.${s.locks ? ' The brake locks by itself.' : ''}`}
            >
              <Brake r={r} side={side} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="T1" label="tight side" />
              <LegendItem color={c.accent} mark="T2" label="slack side" />
              <LegendItem color={c.secondary} mark="▲" label="pivot and hand force" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Working, drum turning ${s.way}`}</T>
            {[r.lines[0]!, ...s.lines, r.lines[1]!].map((line, i) => (
              <T key={i} variant="small" testID="bb-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'T1/T2 = e^(μθ),  torque = (T1 − T2) · r\nclockwise:      P·L = T2·b − T1·a\nanticlockwise:  P·L = T1·b − T2·a'}
            </T>
            <T variant="small">The drum drags the band along, so the end where the band comes on is the tight one. Turn the drum the other way and the two ends change places.</T>
            <T variant="small">With the tight end on the left, its pull helps the hand. That is why a differential brake needs little force one way and much more the other way.</T>
            <T variant="small">If b is not larger than a · e^(μθ), the brake locks by itself. This is useful as a back stop in hoists and dangerous in a brake that must slow down gently.</T>
            <T variant="caption" tone="faint">
              The band is thin and bends freely, its weight is left out, and μ is the same everywhere. The drum slips under the band. Heat, wear and the strength of the band are not covered. The lengths in the drawing are not to scale. This is a learning aid, not a design tool.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bandbrake" />
      </Stack>
    </Screen>
  );
}
