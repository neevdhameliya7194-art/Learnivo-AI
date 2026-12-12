import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseRlocus, rlocusCx, solveRlocus, type RlocusResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; poles: string; zeros: string; k: string }[] = [
  { label: 'K/(s(s+2)(s+4))', poles: '0, -2, -4', zeros: '', k: '10' },
  { label: 'Circle: K(s+2)/(s(s+1))', poles: '0, -1', zeros: '-2', k: '1' },
  { label: 'Complex poles', poles: '0, -1±1j', zeros: '', k: '2' },
  { label: 'Unstable open loop', poles: '1, -3', zeros: '-1', k: '5' },
  { label: 'Four poles', poles: '0, -1, -3, -5', zeros: '', k: '20' },
];

const fmt = (x: number) => String(Number(x.toPrecision(4))).replace('-', '−');

/** The s-plane: branches, asymptotes, open-loop poles (×) and zeros (○), closed-loop poles at K. */
function Plane({ r, width, step }: { r: RlocusResult; width: number; step: number }) {
  const { c } = useTheme();
  const w = Math.max(280, width);
  const h = 260;
  const pts = [...r.input.poles, ...r.input.zeros];
  const res = [...pts.map((p) => p.re), ...r.breakaway.map((b) => b.s), ...(r.centroid === null ? [] : [r.centroid]), 0];
  const ims = [...pts.map((p) => Math.abs(p.im)), ...r.crossings.map((x) => x.w), ...r.closed.map((p) => Math.abs(p.im))];
  const reMin = Math.min(...res) - 2;
  const reMax = Math.max(...res) + 1.5;
  const imMax = Math.max(...ims, (reMax - reMin) * 0.35, 1) * 1.25;
  const k = Math.min(w / (reMax - reMin), h / (2 * imMax));
  const ox = (w - (reMax - reMin) * k) / 2 - reMin * k;
  const oy = h / 2;
  const X = (x: number) => ox + x * k;
  const Y = (y: number) => oy - y * k;
  const inside = (p: { re: number; im: number }) => X(p.re) >= -20 && X(p.re) <= w + 20 && Y(p.im) >= -20 && Y(p.im) <= h + 20;
  const paths = r.branches.map((b) => {
    let d = '';
    let pen = false;
    for (const p of b) {
      if (!inside(p)) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'} ${X(p.re).toFixed(1)} ${Y(p.im).toFixed(1)} `;
      pen = true;
    }
    return d;
  });
  const reach = Math.max(w, h) * 2;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={0} y1={oy} x2={w} y2={oy} stroke={c.text} strokeOpacity={0.5} strokeWidth={1} />
        <Line x1={X(0)} y1={0} x2={X(0)} y2={h} stroke={c.text} strokeOpacity={0.5} strokeWidth={1} />
        <SvgText x={w - 4} y={oy - 4} fontSize={10} fill={c.text} textAnchor="end">
          σ
        </SvgText>
        <SvgText x={X(0) + 4} y={12} fontSize={10} fill={c.text}>
          jω
        </SvgText>
        {r.centroid !== null
          ? r.angles.map((a) => (
              <Line
                key={a}
                x1={X(r.centroid!)}
                y1={oy}
                x2={X(r.centroid!) + reach * Math.cos((a * Math.PI) / 180)}
                y2={oy - reach * Math.sin((a * Math.PI) / 180)}
                stroke={c.secondary}
                strokeWidth={step === 2 ? 2.5 : 1.2}
                strokeDasharray="6 4"
              />
            ))
          : null}
        {paths.map((d, i) => (
          <Path key={i} d={d} stroke={c.accent} strokeWidth={2.5} fill="none" />
        ))}
        {r.breakaway.map((b) => (
          <Circle key={b.s} cx={X(b.s)} cy={oy} r={step === 3 ? 6 : 4} fill={c.danger} />
        ))}
        {r.crossings.map((x) => (
          <G key={x.w}>
            <Circle cx={X(0)} cy={Y(x.w)} r={step === 4 ? 6 : 4} fill={c.danger} />
            {x.w > 0 ? <Circle cx={X(0)} cy={Y(-x.w)} r={step === 4 ? 6 : 4} fill={c.danger} /> : null}
          </G>
        ))}
        {r.input.poles.map((p, i) => (
          <G key={`p${i}`}>
            <Line x1={X(p.re) - 6} y1={Y(p.im) - 6} x2={X(p.re) + 6} y2={Y(p.im) + 6} stroke={c.text} strokeWidth={2.5} />
            <Line x1={X(p.re) - 6} y1={Y(p.im) + 6} x2={X(p.re) + 6} y2={Y(p.im) - 6} stroke={c.text} strokeWidth={2.5} />
          </G>
        ))}
        {r.input.zeros.map((z, i) => (
          <Circle key={`z${i}`} cx={X(z.re)} cy={Y(z.im)} r={6} stroke={c.text} strokeWidth={2.5} fill="none" />
        ))}
        {r.closed.map((p, i) => (inside(p) ? <Circle key={`c${i}`} cx={X(p.re)} cy={Y(p.im)} r={step === 6 ? 7 : 5} fill={c.warning} stroke={c.text} strokeWidth={1} /> : null))}
      </G>
    </Svg>
  );
}

export default function RlocusLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [poles, setPoles] = useState(e0.poles);
  const [zeros, setZeros] = useState(e0.zeros);
  const [k, setK] = useState(e0.k);
  const [width, setWidth] = useState(320);
  const parsed = parseRlocus(poles, zeros, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RlocusResult>(() => solveRlocus(parseRlocus(e0.poles, e0.zeros, e0.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRlocus(parsed.values));
  const r = last;
  const s = useStepper(r.rules.length, JSON.stringify(r.input));

  return (
    <Screen title="Root locus" subtitle="Where the closed-loop poles of 1 + K·G(s)H(s) = 0 travel as K grows: the construction rules and the traced locus." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={poles === e.poles && zeros === e.zeros && k === e.k}
                  onPress={() => {
                    setPoles(e.poles);
                    setZeros(e.zeros);
                    setK(e.k);
                  }}
                  testID={`rl-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Open-loop poles (complex pairs as −1±2j)" value={poles} onChangeText={setPoles} autoCorrect={false} autoCapitalize="none" testID="rl-poles" />
            <Input label="Open-loop zeros (may be empty)" value={zeros} onChangeText={setZeros} autoCorrect={false} autoCapitalize="none" testID="rl-zeros" />
            <Input label="Gain K for the closed-loop poles" value={k} onChangeText={setK} keyboardType="numeric" testID="rl-k" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rl-summary">{`At K = ${fmt(r.input.k)}: closed-loop poles ${r.closed.map(rlocusCx).join(', ')}; ${r.stable ? 'stable' : 'not stable'}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The s-plane</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Root locus. ${r.answer}`}>
              <Plane r={r} width={width} step={s.index} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="×" label="Open-loop pole" />
              <LegendItem color={c.text} mark="○" label="Open-loop zero" />
              <LegendItem color={c.accent} mark="—" label="Locus for K ≥ 0" />
              <LegendItem color={c.secondary} mark="┄" label="Asymptotes" />
              <LegendItem color={c.danger} mark="●" label="Breakaway and jω crossings" />
              <LegendItem color={c.warning} mark="●" label="Closed-loop poles at K" />
            </Row>
            <StepControls s={s} note={r.rules[s.index]!} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The rules, one by one</T>
            {r.rules.map((l, i) => (
              <T key={i} variant="small" testID={`rl-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Branches start at the open-loop poles (K = 0) and end at the zeros or go to infinity along the asymptotes. The locus is symmetric about the real axis.'}</T>
            <T variant="small">{'A point s is on the locus when ∠G(s)H(s) = 180° (an odd multiple); the gain there is K = 1 / |G(s)H(s)|.'}</T>
            <T variant="small">{'Where a branch crosses the imaginary axis the system is on the edge of stability; Routh–Hurwitz gives the same gain and frequency.'}</T>
            <T variant="caption" tone="faint">
              {'K ≥ 0 only (negative-gain loci are not drawn), at most 6 poles, poles and zeros within 50 of the origin. The locus is traced numerically from a few hundred gains (more near breakaway points), so very sharp turns may look slightly rounded; the rule values are computed exactly from the polynomials.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rlocus" />
      </Stack>
    </Screen>
  );
}
