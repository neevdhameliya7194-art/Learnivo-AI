import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { CHEB_DISTS, chebMax, chebPdf, chebPmf, parseCheb, showCheb, solveCheb, type ChebDist, type ChebResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Setup = { dist: ChebDist; p1: string; p2: string; k: string; a: string };

const DEFAULTS: Record<ChebDist, Setup> = {
  normal: { dist: 'normal', p1: '0', p2: '1', k: '2', a: '' },
  exponential: { dist: 'exponential', p1: '0.5', p2: '', k: '2', a: '5' },
  uniform: { dist: 'uniform', p1: '0', p2: '12', k: '1.5', a: '9' },
  binomial: { dist: 'binomial', p1: '100', p2: '0.5', k: '2', a: '55' },
  poisson: { dist: 'poisson', p1: '4', p2: '', k: '2', a: '10' },
};

const EXAMPLES: { label: string; s: Setup }[] = [
  { label: 'Normal, k = 2', s: DEFAULTS.normal },
  { label: 'Exponential waiting time', s: DEFAULTS.exponential },
  { label: '100 fair coin tosses', s: DEFAULTS.binomial },
  { label: 'Poisson arrivals, k = 3', s: { ...DEFAULTS.poisson, k: '3' } },
];

/** The density or mass function with both Chebyshev tails shaded, μ ± kσ and the Markov threshold. */
function Plot({ r, width }: { r: ChebResult; width: number }) {
  const { c } = useTheme();
  const { dist, p1, p2, a } = r.input;
  const left = 12;
  const right = 12;
  const top = 18;
  const plotH = 140;
  const height = top + plotH + 36;
  const w = Math.max(60, width - left - right);
  let lo = Math.min(r.low, r.mean - 4 * r.sd);
  let hi = Math.max(r.high, r.mean + 4 * r.sd);
  if (dist === 'exponential' || r.discrete) lo = Math.max(lo, r.discrete ? -0.5 : 0);
  if (dist === 'uniform') {
    lo = Math.min(r.low, p1 - 0.15 * (p2 - p1));
    hi = Math.max(r.high, p2 + 0.15 * (p2 - p1));
  }
  if (r.markov) hi = Math.max(hi, a * 1.05);
  if (r.discrete) hi = Math.min(hi, chebMax(dist, p1) + 0.5);
  const X = (x: number) => left + ((x - lo) / (hi - lo)) * w;
  const base = top + plotH;
  const marks: { x: number; label: string; color: string }[] = [
    { x: r.mean, label: 'μ', color: c.text },
    { x: r.low, label: 'μ − kσ', color: c.danger },
    { x: r.high, label: 'μ + kσ', color: c.danger },
  ];
  if (r.markov) marks.push({ x: a, label: 'a', color: c.secondary });
  const shown = marks.filter((m) => m.x >= lo && m.x <= hi);
  let body: ReactNode;
  if (r.discrete) {
    const xs: number[] = [];
    for (let x = Math.ceil(lo); x <= Math.floor(hi); x++) xs.push(x);
    const ps = xs.map((x) => chebPmf(dist, p1, p2, x));
    const top1 = Math.max(...ps, 1e-12);
    const u = w / (hi - lo);
    body = xs.map((x, i) => {
      const h = (ps[i]! / top1) * plotH;
      const tail = x <= r.low + 1e-9 || x >= r.high - 1e-9;
      return <Rect key={x} x={X(x) - u * 0.35} y={base - h} width={Math.max(1, u * 0.7)} height={h} fill={tail ? c.danger : c.accent} fillOpacity={tail ? 0.6 : 0.45} />;
    });
  } else {
    const n = 240;
    const pts = Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
    const ys = pts.map((x) => chebPdf(dist, p1, p2, x));
    const top1 = Math.max(...ys, 1e-12);
    const Y = (y: number) => base - (y / top1) * plotH;
    const curve = pts.map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(ys[i]!).toFixed(1)}`).join(' ');
    const area = (from: number, to: number) => {
      const seg = pts.filter((x) => x >= from && x <= to);
      if (seg.length < 2) return '';
      return `M${X(seg[0]!).toFixed(1)} ${base} ${seg.map((x) => `L${X(x).toFixed(1)} ${Y(chebPdf(dist, p1, p2, x)).toFixed(1)}`).join(' ')} L${X(seg.at(-1)!).toFixed(1)} ${base} Z`;
    };
    body = (
      <G>
        <Path d={area(lo, r.low)} fill={c.danger} fillOpacity={0.35} />
        <Path d={area(r.high, hi)} fill={c.danger} fillOpacity={0.35} />
        <Path d={curve} stroke={c.accent} strokeWidth={2.5} fill="none" />
      </G>
    );
  }
  return (
    <Svg width={width} height={height}>
      <G>
        {body}
        <Line x1={left} y1={base} x2={left + w} y2={base} stroke={c.text} strokeWidth={1} />
        {shown.map((m, i) => (
          <G key={m.label}>
            <Line x1={X(m.x)} y1={top - 4} x2={X(m.x)} y2={base} stroke={m.color} strokeWidth={1.5} strokeDasharray="4 3" />
            <SvgText x={X(m.x)} y={i % 2 ? top - 6 : base + 14} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
              {m.label}
            </SvgText>
          </G>
        ))}
        <SvgText x={left} y={height - 6} fontSize={10} fill={c.text}>
          {showCheb(lo < 0 && r.discrete ? 0 : lo)}
        </SvgText>
        <SvgText x={left + w} y={height - 6} fontSize={10} fill={c.text} textAnchor="end">
          {showCheb(r.discrete ? Math.floor(hi) : hi)}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function ChebyshevLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!.s;
  const [dist, setDist] = useState<ChebDist>(e0.dist);
  const [p1, setP1] = useState(e0.p1);
  const [p2, setP2] = useState(e0.p2);
  const [k, setK] = useState(e0.k);
  const [a, setA] = useState(e0.a);
  const [width, setWidth] = useState(320);
  const info = CHEB_DISTS.find((d) => d.id === dist)!;
  const parsed = parseCheb(dist, p1, p2, k, a);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ChebResult>(() => solveCheb(parseCheb(e0.dist, e0.p1, e0.p2, e0.k, e0.a).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCheb(parsed.values));
  const r = last;
  const load = (s: Setup) => {
    setDist(s.dist);
    setP1(s.p1);
    setP2(s.p2);
    setK(s.k);
    setA(s.a);
  };

  return (
    <Screen title="Chebyshev and Markov inequalities" subtitle="Bounds that hold for every distribution, set against the exact probabilities of a normal, exponential, uniform, binomial or Poisson variable." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={dist === e.s.dist && p1 === e.s.p1 && p2 === e.s.p2 && k === e.s.k && a === e.s.a} onPress={() => load(e.s)} testID={`cb-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {CHEB_DISTS.map((d) => (
                <Chip key={d.id} label={d.name} selected={dist === d.id} onPress={() => load(DEFAULTS[d.id])} testID={`cb-dist-${d.id}`} />
              ))}
            </Row>
            <Input label={info.p1} value={p1} onChangeText={setP1} keyboardType="decimal-pad" testID="cb-p1" />
            {info.p2 ? <Input label={info.p2} value={p2} onChangeText={setP2} keyboardType="decimal-pad" testID="cb-p2" /> : null}
            <Input label="k, the number of standard deviations" value={k} onChangeText={setK} keyboardType="decimal-pad" testID="cb-k" />
            {dist !== 'normal' ? <Input label="Markov threshold a, for P(X ≥ a)" value={a} onChangeText={setA} keyboardType="decimal-pad" testID="cb-a" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="cb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="body" testID="cb-markov">
              {r.markovAnswer}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.discrete ? 'Probability mass' : 'Density'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${info.name} distribution with mean ${showCheb(r.mean)} and standard deviation ${showCheb(r.sd)}. The shaded tails below ${showCheb(r.low)} and above ${showCheb(r.high)} hold probability ${showCheb(r.exact)}.`}
            >
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="■" label="Tails: |X − μ| ≥ kσ" />
              <LegendItem color={c.accent} mark="■" label="Within kσ of the mean" />
              {r.markov ? <LegendItem color={c.secondary} mark="┆" label="Markov threshold a" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`cb-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Markov: if X ≥ 0 and a > 0, then P(X ≥ a) ≤ E[X]/a. It needs only the mean.'}</T>
            <T variant="small">{'Chebyshev: P(|X − μ| ≥ kσ) ≤ 1/k², or P(|X − μ| ≥ c) ≤ σ²/c². So at least 75% of any distribution lies within 2σ of the mean and at least 88.9% within 3σ. It follows from Markov applied to (X − μ)².'}</T>
            <T variant="small">{'Both bounds hold for every distribution, so they are usually loose: a normal variable has only 4.55% outside 2σ, against Chebyshev’s 25%. For k ≤ 1 Chebyshev says nothing.'}</T>
            <T variant="caption" tone="faint">
              {'Discrete tails include the cut points (≤ and ≥). Exact values are computed to about 4 significant figures; Poisson sums stop where the remaining mass is negligible.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="chebyshev" />
      </Stack>
    </Screen>
  );
}
