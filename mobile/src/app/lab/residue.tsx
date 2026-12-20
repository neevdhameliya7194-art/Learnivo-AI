import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseResidue, residueMinusText, resZText, solveResidue, type ResidueResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; num: string; poles: string; centre: string; radius: string }[] = [
  { label: 'Simple poles', num: '1', poles: '1, 3', centre: '0', radius: '2' },
  { label: 'Double pole', num: '1 0', poles: '1^2, −2', centre: '1', radius: '1' },
  { label: '1/(z² + 1)', num: '1', poles: 'i, −i', centre: 'i', radius: '1' },
  { label: 'Triple pole', num: '3 0 1', poles: '0^3, 2', centre: '0', radius: '1' },
  { label: 'Four complex poles', num: '1 0 0', poles: '1 + i, 1 − i, −1 + i, −1 − i', centre: '0', radius: '2' },
];

/** The Argand plane: the circle with its anticlockwise arrow, and every pole marked inside or outside. */
function Plane({ r, width, at }: { r: ResidueResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 340);
  const { centre, radius } = r.input;
  const xs = [centre.re - radius, centre.re + radius, ...r.rows.map((p) => p.at.re), 0];
  const ys = [centre.im - radius, centre.im + radius, ...r.rows.map((p) => p.at.im), 0];
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const half = (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2) * 1.25 || 1;
  const pad = 14;
  const k = (w - 2 * pad) / (2 * half);
  const X = (v: number) => pad + (v - (cx - half)) * k;
  const Y = (v: number) => pad + (cy + half - v) * k;
  const R = radius * k;
  // Arrow head at the top of the circle, pointing left (anticlockwise).
  const ax = X(centre.re);
  const ay = Y(centre.im) - R;
  return (
    <Svg width={w} height={w}>
      <G>
        <Line x1={pad} y1={Y(0)} x2={w - pad} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={X(0)} y1={pad} x2={X(0)} y2={w - pad} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={w - pad} y={Y(0) - 4} fontSize={10} fill={c.text} textAnchor="end">
          Re
        </SvgText>
        <SvgText x={X(0) + 4} y={pad + 8} fontSize={10} fill={c.text}>
          Im
        </SvgText>
        <Circle cx={X(centre.re)} cy={Y(centre.im)} r={R} fill={c.accent} fillOpacity={0.12} stroke={c.accent} strokeWidth={2} />
        <Path d={`M ${ax + 7} ${ay - 5} L ${ax - 3} ${ay} L ${ax + 7} ${ay + 5}`} fill="none" stroke={c.accent} strokeWidth={2} />
        {r.rows.map((p, i) => {
          const px = X(p.at.re);
          const py = Y(p.at.im);
          const col = p.inside ? c.accent : c.danger;
          const s = i === at ? 7 : 5;
          return (
            <G key={i}>
              <Line x1={px - s} y1={py - s} x2={px + s} y2={py + s} stroke={col} strokeWidth={i === at ? 3 : 2} />
              <Line x1={px - s} y1={py + s} x2={px + s} y2={py - s} stroke={col} strokeWidth={i === at ? 3 : 2} />
              <SvgText x={px + 8} y={py - 6} fontSize={10} fill={c.text} fontWeight={i === at ? 'bold' : 'normal'}>
                {`${resZText(p.at)}${p.order > 1 ? ` (order ${p.order})` : ''}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function ResidueLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [num, setNum] = useState(e0.num);
  const [poles, setPoles] = useState(e0.poles);
  const [centre, setCentre] = useState(e0.centre);
  const [radius, setRadius] = useState(e0.radius);
  const [width, setWidth] = useState(320);
  const parsed = parseResidue(num, poles, centre, radius);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ResidueResult>(() => solveResidue(parseResidue(e0.num, e0.poles, e0.centre, e0.radius).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveResidue(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const circle = `|${residueMinusText('z', r.input.centre)}| = ${resZText({ re: r.input.radius, im: 0 })}`;

  return (
    <Screen title="Residue theorem" subtitle="Contour integrals of rational functions: find the residue at every pole, keep the poles inside the circle, and multiply their sum by 2πi." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={num === e.num && poles === e.poles && centre === e.centre && radius === e.radius}
                  onPress={() => {
                    setNum(e.num);
                    setPoles(e.poles);
                    setCentre(e.centre);
                    setRadius(e.radius);
                  }}
                  testID={`rs-example-${n}`}
                />
              ))}
            </Row>
            <Input label="Numerator coefficients, highest power first (1 0 1 is z² + 1)" value={num} onChangeText={setNum} autoCorrect={false} testID="rs-num" />
            <Input label="Poles, separated by commas; ^2 for a double pole (e.g. 1^2, −2, i)" value={poles} onChangeText={setPoles} autoCorrect={false} autoCapitalize="none" testID="rs-poles" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Circle centre c" value={centre} onChangeText={setCentre} autoCorrect={false} autoCapitalize="none" testID="rs-centre" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Radius R" value={radius} onChangeText={setRadius} keyboardType="decimal-pad" testID="rs-radius" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="small" testID="rs-function">{`f(z) = (${r.numText}) / ${r.denText}, round ${circle} anticlockwise.`}</T>
            <T variant="h3" testID="rs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Poles and the contour</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Argand plane with the circle ${circle}. ${r.rows.map((p) => `Pole ${resZText(p.at)}${p.order > 1 ? ` of order ${p.order}` : ''} is ${p.inside ? 'inside' : 'outside'}`).join('. ')}.`}
            >
              <Plane r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="×" label="Pole inside: counts" />
              <LegendItem color={c.danger} mark="×" label="Pole outside: ignored" />
            </Row>
            <StepControls s={s} note={`Pole ${s.index + 1} of ${r.rows.length}: ${row.note}`} />
            <MonoTable
              label="Residue at every pole"
              header={['Pole', 'Order', 'Distance', 'Inside?', 'Residue']}
              rows={r.rows.map((p) => [resZText(p.at), String(p.order), resZText({ re: p.distance, im: 0 }), p.inside ? 'yes' : 'no', resZText(p.residue)])}
              testID="rs-table"
            />
            <T variant="small" testID="rs-sums">
              {`Sum of residues inside: ${resZText(r.sumInside)}. Sum over all poles: ${resZText(r.sumAll)}${r.sumAllZero ? ', as it must be when the denominator’s degree is at least 2 more than the numerator’s' : ''}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'∮ f(z) dz = 2πi × (sum of the residues at the poles inside the contour), going round once anticlockwise. Clockwise flips the sign.'}</T>
            <T variant="small">{'Simple pole a: Res = lim (z − a) f(z). For f = p/q with q(a) = 0 and q′(a) ≠ 0 this is p(a)/q′(a).'}</T>
            <T variant="small">{'Pole of order m: Res = 1/(m − 1)! × the (m − 1)th derivative of (z − a)ᵐ f(z) at z = a.'}</T>
            <T variant="small">{'No pole inside means f is analytic on and inside the curve, so the integral is 0 (Cauchy’s theorem). Poles outside never matter.'}</T>
            <T variant="caption" tone="faint">
              {'Rational functions with a real numerator and the denominator given by its poles (leading coefficient 1), round a circle only. A pole on the circle makes the integral undefined. Essential singularities such as e^(1/z) need a Laurent series and are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="residue" />
      </Stack>
    </Screen>
  );
}
