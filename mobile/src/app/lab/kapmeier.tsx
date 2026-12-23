import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseKapmeier, showKap, solveKapmeier, type KapCurve, type KapResult, type KapTime } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Eight pumps', a: '5, 8, 12+, 15, 20+, 23, 30+, 30+', b: '' },
  { label: 'Two makes of fan', a: '12, 19, 24, 30+, 30+, 30+', b: '6, 14, 17, 21, 28, 30+' },
  { label: 'Medical trial, 1963', a: '6, 6, 6, 7, 10, 13, 16, 22, 23, 6+, 9+, 10+, 11+, 17+, 19+, 20+, 25+, 32+, 32+, 34+, 35+', b: '1, 1, 2, 2, 3, 4, 4, 5, 5, 8, 8, 8, 8, 11, 11, 12, 12, 15, 17, 22, 23' },
];

/** The falling stairs, with a small upright mark for every part that was still working. */
function Stairs({ r, width }: { r: KapResult; width: number }) {
  const { c } = useTheme();
  const [x0, x1, y0, y1] = [42, width - 14, 16, 196];
  const end = Math.max(r.a.last.t, r.b?.last.t ?? 0);
  const X = (t: number) => x0 + ((x1 - x0) * t) / end;
  const Y = (s: number) => y1 - (y1 - y0) * s;
  const level = (k: KapCurve, t: number) => k.rows.filter((q) => q.t <= t).at(-1)?.s ?? 1;
  const path = (k: KapCurve) => `M${x0},${Y(1)}${k.rows.map((q) => `H${X(q.t).toFixed(1)}V${Y(q.s).toFixed(1)}`).join('')}H${X(k.last.t).toFixed(1)}`;
  const groups: { k: KapCurve; xs: KapTime[]; color: string; dash?: string }[] = [{ k: r.a, xs: r.input.a, color: c.accent }];
  if (r.b) groups.push({ k: r.b, xs: r.input.b, color: c.secondary, dash: '7 4' });
  return (
    <Svg width={width} height={y1 + 28}>
      {[0, 0.25, 0.5, 0.75, 1].map((v) => (
        <G key={v}>
          <Line x1={x0} y1={Y(v)} x2={x1} y2={Y(v)} stroke={v === 0.5 ? c.warning : c.border} strokeWidth={v === 0.5 ? 2 : 1} strokeDasharray={v === 0.5 ? '3 4' : undefined} />
          <SvgText x={x0 - 6} y={Y(v) + 4} fontSize={12} textAnchor="end" fill={c.text}>
            {String(v)}
          </SvgText>
        </G>
      ))}
      {groups.map((g, i) => (
        <G key={i}>
          <Path d={path(g.k)} stroke={g.color} strokeWidth={3.5} strokeDasharray={g.dash} fill="none" />
          {g.xs.filter((x) => x.open).map((x, j) => (
            <Line key={j} x1={X(x.t)} y1={Y(level(g.k, x.t)) - 8} x2={X(x.t)} y2={Y(level(g.k, x.t)) + 8} stroke={g.color} strokeWidth={2.5} />
          ))}
        </G>
      ))}
      {[0, 0.5, 1].map((v) => (
        <SvgText key={v} x={X(v * end)} y={y1 + 18} fontSize={12} textAnchor={v === 1 ? 'end' : 'middle'} fill={c.text}>
          {showKap(v * end)}
        </SvgText>
      ))}
    </Svg>
  );
}

function CurveTable({ k, name, testID }: { k: KapCurve; name: string; testID: string }) {
  return (
    <MonoTable
      label={`${name}: every failure time`}
      header={['Time', 'At risk', 'Failed', 'S', 'Std error']}
      rows={k.rows.map((q) => [showKap(q.t), String(q.risk), String(q.failed), showKap(q.s), q.se === null ? '—' : showKap(q.se)])}
      testID={testID}
    />
  );
}

export default function KapmeierLab() {
  const { c } = useTheme();
  const [a, setA] = useState(EXAMPLES[0]!.a);
  const [b, setB] = useState(EXAMPLES[0]!.b);
  const [width, setWidth] = useState(320);
  const parsed = parseKapmeier(a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<KapResult>(() => solveKapmeier(parseKapmeier(EXAMPLES[0]!.a, '').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveKapmeier(parsed.values));
  const r = last;
  const t = r.test;

  return (
    <Screen title="Kaplan–Meier curve" subtitle="How long do parts last, when some were still working at the end of the test?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`km-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Group A: times" value={a} onChangeText={setA} autoCorrect={false} testID="km-a" />
            <Input label="Group B: times (may stay empty)" value={b} onChangeText={setB} autoCorrect={false} testID="km-b" />
            <T variant="caption" tone="faint">
              12 means that it failed at time 12. 12+ means that it was still working at time 12, when it was last seen.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="km-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="km-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Survival curve${r.b ? 's' : ''}. Group A: ${r.a.rows.map((q) => `${showKap(q.s)} from time ${showKap(q.t)}`).join(', ')}.${r.b ? ` Group B: ${r.b.rows.map((q) => `${showKap(q.s)} from time ${showKap(q.t)}`).join(', ')}.` : ''}`}
            >
              <Stairs r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="share still working, A" />
              {r.b ? <LegendItem color={c.secondary} mark="- -" label="share still working, B" /> : null}
              <LegendItem color={c.accent} mark="|" label="last seen working" />
              <LegendItem color={c.warning} mark="···" label="one half" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.b ? 'Group A, failure by failure' : 'Failure by failure'}</T>
            {r.a.lines.map((line, i) => (
              <T key={i} variant="small" testID="km-line">
                {line}
              </T>
            ))}
            <CurveTable k={r.a} name="Group A" testID="km-table-a" />
          </Stack>
        </Card>

        {r.b && t ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Group B</T>
              <CurveTable k={r.b} name="Group B" testID="km-table-b" />
              <T variant="h3">Are A and B different? The log-rank test</T>
              <T variant="small">If both groups were alike, each failure would hit A with the chance (A at risk) ÷ (all at risk).</T>
              <MonoTable label="Log-rank test: every failure time" header={['Time', 'A', 'B', 'Failed', 'in A', 'expected']} rows={t.rows.map((q) => [showKap(q.t), String(q.na), String(q.nb), String(q.d), String(q.da), showKap(q.e)])} testID="km-test" />
              <T variant="small" testID="km-chi">
                {`Failures in A: ${t.observed}, expected ${showKap(t.expected)}, variance ${showKap(t.variance)}. χ² = (${t.observed} − ${showKap(t.expected)})² ÷ ${showKap(t.variance)} = ${showKap(t.chi)}. The 5% limit is 3.841.`}
              </T>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'S(t) = (1 − d₁/n₁)(1 − d₂/n₂)…\nd = failures at that time,  n = still watched just before'}
            </T>
            <T variant="small">A part that was still working is not a failure, but it is not useless either: it counts as at risk until it was last seen.</T>
            <T variant="small">Leaving such parts out makes the life look too short. Counting them as failures does the same.</T>
            <T variant="small">The curve falls only at failures. Each later step rests on fewer parts, so the right end is the least certain.</T>
            <T variant="caption" tone="faint">
              A part last seen at the moment of a failure still counts as at risk then. The method needs parts that were taken out for reasons that have nothing to do with their condition. The log-rank test is an approximation and is rough for very small groups. It can miss a difference when the curves cross. No difference shown does not prove that the groups are equal.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="kapmeier" />
      </Stack>
    </Screen>
  );
}
