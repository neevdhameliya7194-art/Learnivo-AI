import { useState } from "react";
import { View } from "react-native";
import Svg, { G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import {
  parseClt,
  solveClt,
  type CltResult,
  type CltStep,
} from "@learnivo/shared";
import {
  LegendItem,
  StepControls,
  useStepper,
} from "@/components/lab/StepPlayer";
import { PractiseLink } from "@/components/lab/PractiseLink";
import { Card, Chip, Input, Row, Screen, Stack, T } from "@/components/ui/core";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

const EXAMPLES: {
  label: string;
  values: string;
  weights: string;
  n: string;
  c: string;
}[] = [
  { label: "Fair die", values: "1 2 3 4 5 6", weights: "", n: "4", c: "3" },
  { label: "Coin tosses", values: "0 1", weights: "1 1", n: "20", c: "0.6" },
  {
    label: "Skewed (halving)",
    values: "0 1 2 3 4 5",
    weights: "32 16 8 4 2 1",
    n: "10",
    c: "1",
  },
  {
    label: "Rare big value",
    values: "0 10",
    weights: "9 1",
    n: "30",
    c: "1.5",
  },
];

const fmt = (x: number) => String(Number(x.toPrecision(4))).replace("-", "−");

/** Exact probabilities of X̄ as bars, the matching normal curve, and the threshold c. */
function Histogram({
  r,
  st,
  width,
}: {
  r: CltResult;
  st: CltStep;
  width: number;
}) {
  const { c } = useTheme();
  const w = Math.max(280, width);
  const h = 200;
  const padL = 12;
  const padR = 12;
  const top = 14;
  const base = h - 30;
  const lo = Math.min(
    ...r.input.values.filter((_, i) => r.input.weights[i]! > 0),
  );
  const hi = Math.max(
    ...r.input.values.filter((_, i) => r.input.weights[i]! > 0),
  );
  const gap = r.step / st.k; // spacing between possible values of X̄
  // Zoom to where the probability is: the bars above 10⁻⁵, μ ± 4 standard errors and c, within [lo, hi].
  const seen = st.xs.filter((_, i) => st.ps[i]! > 1e-5);
  const left = Math.max(lo, Math.min(seen[0]!, r.mu - 4 * st.se, r.input.c));
  const right = Math.min(
    hi,
    Math.max(seen[seen.length - 1]!, r.mu + 4 * st.se, r.input.c),
  );
  const x0 = left - gap / 2;
  const x1 = right + gap / 2;
  const X = (x: number) => padL + ((x - x0) / (x1 - x0)) * (w - padL - padR);
  const curve = (x: number) =>
    (Math.exp(-0.5 * ((x - r.mu) / st.se) ** 2) /
      (st.se * Math.sqrt(2 * Math.PI))) *
    gap;
  const peak = Math.max(...st.ps, curve(r.mu));
  const Y = (p: number) => base - (p / peak) * (base - top);
  const barW = Math.max(1, X(gap) - X(0) - (st.xs.length > 60 ? 0 : 1));
  let d = "";
  for (let i = 0; i <= 160; i++) {
    const x = x0 + ((x1 - x0) * i) / 160;
    d += `${i ? "L" : "M"} ${X(x).toFixed(1)} ${Y(curve(x)).toFixed(1)} `;
  }
  const cx = X(Math.min(Math.max(r.input.c, x0), x1));
  return (
    <Svg width={w} height={h}>
      <G>
        {st.xs.map((x, i) =>
          x < left - 1e-9 || x > right + 1e-9 ? null : (
            <Rect
              key={i}
              x={X(x) - barW / 2}
              y={Y(st.ps[i]!)}
              width={barW}
              height={base - Y(st.ps[i]!)}
              fill={c.accent}
              fillOpacity={x <= r.input.c + 1e-9 ? 0.75 : 0.25}
            />
          ),
        )}
        <Path d={d} stroke={c.secondary} strokeWidth={2} fill="none" />
        <Line
          x1={padL}
          y1={base}
          x2={w - padR}
          y2={base}
          stroke={c.text}
          strokeWidth={1}
        />
        <Line
          x1={cx}
          y1={top - 6}
          x2={cx}
          y2={base + 4}
          stroke={c.warning}
          strokeWidth={2}
          strokeDasharray="5 3"
        />
        <SvgText
          x={cx}
          y={base + 16}
          fontSize={11}
          fill={c.text}
          textAnchor="middle"
          fontWeight="bold"
        >
          {`c = ${fmt(r.input.c)}`}
        </SvgText>
        <SvgText x={padL} y={h - 2} fontSize={11} fill={c.text}>
          {fmt(left)}
        </SvgText>
        <SvgText
          x={w - padR}
          y={h - 2}
          fontSize={11}
          fill={c.text}
          textAnchor="end"
        >
          {fmt(right)}
        </SvgText>
        <SvgText
          x={w - padR}
          y={top}
          fontSize={11}
          fill={c.text}
          textAnchor="end"
        >
          {`n = ${st.k}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function CltLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [values, setValues] = useState(e0.values);
  const [weights, setWeights] = useState(e0.weights);
  const [n, setN] = useState(e0.n);
  const [cut, setCut] = useState(e0.c);
  const [width, setWidth] = useState(320);
  const parsed = parseClt(values, weights, n, cut);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CltResult>(() =>
    solveClt(parseClt(e0.values, e0.weights, e0.n, e0.c).values!),
  );
  if (
    parsed.values &&
    JSON.stringify(parsed.values) !== JSON.stringify(last.input)
  )
    setLast(solveClt(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const st = r.steps[s.index]!;

  return (
    <Screen
      title="Central limit theorem"
      subtitle="The exact distribution of a sample mean, step by step in n, against the normal curve it approaches."
      back
    >
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={
                    values === e.values &&
                    weights === e.weights &&
                    n === e.n &&
                    cut === e.c
                  }
                  onPress={() => {
                    setValues(e.values);
                    setWeights(e.weights);
                    setN(e.n);
                    setCut(e.c);
                  }}
                  testID={`clt-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="Population values (whole numbers)"
              value={values}
              onChangeText={setValues}
              autoCorrect={false}
              testID="clt-values"
            />
            <Input
              label="Weights (leave empty for equal chances)"
              value={weights}
              onChangeText={setWeights}
              autoCorrect={false}
              testID="clt-weights"
            />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input
                  label="Sample size n (1–30)"
                  value={n}
                  onChangeText={setN}
                  keyboardType="numeric"
                  testID="clt-n"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Input
                  label="Threshold c for P(X̄ ≤ c)"
                  value={cut}
                  onChangeText={setCut}
                  keyboardType="numeric"
                  testID="clt-c"
                />
              </View>
            </Row>
            {parsed.error ? (
              <T
                variant="small"
                tone="danger"
                testID="clt-error"
                accessibilityLiveRegion="polite"
              >
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T
              variant="h3"
              testID="clt-answer"
              accessibilityLiveRegion="polite"
            >
              {r.answer}
            </T>
            <T
              variant="small"
              testID="clt-summary"
            >{`Population: μ = ${fmt(r.mu)}, σ = ${fmt(r.sigma)}, skewness ${fmt(r.gamma)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The sample mean, one n at a time</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Exact distribution of the sample mean for n = ${st.k} with the normal curve. P(X̄ ≤ ${fmt(r.input.c)}) is ${fmt(st.exact)} exactly and ${fmt(st.normal)} by the normal curve.`}
            >
              <Histogram r={r} st={st} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem
                color={c.accent}
                mark="■"
                label="Exact P(X̄ = x); darker where X̄ ≤ c"
              />
              <LegendItem
                color={c.secondary}
                mark="—"
                label="Normal curve N(μ, σ²/n)"
              />
              <LegendItem color={c.warning} mark="┆" label="Threshold c" />
            </Row>
            <StepControls s={s} note={st.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`clt-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">
              {
                "The sample mean keeps the population mean μ, but its spread shrinks to σ/√n: four times the sample size halves the standard error."
              }
            </T>
            <T variant="small">
              {
                "Whatever the shape of the population (if its variance is finite), the distribution of X̄ approaches a normal curve as n grows. Skewed populations need a larger n: the skewness of X̄ falls only as γ/√n."
              }
            </T>
            <T variant="small">
              {
                "For whole-number data, adding half a step to the sum (a continuity correction) usually brings the normal answer closer to the exact one."
              }
            </T>
            <T variant="caption" tone="faint">
              {
                "Draws are independent and from a discrete population of up to 10 whole numbers between −50 and 50, with n up to 30. The exact distribution comes from repeated convolution, so it is exact up to rounding; the normal answers are approximations and are labelled as such."
              }
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="clt" />
      </Stack>
    </Screen>
  );
}
