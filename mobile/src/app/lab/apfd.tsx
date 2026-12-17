import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { APFD_EXAMPLES, apfdOrderText, parseApfd, solveApfd, type ApfdOrder, type ApfdResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const pct = (v: number) => `${Number(v.toPrecision(4))}%`;

/** Faults found against the fraction of the suite run: the shaded area under your order's line is its APFD. */
function Curve({ r, width }: { r: ApfdResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const h = 230;
  const left = 40;
  const right = 12;
  const top = 12;
  const bottom = 36;
  const pw = w - left - right;
  const ph = h - top - bottom;
  const n = r.input.finds.length;
  const m = r.input.faults;
  const x = (i: number) => left + (pw * i) / n;
  const y = (f: number) => top + ph - (ph * f) / m;
  const pts = (o: ApfdOrder) => o.found.map((f, i) => `${x(i)},${y(f)}`).join(' ');
  const area = `${pts(r.chosen)} ${x(n)},${y(0)}`;
  return (
    <Svg width={w} height={h}>
      <Polygon points={area} fill={c.accent} fillOpacity={0.18} />
      {[0, 0.5, 1].map((t) => (
        <G key={t}>
          <Line x1={left} y1={y(t * m)} x2={left + pw} y2={y(t * m)} stroke={c.border} strokeWidth={1} />
          <SvgText x={left - 6} y={y(t * m) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {`${t * 100}%`}
          </SvgText>
        </G>
      ))}
      {r.chosen.order.map((t, i) => (
        <SvgText key={i} x={x(i + 1)} y={h - bottom + 14} fontSize={10} textAnchor="middle" fill={c.text}>
          {`T${t + 1}`}
        </SvgText>
      ))}
      <SvgText x={left + pw / 2} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
        tests run, in your order
      </SvgText>
      <Polyline points={pts(r.best)} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
      <Polyline points={pts(r.chosen)} fill="none" stroke={c.accent} strokeWidth={2.5} />
      {r.chosen.found.map((f, i) => (
        <Circle key={i} cx={x(i)} cy={y(f)} r={3.5} fill={c.accent} />
      ))}
    </Svg>
  );
}

type Form = { finds: string; order: string };
const first: Form = { finds: APFD_EXAMPLES[0].finds, order: APFD_EXAMPLES[0].order };
const solve = (f: Form) => {
  const p = parseApfd(f.finds, f.order);
  return p.values ? { r: solveApfd(p.values) } : { error: p.error };
};
const orderInput = (o: number[]) => o.map((i) => i + 1).join(' ');

export default function ApfdLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ApfdResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const others = [
    { key: 'total', o: r.total, use: 'Use total greedy' },
    { key: 'additional', o: r.additional, use: 'Use additional greedy' },
    { key: 'best', o: r.best, use: 'Use the best order' },
    { key: 'worst', o: r.worst, use: 'Use the worst order' },
  ];

  return (
    <Screen title="APFD: test case prioritisation" subtitle="Which regression tests should run first? Order them so faults are found early, and score the order by APFD, the Average Percentage of Faults Detected." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {APFD_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={form.finds === e.finds && form.order === e.order} onPress={() => setForm({ finds: e.finds, order: e.order })} testID={`ap-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Faults each test finds (T1; T2; …), such as 1 2; 3; - for none"
              value={form.finds}
              onChangeText={(v) => setForm((f) => ({ ...f, finds: v }))}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
              autoCorrect={false}
              testID="ap-finds"
            />
            <Input
              label="Order to run the tests (blank: T1, T2, …)"
              value={form.order}
              onChangeText={(v) => setForm((f) => ({ ...f, order: v }))}
              keyboardType="numbers-and-punctuation"
              autoCapitalize="none"
              autoCorrect={false}
              testID="ap-order"
            />
            {now.error ? (
              <T variant="small" tone="danger" testID="ap-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="ap-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ap-found">
              {`Faults found after each test: ${r.chosen.found.slice(1).join(', ')} of ${r.input.faults}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Faults found as the suite runs</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Line chart. Your order ${apfdOrderText(r.chosen.order)} finds ${r.chosen.found.slice(1).join(', ')} of ${r.input.faults} faults after each test, APFD ${pct(r.chosen.apfd)}. The best order finds ${r.best.found.slice(1).join(', ')}, APFD ${pct(r.best.apfd)}.`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="your order (shaded area = APFD)" />
              <LegendItem color={c.secondary} mark="┅" label="best order" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Other orders</T>
            {others.map(({ key, o, use }) => (
              <Stack key={key} gap={4}>
                <T variant="small" testID={`ap-${key}`}>
                  {`${o.name}: ${apfdOrderText(o.order)}, APFD ${pct(o.apfd)}`}
                </T>
                <Row>
                  <Chip label={use} onPress={() => setForm((f) => ({ ...f, order: orderInput(o.order) }))} testID={`ap-use-${key}`} />
                </Row>
              </Stack>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`ap-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'APFD = 1 − (TF1 + … + TFm) ÷ (n·m) + 1 ÷ (2n), where TFj is the position of the first test that finds fault j, n is the number of tests and m the number of faults. Higher is better; the most it can reach is 1 − 1 ÷ (2n), when the first test finds every fault.'}</T>
            <T variant="small">{'Total-coverage greedy sorts by how many faults (or statements) each test covers. Additional-coverage greedy picks next the test that adds the most not yet covered, and usually does better, but neither is guaranteed to find the best order.'}</T>
            <T variant="small">{'In real projects the faults are not known in advance, so prioritisation uses stand-ins such as code coverage, recent changes or past failures. APFD is then measured afterwards, on faults that were seeded or found.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 8 tests and 12 faults. Every fault must be found by at least one test, as APFD assumes. The best and worst orders are found by trying every order (8! = 40,320 at most); ties keep the first order in number order.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="apfd" />
      </Stack>
    </Screen>
  );
}
