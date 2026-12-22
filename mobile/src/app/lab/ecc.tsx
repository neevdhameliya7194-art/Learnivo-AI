import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseEcc, showEccPoint, solveEcc, type EccPoint, type EccResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Small curve, p = 17', p: '17', a: '2', b: '2', g: '5, 1', ka: '3', kb: '10' },
  { label: 'E23(1, 1)', p: '23', a: '1', b: '1', g: '3, 10', ka: '6', kb: '5' },
  { label: 'Bigger keys, p = 211', p: '211', a: '0', b: '-4', g: '2, 2', ka: '121', kb: '203' },
  { label: 'A key that fails', p: '17', a: '2', b: '2', g: '5, 1', ka: '19', kb: '4' },
];

/** Every point of the curve on the p × p grid, with G, the current multiple and the shared secret marked. */
function CurvePicture({ r, now, width }: { r: EccResult; now: EccPoint; width: number }) {
  const { c } = useTheme();
  const { p } = r.input;
  const size = Math.min(width, 380);
  const left = 30;
  const plot = size - left - 10;
  const X = (x: number) => left + ((x + 0.5) / p) * plot;
  const Y = (y: number) => 10 + plot - ((y + 0.5) / p) * plot;
  const dot = Math.max(1.8, Math.min(4.5, plot / p / 3.2));
  const ring = (pt: EccPoint, radius: number, color: string, dash?: string) => (pt ? <Circle cx={X(pt.x)} cy={Y(pt.y)} r={radius} fill="none" stroke={color} strokeWidth={2.2} strokeDasharray={dash} /> : null);
  return (
    <Svg width={size} height={size + 14}>
      <G>
        <Line x1={left} y1={10} x2={left} y2={10 + plot} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={10 + plot} x2={left + plot} y2={10 + plot} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={Y(p / 2 - 0.5 + 0.5)} x2={left + plot} y2={Y(p / 2 - 0.5 + 0.5)} stroke={c.textFaint} strokeWidth={1} strokeDasharray="4 3" />
        {r.points.map((q) => (
          <Circle key={`${q.x}-${q.y}`} cx={X(q.x)} cy={Y(q.y)} r={dot} fill={c.textMuted} />
        ))}
        {ring({ x: r.input.gx, y: r.input.gy }, dot + 3, c.secondary)}
        {ring(r.shared, dot + 6, c.warning, '4 3')}
        {now ? <Circle cx={X(now.x)} cy={Y(now.y)} r={dot + 2} fill={c.accent} stroke={c.card} strokeWidth={1} /> : null}
        {[0, p - 1].map((v) => (
          <G key={v}>
            <SvgText x={X(v)} y={plot + 24} fontSize={10} textAnchor="middle" fill={c.text}>
              {String(v)}
            </SvgText>
            <SvgText x={left - 5} y={Y(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
              {String(v)}
            </SvgText>
          </G>
        ))}
        <SvgText x={left + plot / 2} y={plot + 24} fontSize={10} textAnchor="middle" fill={c.text}>
          x
        </SvgText>
        <SvgText x={left - 12} y={10 + plot / 2} fontSize={10} textAnchor="middle" fill={c.text}>
          y
        </SvgText>
      </G>
    </Svg>
  );
}

export default function EccLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [p, setP] = useState(e0.p);
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [g, setG] = useState(e0.g);
  const [ka, setKa] = useState(e0.ka);
  const [kb, setKb] = useState(e0.kb);
  const [width, setWidth] = useState(320);
  const parsed = parseEcc(p, a, b, g, ka, kb);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EccResult>(() => solveEcc(parseEcc(e0.p, e0.a, e0.b, e0.g, e0.ka, e0.kb).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveEcc(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const field = (label: string, value: string, set: (x: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Elliptic curves and ECDH" subtitle="Add points on a curve over a prime field, multiply by a private key bit by bit, and share a secret." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={p === x.p && a === x.a && b === x.b && g === x.g && ka === x.ka && kb === x.kb}
                  onPress={() => {
                    setP(x.p);
                    setA(x.a);
                    setB(x.b);
                    setG(x.g);
                    setKa(x.ka);
                    setKb(x.kb);
                  }}
                  testID={`ecc-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Prime p', p, setP, 'ecc-p')}
              {field('a', a, setA, 'ecc-a')}
              {field('b', b, setB, 'ecc-b')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Base point G (x, y)', g, setG, 'ecc-g')}
              {field('Alice’s private key', ka, setKa, 'ecc-ka')}
              {field('Bob’s private key', kb, setKb, 'ecc-kb')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ecc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ecc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ecc-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Alice’s key: ${r.input.ka} in binary is ${r.input.ka.toString(2)}`}</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A grid from 0 to ${r.input.p - 1} each way with the ${r.points.length} points of the curve. Now at ${step.multiple}G = ${showEccPoint(step.point)}. The shared secret is ${showEccPoint(r.shared)}.`}
              style={{ alignItems: 'center' }}
            >
              <CurvePicture r={r} now={step.point} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.textMuted} mark="●" label="Points on the curve" />
              <LegendItem color={c.secondary} mark="○" label="Base point G" />
              <LegendItem color={c.accent} mark="●" label={`Now: ${step.multiple}G`} />
              <LegendItem color={c.warning} mark="◌" label="Shared secret" />
            </Row>
            <StepControls s={s} note={`Bit ${s.index + 1} is ${step.bit}. ${step.note}`} />
            <MonoTable label="Double-and-add for Alice’s key" header={['Bit', 'Multiple', 'Point']} rows={r.steps.map((x) => [x.bit, `${x.multiple}G`, showEccPoint(x.point)])} testID="ecc-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'add:    λ = (y2 − y1)/(x2 − x1)\ndouble: λ = (3x² + a)/(2y)\nx3 = λ² − x1 − x2\ny3 = λ(x1 − x3) − y1   (all mod p)'}
            </T>
            <T variant="small">{'Dividing mod p means multiplying by the inverse. Points come in pairs (x, y) and (x, p − y), so the picture mirrors about the dashed line; adding such a pair gives O, the point at infinity.'}</T>
            <T variant="small">{'Finding kG takes about log2 k doublings, but finding k from kG (the discrete logarithm) has no known fast method on a well-chosen curve. That gap keeps the private keys safe.'}</T>
            <T variant="caption" tone="faint">
              {'Teaching sizes only: a prime this small is broken by trying every key. Real curves use primes near 2^256 and constant-time arithmetic, and ECDH alone does not prove who you are talking to.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ecc" />
      </Stack>
    </Screen>
  );
}
