import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseShamir, solveShamir, type ShamirResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three of five', p: '17', secret: '13', coefs: '10 2', n: '5', use: '1 2 3' },
  { label: 'One too few', p: '17', secret: '13', coefs: '10 2', n: '5', use: '2 5' },
  { label: 'Two of four', p: '97', secret: '42', coefs: '35', n: '4', use: '1 4' },
  { label: 'Bigger prime', p: '997', secret: '321', coefs: '166 94 507', n: '8', use: '2 4 5 8' },
];

/** The points (x, f(x)) for x = 0 … n; the column x = 0 holds the secret. */
function Points({ r, active, width }: { r: ShamirResult; active: number | null; width: number }) {
  const { c } = useTheme();
  const { p, n, use, secret } = r.input;
  const h = 240;
  const left = 40;
  const right = 12;
  const top = 26;
  const bottom = 38;
  const gap = (width - left - right) / (n + 1);
  const x = (v: number) => left + (v + 0.5) * gap;
  const y = (v: number) => h - bottom - 8 - (v / (p - 1)) * (h - top - bottom - 16);
  return (
    <Svg width={width} height={h}>
      <Rect x={left} y={top} width={gap} height={h - top - bottom} fill={r.enough ? c.success : c.warning} fillOpacity={0.16} />
      <Line x1={left} y1={h - bottom} x2={width - right} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top} x2={left} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={left - 6} y={y(p - 1) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        {String(p - 1)}
      </SvgText>
      <SvgText x={left - 6} y={y(0) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      {r.enough ? (
        <G>
          <Rect x={x(0) - 7} y={y(secret) - 7} width={14} height={14} rx={2} fill={c.success} />
          <SvgText x={x(0)} y={y(secret) > top + 30 ? y(secret) - 12 : y(secret) + 22} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {String(secret)}
          </SvgText>
        </G>
      ) : (
        <SvgText x={x(0)} y={(top + h - bottom) / 2 + 8} fontSize={24} fontWeight="700" textAnchor="middle" fill={c.text}>
          ?
        </SvgText>
      )}
      {r.shares.map((s) => {
        const on = use.includes(s.x);
        return (
          <G key={s.x}>
            <Line x1={x(s.x)} y1={y(s.y)} x2={x(s.x)} y2={h - bottom} stroke={on ? c.accent : c.border} strokeWidth={on ? 2 : 1} />
            <Circle cx={x(s.x)} cy={y(s.y)} r={active === s.x ? 9 : 6} fill={on ? c.accent : c.card} stroke={on ? c.accent : c.textMuted} strokeWidth={2} />
            <SvgText x={x(s.x)} y={y(s.y) > top + 24 ? y(s.y) - 13 : y(s.y) + 22} fontSize={11} fontWeight={on ? '700' : '400'} textAnchor="middle" fill={c.text}>
              {String(s.y)}
            </SvgText>
          </G>
        );
      })}
      {Array.from({ length: n + 1 }, (_, i) => (
        <SvgText key={i} x={x(i)} y={h - bottom + 15} fontSize={12} textAnchor="middle" fill={c.text}>
          {String(i)}
        </SvgText>
      ))}
      <SvgText x={x(n / 2)} y={h - 6} fontSize={12} textAnchor="middle" fill={c.text}>
        share number x
      </SvgText>
    </Svg>
  );
}

export default function ShamirLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseShamir(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveShamir(parseShamir(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveShamir(parsed.values));
  const s = useStepper(Math.max(1, r.terms.length), JSON.stringify(r.input));
  const term = r.terms[s.index];
  const field = (key: keyof typeof e0, label: string) => (
    <View style={key === 'coefs' || key === 'use' ? undefined : { flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} testID={`sh-${key}`} />
    </View>
  );

  return (
    <Screen title="Secret sharing" subtitle="Split a secret into shares. Enough of them give it back; fewer say nothing at all." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`sh-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('secret', 'Secret')}
              {field('p', 'Prime p')}
              {field('n', 'Shares made')}
            </Row>
            {field('coefs', 'Random numbers (one fewer than the shares needed)')}
            {field('use', 'Shares that come together')}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sh-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="mono" testID="sh-formula">
              {r.formula}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The points of the polynomial: ${r.shares.map((v) => `share ${v.x} is ${v.y}`).join(', ')}. ${r.enough ? `At x = 0 the secret ${r.input.secret} is found.` : 'At x = 0 every value is still possible.'}`}
            >
              <Points r={r} active={term?.x ?? null} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="used share" />
              <LegendItem color={c.textMuted} mark="○" label="other share" />
              {r.enough ? <LegendItem color={c.success} mark="■" label="secret at x = 0" /> : <LegendItem color={c.warning} mark="▮" label="secret unknown" />}
            </Row>
            {term ? (
              <StepControls s={s} note={term.note} />
            ) : (
              <T variant="small" testID="sh-few">
                {`Choose any value for x = 0. There are always equally many polynomials of degree ${r.k - 1} or less through that point and the known shares. So the shares do not make any secret more likely.`}
              </T>
            )}
          </Stack>
        </Card>

        {r.enough ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Weights at x = 0</T>
              <MonoTable label="Lagrange weight and part of every used share" header={['x', 'y', 'L', `y·L mod ${r.input.p}`]} rows={[...r.terms.map((t) => [String(t.x), String(t.y), String(t.weight), String(t.part)]), ['', '', 'sum', String(r.recovered)]]} testID="sh-table" />
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'f(x) = s + a₁x + a₂x² + … mod p\ns = Σ yᵢ·Lᵢ mod p\nLᵢ = Π xⱼ/(xⱼ − xᵢ), all j ≠ i'}
            </T>
            <T variant="small">Two points fix a line, three fix a parabola, k points fix a polynomial of degree k − 1. The secret is its value at 0, so nobody may ever get share number 0.</T>
            <T variant="small">Dividing means multiplying by the inverse modulo p. A prime p makes sure that every number except 0 has an inverse.</T>
            <T variant="small">Losing some shares does no harm while k are left. New shares can be added without changing the old ones.</T>
            <T variant="caption" tone="faint">
              Here the random numbers are typed and the prime is tiny, so that you can check everything by hand. Real systems draw them from a secure random source and use primes of 128 bits or more. The scheme does not notice a false share: it just gives a wrong secret.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="shamir" />
      </Stack>
    </Screen>
  );
}
