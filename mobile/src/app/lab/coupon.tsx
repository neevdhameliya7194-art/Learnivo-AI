import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseCoupon, showPlate, solveCoupon, type CouponResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Six faces of a die', n: '6', have: '0', goal: '6', t: '15', target: '90', seed: '1' },
  { label: '50 stickers', n: '50', have: '0', goal: '50', t: '225', target: '95', seed: '3' },
  { label: 'The last five', n: '50', have: '45', goal: '50', t: '100', target: '90', seed: '2' },
  { label: 'Half is easy', n: '50', have: '0', goal: '25', t: '35', target: '90', seed: '4' },
];

/** Chance of being finished against the number of packets, with the average and the plan marked. */
function Curve({ r, width }: { r: CouponResult; width: number }) {
  const { c } = useTheme();
  const [x0, x1, top, bottom] = [40, width - 10, 24, 176];
  const end = Math.max(5, Math.ceil(r.mean + 3 * r.sd), Math.min(r.input.t, Math.ceil(r.mean + 6 * r.sd)));
  const X = (t: number) => x0 + (t / end) * (x1 - x0);
  const Y = (p: number) => bottom - p * (bottom - top);
  const step = Math.max(1, Math.floor(end / 160));
  const pts = Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step);
  const path = pts.map((t, i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${Y(r.done[t]!).toFixed(1)}`).join('');
  const plan = Math.min(r.input.t, end);
  return (
    <Svg width={width} height={214}>
      {[0, 0.5, 1].map((p) => (
        <G key={p}>
          <Line x1={x0} y1={Y(p)} x2={x1} y2={Y(p)} stroke={c.border} strokeWidth={1} />
          <SvgText x={x0 - 5} y={Y(p) + 4} fontSize={12} textAnchor="end" fill={c.text}>
            {`${p * 100}%`}
          </SvgText>
        </G>
      ))}
      <Line x1={X(r.mean)} y1={top} x2={X(r.mean)} y2={bottom} stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" />
      <Path d={path} stroke={c.accent} strokeWidth={3} fill="none" />
      <Circle cx={X(plan)} cy={Y(r.done[plan]!)} r={6} fill={c.secondary} />
      {[0, Math.round(end / 2), end].map((t, i) => (
        <SvgText key={t} x={X(t)} y={193} fontSize={12} textAnchor={i === 0 ? 'middle' : i === 1 ? 'middle' : 'end'} fill={c.text}>
          {String(t)}
        </SvgText>
      ))}
      <SvgText x={(x0 + x1) / 2} y={209} fontSize={12} textAnchor="middle" fill={c.text}>
        packets opened
      </SvgText>
    </Svg>
  );
}

/** Average wait for each new coupon: short at first, long at the end. */
function Waits({ r, width }: { r: CouponResult; width: number }) {
  const { c } = useTheme();
  const k = r.stages.length;
  const max = r.stages.at(-1)!.wait;
  const w = Math.min(44, (width - 8) / k);
  const x0 = (width - w * k) / 2;
  const [base, tall] = [134, 104];
  return (
    <Svg width={width} height={156}>
      {r.stages.map((s, i) => {
        const h = Math.max(2, (s.wait / max) * tall);
        const x = x0 + i * w;
        return (
          <G key={s.have}>
            <Rect x={x + (w > 8 ? 2 : 0.5)} y={base - h} width={w - (w > 8 ? 4 : 1)} height={h} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1} />
            {k <= 8 || i === k - 1 ? (
              <SvgText x={k <= 8 ? x + w / 2 : x + w} y={base - h - 6} fontSize={12} fontWeight="700" textAnchor={k <= 8 ? 'middle' : 'end'} fill={c.text}>
                {showPlate(Number(s.wait.toPrecision(3)))}
              </SvgText>
            ) : null}
            {k <= 8 || i === 0 || i === k - 1 ? (
              <SvgText x={k <= 8 ? x + w / 2 : i ? x + w : x} y={base + 16} fontSize={12} textAnchor={k <= 8 ? 'middle' : i ? 'end' : 'start'} fill={c.text}>
                {`#${s.have + 1}`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function CouponLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseCoupon(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CouponResult>(() => solveCoupon(parseCoupon(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCoupon(parsed.values));
  const r = last;
  const repeats = r.run.filter((x) => !x.fresh).length;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`cc-${key}`} />
    </View>
  );

  return (
    <Screen title="Coupon collector" subtitle="A random sticker in every packet: how many packets until you have the whole set?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`cc-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('n', 'Different n')}
              {field('have', 'In hand')}
              {field('goal', 'Goal')}
            </Row>
            <Row gap={space.sm}>
              {field('t', 'Packets planned')}
              {field('target', 'Wanted chance (%)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Chance of being finished rises from 0 to 100%. It is ${showPlate(r.chance * 100)}% after ${r.input.t} packets. The average is ${showPlate(r.mean)}.`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="∿" label="chance of being finished" />
              <LegendItem color={c.warning} mark="¦" label="average" />
              <LegendItem color={c.secondary} mark="●" label="your plan" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Average wait for each new one</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`The first wait is ${showPlate(r.stages[0]!.wait)} packets and the last is ${showPlate(r.stages.at(-1)!.wait)}.`}>
              <Waits r={r} width={width} />
            </View>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="cc-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One run</T>
            <T variant="small" testID="cc-run">
              {`Run ${r.input.seed} took ${r.run.length} ${r.run.length === 1 ? 'packet' : 'packets'}: ${r.run.length - repeats} new and ${repeats} ${repeats === 1 ? 'repeat' : 'repeats'}.`}
            </T>
            <T variant="mono" testID="cc-packets">
              {`${r.run.slice(0, 60).map((x) => (x.fresh ? `[${x.coupon}]` : String(x.coupon))).join(' ')}${r.run.length > 60 ? ' …' : ''}`}
            </T>
            <T variant="caption" tone="faint">
              Square brackets mark a coupon seen for the first time.
            </T>
            <Row wrap gap={space.xs}>
              <Chip label="Another run" onPress={() => setF({ ...f, seed: String((r.input.seed % 9999) + 1) })} testID="cc-again" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'E[T] = n(1 + 1/2 + … + 1/n)\n     ≈ n ln n + 0.577n + 0.5'}
            </T>
            <T variant="small">Most of the packets go on the last few coupons. With one missing, each packet helps only once in n times.</T>
            <T variant="small">The same sum tells how many random requests it takes to reach every server, or how many random tests to hit every branch of a program.</T>
            <T variant="caption" tone="faint">
              Every coupon is equally likely, each packet holds one, and packets do not depend on each other. Rare stickers make the wait longer, and swapping with friends makes it shorter. The run comes from a fixed list of random numbers, so the same settings repeat it.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="coupon" />
      </Stack>
    </Screen>
  );
}
