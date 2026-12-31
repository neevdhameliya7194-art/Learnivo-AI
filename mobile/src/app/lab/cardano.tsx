import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { CARDANO_EXAMPLES, cardanoText, fmtCardano, parseCardano, solveCardano, type CardanoResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { a: string; b: string; c: string; d: string };

/** The cubic with its real roots. */
function Curve({ r, width }: { r: CardanoResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const { a, b, c: cc, d } = r.input;
  const y = (x: number) => ((a * x + b) * x + cc) * x + d;
  // Wide enough for every root and the middle of the curve.
  const xs = [...r.real, r.shift];
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
  const pad = Math.max(1, (hi - lo) * 0.35);
  const [x0, x1] = [lo - pad, hi + pad];
  const pts = Array.from({ length: 121 }, (_, i) => x0 + ((x1 - x0) * i) / 120);
  const inner = pts.filter((x) => x >= lo - pad * 0.4 && x <= hi + pad * 0.4).map((x) => Math.abs(y(x)));
  const top = Math.max(...inner) * 1.15 || 1;
  const X = (x: number) => 8 + ((x - x0) / (x1 - x0)) * (w - 16);
  const Y = (v: number) => 95 - (Math.max(-top, Math.min(top, v)) / top) * 85;
  const marks = [...new Set(r.real.map((x) => Number(x.toPrecision(8))))];
  return (
    <Svg width={w} height={196}>
      <G>
        <Line x1={8} x2={w - 8} y1={95} y2={95} stroke={c.textMuted} strokeWidth={1.4} />
        {x0 < 0 && x1 > 0 ? <Line x1={X(0)} x2={X(0)} y1={8} y2={182} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4 4" /> : null}
        <Polyline points={pts.filter((x) => Math.abs(y(x)) <= top).map((x) => `${X(x)},${Y(y(x))}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.6} />
        {marks.map((x) => (
          <G key={x}>
            <Circle cx={X(x)} cy={95} r={5.5} fill={c.secondary} />
            <SvgText x={X(x)} y={118} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {fmtCardano(x)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ a: e.a, b: e.b, c: e.c, d: e.d });
const START = pickFields(CARDANO_EXAMPLES[0]!);
const INPUTS: { key: keyof Fields; label: string; wide?: boolean }[] = [
  { key: 'a', label: 'a (x³)' },
  { key: 'b', label: 'b (x²)' },
  { key: 'c', label: 'c (x)' },
  { key: 'd', label: 'd' },
];

export default function CardanoLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseCardano(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CardanoResult>(() => solveCardano(parseCardano(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCardano(parsed.values));
  const r = last;
  const f = fmtCardano;

  return (
    <Screen title="Cardano’s formula" subtitle="Solve ax³ + bx² + cx + d = 0 exactly, as the quadratic formula does for x²." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CARDANO_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`cd-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: x.wide ? 280 : 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} autoCapitalize="none" autoCorrect={false} testID={`cd-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cd-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cd-equation">{`${cardanoText(r.input)} = 0`}</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The curve crosses or touches the x-axis at ${[...new Set(r.real.map(f))].join(', ')}.`} style={{ alignItems: 'center' }}>
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="~" label="the cubic" />
              <LegendItem color={c.secondary} mark="●" label="real root" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Step by step</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`cd-step-${i}`}>
                {`${i + 1}. ${x}`}
              </T>
            ))}
            {r.kind === 'three' ? <T variant="small">{'Here the cube roots would be of complex numbers although every root is real. The cosine form avoids them.'}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'t³ + pt + q = 0,  R = (q/2)² + (p/3)³\nt = ∛(−q/2 + √R) + ∛(−q/2 − √R)'}
            </T>
            <T variant="small">{'R > 0: one real root and two complex ones. R = 0: a root counts twice or three times. R < 0: three different real roots.'}</T>
            <T variant="small">{'A cubic with real numbers always has at least one real root, because one end of the curve goes up without limit and the other goes down.'}</T>
            <T variant="small">{'Check any answer with sums: the three roots add up to −b/a and multiply to −d/a.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: whole-number coefficients from −100 to 100. Roots are shown to 4 significant figures. For engineering work a numerical method such as Newton–Raphson is usually quicker.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cardano" />
      </Stack>
    </Screen>
  );
}
