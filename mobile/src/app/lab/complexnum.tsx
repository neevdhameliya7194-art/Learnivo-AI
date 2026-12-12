import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { complexNumText, complexRootName, parseComplexNum, sig4, solveComplexNum, type ComplexNumResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  z: string;
  n: string;
}

const EXAMPLES: Example[] = [
  { label: '(3 + 4i)³ and cube roots', z: '3 + 4i', n: '3' },
  { label: 'Cube roots of 8', z: '8', n: '3' },
  { label: '(1 − i)⁸', z: '1 − i', n: '8' },
  { label: '4th roots of −1', z: '-1', n: '4' },
];

/** Axes, a circle of radius `radius` and points, all scaled to fit a square plot. */
function Plane({ size, radius, children, label }: { size: number; radius: number; children: (sc: (v: number) => number) => ReactNode; label: string }) {
  const { c } = useTheme();
  const mid = size / 2;
  const scale = (size / 2 - 22) / radius;
  return (
    <Svg width={size} height={size}>
      <G>
        <Line x1={8} y1={mid} x2={size - 8} y2={mid} stroke={c.text} strokeOpacity={0.45} />
        <Line x1={mid} y1={8} x2={mid} y2={size - 8} stroke={c.text} strokeOpacity={0.45} />
        <SvgText x={size - 10} y={mid - 5} fontSize={10} fill={c.text} textAnchor="end">
          Re
        </SvgText>
        <SvgText x={mid + 5} y={16} fontSize={10} fill={c.text}>
          Im
        </SvgText>
        <Circle cx={mid} cy={mid} r={radius * scale} fill="none" stroke={c.text} strokeOpacity={0.3} strokeDasharray="4 4" />
        <SvgText x={mid + 4} y={size - 10} fontSize={10} fill={c.text}>
          {label}
        </SvgText>
        {children((v) => v * scale)}
      </G>
    </Svg>
  );
}

function ZPlane({ r, size }: { r: ComplexNumResult; size: number }) {
  const { c } = useTheme();
  const mid = size / 2;
  return (
    <Plane size={size} radius={r.modulus} label={`|z| = ${sig4(r.modulus)}`}>
      {(sc) => {
        const x = mid + sc(r.input.re);
        const y = mid - sc(r.input.im);
        const arcR = Math.min(28, sc(r.modulus) * 0.45);
        const a = r.argRad;
        const large = Math.abs(a) > Math.PI ? 1 : 0;
        const sweep = a >= 0 ? 0 : 1;
        const arc = `M ${mid + arcR} ${mid} A ${arcR} ${arcR} 0 ${large} ${sweep} ${mid + arcR * Math.cos(a)} ${mid - arcR * Math.sin(a)}`;
        return (
          <G>
            {Math.abs(a) > 1e-9 ? <Path d={arc} fill="none" stroke={c.warning} strokeWidth={2} /> : null}
            <Line x1={mid} y1={mid} x2={x} y2={y} stroke={c.accent} strokeWidth={2.5} />
            <Circle cx={x} cy={y} r={6} fill={c.accent} stroke={c.text} strokeWidth={1} />
          </G>
        );
      }}
    </Plane>
  );
}

function RootPlane({ r, size }: { r: ComplexNumResult; size: number }) {
  const { c } = useTheme();
  const mid = size / 2;
  return (
    <Plane size={size} radius={r.rootModulus} label={`radius ${sig4(r.rootModulus)}`}>
      {(sc) => {
        const pts = r.roots.map((w) => [mid + sc(w.re), mid - sc(w.im)] as const);
        return (
          <G>
            {pts.length >= 3 ? <Polygon points={pts.map((p) => p.join(',')).join(' ')} fill={c.secondary} fillOpacity={0.14} stroke={c.secondary} strokeWidth={1.5} /> : null}
            {pts.length === 2 ? <Line x1={pts[0]![0]} y1={pts[0]![1]} x2={pts[1]![0]} y2={pts[1]![1]} stroke={c.secondary} strokeWidth={1.5} /> : null}
            {pts.map(([px, py], k) => (
              <G key={k}>
                <Circle cx={px} cy={py} r={k === 0 ? 6.5 : 5} fill={k === 0 ? c.accent : c.secondary} stroke={c.text} strokeWidth={1} />
                <SvgText x={px + (px >= mid ? 9 : -9)} y={py + (py >= mid ? 14 : -7)} fontSize={11} fill={c.text} textAnchor={px >= mid ? 'start' : 'end'}>
                  {`w${k}`}
                </SvgText>
              </G>
            ))}
          </G>
        );
      }}
    </Plane>
  );
}

export default function ComplexNumLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [z, setZ] = useState(e0.z);
  const [n, setN] = useState(e0.n);
  const [width, setWidth] = useState(320);
  const parsed = parseComplexNum(z, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ComplexNumResult>(() => solveComplexNum(parseComplexNum(e0.z, e0.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveComplexNum(parsed.values));
  const r = last;
  const size = Math.min(300, width);
  const zText = complexNumText(r.input.re, r.input.im);

  return (
    <Screen title="Complex numbers and De Moivre" subtitle="Modulus, argument and polar form of z = a + bi, a power zⁿ by De Moivre's theorem, and all n roots drawn on the Argand plane." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={z === e.z && n === e.n}
                  onPress={() => {
                    setZ(e.z);
                    setN(e.n);
                  }}
                  testID={`cx-example-${i}`}
                />
              ))}
            </Row>
            <Input label="z = a + bi (for example 3 + 4i, −2i, 1 − i)" value={z} onChangeText={setZ} autoCapitalize="none" autoCorrect={false} testID="cx-z" />
            <Input label="n, for the power zⁿ and the n roots (1 to 12)" value={n} onChangeText={setN} keyboardType="number-pad" testID="cx-n" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="cx-steps">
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
            <T variant="h3">Argand plane</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              <Row wrap gap={space.md}>
                <View accessible accessibilityRole="image" accessibilityLabel={`z = ${zText} at distance ${sig4(r.modulus)} from the origin and angle ${sig4(r.argDeg)} degrees.`}>
                  <ZPlane r={r} size={size} />
                </View>
                <View
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`The ${r.input.n} roots on a circle of radius ${sig4(r.rootModulus)}, ${sig4(360 / r.input.n)} degrees apart: ${r.roots.map((w) => complexNumText(w.re, w.im)).join(', ')}.`}
                >
                  <RootPlane r={r} size={size} />
                </View>
              </Row>
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label={`z = ${zText}`} />
              <LegendItem color={c.warning} mark="▬" label={`θ = ${sig4(r.argDeg)}°`} />
              <LegendItem color={c.secondary} mark="●" label={r.input.n === 1 ? 'The only root, z' : `${complexRootName(r.input.n)}, ${sig4(360 / r.input.n)}° apart (w0 in teal)`} />
            </Row>
            <T variant="small" testID="cx-roots">
              {r.roots.map((w) => `w${w.k} = ${complexNumText(w.re, w.im)} (${sig4(w.angle)}°)`).join('; ')}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Use atan2, not tan⁻¹(b/a) alone: 1 + i and −1 − i have the same b/a but arguments 45° and −135°. The principal argument lies in (−180°, 180°].'}</T>
            <T variant="small">{'Multiplying multiplies moduli and adds angles, so zⁿ has modulus rⁿ and angle nθ (De Moivre).'}</T>
            <T variant="small">{'The n roots of z share the modulus r^(1/n) and sit at the corners of a regular n-gon, 360°/n apart; for n ≥ 2 they add up to 0.'}</T>
            <T variant="caption" tone="faint">
              {'Decimals are rounded to 4 significant figures, so exact surds such as √3 appear as 1.732. Parts up to ±1000 and n up to 12.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="complexnum" />
      </Stack>
    </Screen>
  );
}
