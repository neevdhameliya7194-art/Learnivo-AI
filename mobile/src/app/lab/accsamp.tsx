import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseAccSamp, showAccSamp, solveAccSamp, type AccSampPoint, type AccSampResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'n = 89, c = 2', lot: '10000', n: '89', c: '2', aql: '1', ltpd: '6' },
  { label: 'Accept only on zero', lot: '500', n: '20', c: '0', aql: '1', ltpd: '10' },
  { label: 'Larger sample', lot: '5000', n: '200', c: '5', aql: '1', ltpd: '5' },
];

interface Mark {
  at: AccSampPoint;
  color: string;
  label: string;
}

/** A curve against the percentage of defectives in the incoming lots. */
function Curve({ r, width, value, top, unit, marks }: { r: AccSampResult; width: number; value: (p: AccSampPoint) => number; top: number; unit: (v: number) => string; marks: Mark[] }) {
  const { c } = useTheme();
  const left = 44;
  const right = width - 10;
  const y0 = 14;
  const h = 170;
  const end = r.curve[r.curve.length - 1]!.p;
  const X = (p: number) => left + (p / end) * (right - left);
  const Y = (v: number) => y0 + h - (v / top) * h;
  return (
    <Svg width={width} height={y0 + h + 34}>
      {[0, 0.25, 0.5, 0.75, 1].map((q) => (
        <G key={q}>
          <Line x1={left} y1={Y(q * top)} x2={right} y2={Y(q * top)} stroke={c.text} strokeOpacity={q ? 0.18 : 1} strokeWidth={1} />
          <SvgText x={left - 6} y={Y(q * top) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {unit(q * top)}
          </SvgText>
        </G>
      ))}
      <Polyline points={r.curve.map((p) => `${X(p.p).toFixed(1)},${Y(value(p)).toFixed(1)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.8} />
      {marks.map((m) => {
        const [x, y] = [X(m.at.p), Y(value(m.at))];
        return (
          <G key={m.label}>
            <Line x1={x} y1={y} x2={x} y2={Y(0)} stroke={m.color} strokeWidth={1.6} strokeDasharray="4 3" />
            <Circle cx={x} cy={y} r={5} fill={m.color} stroke={c.card} strokeWidth={1.5} />
            <SvgText x={x + 9} y={Math.max(y0 + 8, y - 6)} fontSize={11} fontWeight="700" fill={c.text}>
              {m.label}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={left} y={y0 + h + 16} fontSize={10} fill={c.text}>
        0%
      </SvgText>
      <SvgText x={right} y={y0 + h + 16} fontSize={10} textAnchor="end" fill={c.text}>
        {`${showAccSamp(Number((end * 100).toPrecision(2)))}%`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={y0 + h + 28} fontSize={10} textAnchor="middle" fill={c.text}>
        defectives in the incoming lots
      </SvgText>
    </Svg>
  );
}

export default function AccSampLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseAccSamp(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AccSampResult>(() => solveAccSamp(parseAccSamp(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAccSamp(parsed.values));
  const r = last;
  const peak: AccSampPoint = { p: r.aoql.p, pa: 0, aoq: r.aoql.value, ati: 0 };

  return (
    <Screen title="Acceptance sampling and the OC curve" subtitle="Test a sample, then accept or reject the whole lot. How often is that wrong?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={(['lot', 'n', 'c', 'aql', 'ltpd'] as const).every((k) => f[k] === x[k])} onPress={() => setF(x)} testID={`acs-example-${i}`} />
              ))}
            </Row>
            <Input label="Lot size N" value={f.lot} onChangeText={(lot) => setF({ ...f, lot })} keyboardType="number-pad" testID="acs-lot" />
            <Input label="Sample size n" value={f.n} onChangeText={(n) => setF({ ...f, n })} keyboardType="number-pad" testID="acs-n" />
            <Input label="Acceptance number c" value={f.c} onChangeText={(q) => setF({ ...f, c: q })} keyboardType="number-pad" testID="acs-c" />
            <Input label="AQL: defectives in a good lot (%)" value={f.aql} onChangeText={(aql) => setF({ ...f, aql })} keyboardType="decimal-pad" testID="acs-aql" />
            <Input label="LTPD: defectives in a bad lot (%)" value={f.ltpd} onChangeText={(ltpd) => setF({ ...f, ltpd })} keyboardType="decimal-pad" testID="acs-ltpd" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="acs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="acs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="acs-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Operating characteristic (OC) curve</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Chance of accepting a lot against its percentage of defectives. The curve falls from 1. It is ${showAccSamp(r.atAql.pa)} at the AQL and ${showAccSamp(r.beta)} at the LTPD.`}
            >
              <Curve r={r} width={width} value={(p) => p.pa} top={1} unit={(v) => String(v)} marks={[{ at: r.atAql, color: c.secondary, label: 'AQL' }, { at: r.atLtpd, color: c.warning, label: 'LTPD' }]} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Chance of accepting, Pa" />
              <LegendItem color={c.secondary} mark="●" label="Good lots" />
              <LegendItem color={c.warning} mark="●" label="Bad lots" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Average outgoing quality</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Average percentage of defectives after inspection. It rises, peaks at ${showAccSamp(r.aoql.value * 100)} percent when lots arrive ${showAccSamp(r.aoql.p * 100)} percent defective, then falls because most bad lots are rejected and corrected.`}
            >
              <Curve r={r} width={width} value={(p) => p.aoq} top={r.aoql.value * 1.15} unit={(v) => `${Number((v * 100).toPrecision(2))}%`} marks={[{ at: peak, color: c.danger, label: 'AOQL' }]} />
            </View>
            <T variant="small">Very good lots leave few defectives, and very bad lots are mostly rejected and corrected. The worst average lies in between.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Pa = Σ C(n, k) pᵏ (1 − p)ⁿ⁻ᵏ,  k = 0 … c\nα = 1 − Pa(AQL)    β = Pa(LTPD)\nAOQ = Pa·p·(N − n)/N\nATI = n + (1 − Pa)(N − n)'}
            </T>
            <T variant="small">A larger sample makes the curve steeper, so it separates good lots from bad ones better. Raising c alone moves the curve to the right and accepts more of everything.</T>
            <T variant="caption" tone="faint">
              Single sampling with the binomial model, which suits a lot much larger than the sample. For a small lot the exact model is hypergeometric. AOQ and ATI assume rejected lots are inspected completely and every defective found is replaced. Not a substitute for the published IS 2500 or ISO 2859 tables.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="accsamp" />
      </Stack>
    </Screen>
  );
}
