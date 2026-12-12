import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { parsePutnam, putnamStaff, sig4, solvePutnam, type PutnamResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  size: string;
  c: string;
  td: string;
  td2: string;
}

const EXAMPLES: Example[] = [
  { label: 'Systems software, 2 years', size: '100000', c: '10000', td: '2', td2: '1.8' },
  { label: 'Business app, a year longer', size: '200000', c: '28000', td: '1.5', td2: '2.5' },
  { label: 'Embedded, squeezed too hard', size: '40000', c: '2000', td: '3', td2: '2' },
];

/** Two Rayleigh staffing curves: the planned schedule (shaded up to delivery) and the one to compare. */
function Curves({ r, width }: { r: PutnamResult; width: number }) {
  const { c } = useTheme();
  const h = 220;
  const left = 40;
  const bottom = 30;
  const top = 14;
  const plotW = Math.max(80, width - left - 10);
  const plotH = h - top - bottom;
  const { td, td2 } = r.input;
  const tMax = 2.6 * Math.max(td, td2);
  const mMax = Math.max(r.plan.peak, r.other.peak) * 1.1;
  const x = (t: number) => left + (t / tMax) * plotW;
  const y = (m: number) => top + plotH - (m / mMax) * plotH;
  const curve = (k: number, d: number) =>
    Array.from({ length: 121 }, (_, i) => {
      const t = (i / 120) * tMax;
      return `${x(t).toFixed(1)},${y(putnamStaff(k, d, t)).toFixed(1)}`;
    }).join(' ');
  const shade = [
    `${x(0).toFixed(1)},${y(0).toFixed(1)}`,
    ...Array.from({ length: 61 }, (_, i) => {
      const t = (i / 60) * td;
      return `${x(t).toFixed(1)},${y(putnamStaff(r.plan.effort, td, t)).toFixed(1)}`;
    }),
    `${x(td).toFixed(1)},${y(0).toFixed(1)}`,
  ].join(' ');
  return (
    <Svg width={width} height={h}>
      <G>
        <Polygon points={shade} fill={c.accent} fillOpacity={0.18} />
        <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeOpacity={0.5} />
        <Line x1={left} y1={top + plotH} x2={left + plotW} y2={top + plotH} stroke={c.text} strokeOpacity={0.5} />
        <SvgText x={left - 4} y={top + 4} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(mMax)}
        </SvgText>
        <SvgText x={left - 4} y={top + plotH} fontSize={10} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={left + plotW} y={h - 14} fontSize={10} fill={c.text} textAnchor="end">
          {`${sig4(tMax)} years`}
        </SvgText>
        <SvgText x={left + 4} y={h - 4} fontSize={10} fill={c.text}>
          time t →   staff ↑
        </SvgText>
        <Polyline points={curve(r.other.effort, td2)} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
        <Polyline points={curve(r.plan.effort, td)} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
        <Line x1={x(td)} y1={y(r.plan.peak)} x2={x(td)} y2={top + plotH} stroke={c.accent} strokeDasharray="2 3" />
        <Circle cx={x(td2)} cy={y(r.other.peak)} r={5} fill={c.secondary} stroke={c.text} strokeWidth={1} />
        <Circle cx={x(td)} cy={y(r.plan.peak)} r={6} fill={c.accent} stroke={c.text} strokeWidth={1} />
      </G>
    </Svg>
  );
}

export default function PutnamLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [size, setSize] = useState(e0.size);
  const [prod, setProd] = useState(e0.c);
  const [td, setTd] = useState(e0.td);
  const [td2, setTd2] = useState(e0.td2);
  const [width, setWidth] = useState(320);
  const parsed = parsePutnam(size, prod, td, td2);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PutnamResult>(() => solvePutnam(parsePutnam(e0.size, e0.c, e0.td, e0.td2).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePutnam(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setSize(e.size);
    setProd(e.c);
    setTd(e.td);
    setTd2(e.td2);
  };

  return (
    <Screen title="Putnam resource allocation model" subtitle="The software equation and the Rayleigh staffing curve: total effort, peak team size, and what a shorter or longer schedule costs." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={size === e.size && prod === e.c && td === e.td && td2 === e.td2} onPress={() => apply(e)} testID={`pt-example-${i}`} />
              ))}
            </Row>
            <Input label="Size L (lines of code)" value={size} onChangeText={setSize} keyboardType="number-pad" testID="pt-size" />
            <Input label="Productivity parameter C (about 2,000 embedded, 10,000 systems, 28,000 business)" value={prod} onChangeText={setProd} keyboardType="number-pad" testID="pt-c" />
            <Input label="Planned delivery time td (years)" value={td} onChangeText={setTd} keyboardType="decimal-pad" testID="pt-td" />
            <Input label="Delivery time to compare (years)" value={td2} onChangeText={setTd2} keyboardType="decimal-pad" testID="pt-td2" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="pt-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Staff over time (Rayleigh curve)</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Staff rises to a peak of ${sig4(r.plan.peak)} people at ${sig4(r.input.td)} years, then tails off. The shaded area before delivery is ${sig4(r.plan.devEffort)} person-years. Delivering in ${sig4(r.input.td2)} years peaks at ${sig4(r.other.peak)} people.`}
            >
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label={`Plan: peak ${sig4(r.plan.peak)} people at ${sig4(r.input.td)} years`} />
              <LegendItem color={c.accent} mark="■" label={`Effort to delivery ${sig4(r.plan.devEffort)} person-years`} />
              <LegendItem color={c.secondary} mark="●" label={`In ${sig4(r.input.td2)} years: peak ${sig4(r.other.peak)} people`} />
            </Row>
            <T variant="small" testID="pt-compare">
              {r.impossible
                ? `${sig4(r.input.td2)} years is below 75% of the planned time: treated as impossible.`
                : `${sig4(r.input.td2)} years needs ${sig4(r.ratio)} times the planned effort.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Staff does not stay flat: it builds up, peaks near delivery time td and tails off into maintenance. Only about 39% of the life-cycle effort K is spent by delivery.'}</T>
            <T variant="small">{'Effort grows with the fourth power of schedule compression: K ∝ 1/td⁴, so finishing 10% sooner costs about 52% more effort, and adding people late makes a project later.'}</T>
            <T variant="small">{'A higher productivity parameter C (better tools, people and process) cuts effort with its cube.'}</T>
            <T variant="caption" tone="faint">
              {'C must be calibrated from an organisation’s own past projects; the typical values here are textbook figures. The model suits large projects; the 75% compression limit is a rule of thumb from Putnam’s data.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="putnam" />
      </Stack>
    </Screen>
  );
}
