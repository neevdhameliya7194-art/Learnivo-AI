import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parsePitot, pitotShow, solvePitot, type PitotResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Air duct, water manometer', rho: '1.2', rhoM: '1000', h: '12', c: '1' },
  { label: 'Water pipe, mercury', rho: '1000', rhoM: '13600', h: '50', c: '0.98' },
  { label: 'Wind tunnel, alcohol', rho: '1.2', rhoM: '800', h: '40', c: '0.99' },
  { label: 'Fast air (Mach check)', rho: '1.2', rhoM: '13600', h: '80', c: '1' },
];

function Curve({ r, width }: { r: PitotResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const H = 190;
  const left = 44;
  const right = 12;
  const top = 12;
  const bottom = 34;
  const hMax = r.curve[r.curve.length - 1]!.h;
  const vMax = r.curve[r.curve.length - 1]!.v * 1.05;
  const x = (h: number) => left + (h / hMax) * (w - left - right);
  const y = (v: number) => H - bottom - (v / vMax) * (H - top - bottom);
  const px = x(r.input.h);
  const py = y(r.v);
  return (
    <Svg width={w} height={H}>
      <G>
        <Line x1={left} y1={top} x2={left} y2={H - bottom} stroke={c.border} strokeWidth={1} />
        <Line x1={left} y1={H - bottom} x2={w - right} y2={H - bottom} stroke={c.border} strokeWidth={1} />
        <Polyline points={r.curve.map((p) => `${x(p.h).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
        <Line x1={px} y1={py} x2={px} y2={H - bottom} stroke={c.secondary} strokeWidth={1} strokeDasharray="4 3" />
        <Line x1={left} y1={py} x2={px} y2={py} stroke={c.secondary} strokeWidth={1} strokeDasharray="4 3" />
        <Circle cx={px} cy={py} r={5} fill={c.secondary} />
        <SvgText x={left - 4} y={py + 4} fontSize={10} fontWeight="700" textAnchor="end" fill={c.text}>
          {pitotShow(Number(r.v.toPrecision(3)))}
        </SvgText>
        <SvgText x={left - 4} y={H - bottom + 4} fontSize={10} textAnchor="end" fill={c.textMuted}>
          0
        </SvgText>
        <SvgText x={px} y={H - bottom + 13} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
          {pitotShow(r.input.h)}
        </SvgText>
        <SvgText x={w - right} y={H - bottom + 13} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {pitotShow(hMax)}
        </SvgText>
        <SvgText x={(left + w - right) / 2} y={H - 6} fontSize={11} textAnchor="middle" fill={c.text}>
          manometer reading h (mm)
        </SvgText>
        <SvgText x={left + 6} y={top + 10} fontSize={11} fill={c.text}>
          v (m/s)
        </SvgText>
      </G>
    </Svg>
  );
}

export default function PitotLab() {
  const { c } = useTheme();
  const [rho, setRho] = useState(EXAMPLES[0]!.rho);
  const [rhoM, setRhoM] = useState(EXAMPLES[0]!.rhoM);
  const [h, setH] = useState(EXAMPLES[0]!.h);
  const [coef, setCoef] = useState(EXAMPLES[0]!.c);
  const [width, setWidth] = useState(320);
  const parsed = parsePitot(rho, rhoM, h, coef);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PitotResult>(() => solvePitot(parsePitot(EXAMPLES[0]!.rho, EXAMPLES[0]!.rhoM, EXAMPLES[0]!.h, EXAMPLES[0]!.c).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePitot(parsed.values));
  const r = last;
  const s = pitotShow;

  return (
    <Screen title="Pitot tube" subtitle="Speed of a stream from one pressure difference: the tip brings the fluid to rest, and the rise in pressure there is ½ρv²." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={rho === e.rho && rhoM === e.rhoM && h === e.h && coef === e.c}
                  onPress={() => {
                    setRho(e.rho);
                    setRhoM(e.rhoM);
                    setH(e.h);
                    setCoef(e.c);
                  }}
                  testID={`pt-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Flowing fluid ρ (kg/m³)" value={rho} onChangeText={setRho} keyboardType="decimal-pad" testID="pt-rho" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Manometer liquid ρm (kg/m³)" value={rhoM} onChangeText={setRhoM} keyboardType="decimal-pad" testID="pt-rhom" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Manometer reading h (mm)" value={h} onChangeText={setH} keyboardType="decimal-pad" testID="pt-h" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Tube coefficient C" value={coef} onChangeText={setCoef} keyboardType="decimal-pad" testID="pt-c" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Results"
              header={['Quantity', 'Value']}
              rows={[
                ['Dynamic pressure Δp', `${s(r.dp)} Pa`],
                ['Velocity head x', `${s(r.head)} m`],
                ['Ideal velocity (C = 1)', `${s(r.ideal)} m/s`],
                ['Actual velocity v', `${s(r.v)} m/s`],
                ['Mach number (air, 20 °C)', r.mach === null ? 'not a gas' : s(r.mach)],
              ]}
              testID="pt-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Velocity against the reading</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Curve of velocity against manometer reading, rising as the square root of the reading. At ${s(r.input.h)} mm the velocity is ${s(r.v)} metres per second; at ${s(2 * r.input.h)} mm it is ${s(r.curve[r.curve.length - 1]!.v)}.`}>
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="v = C·√(2g·h·(ρm/ρ − 1))" />
              <LegendItem color={c.secondary} mark="●" label="This reading" />
            </Row>
            <T variant="small" testID="pt-double">{`Doubling the reading to ${s(2 * r.input.h)} mm raises the velocity only to ${s(r.curve[r.curve.length - 1]!.v)} m/s (× √2), because v grows as the square root of h.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((st, i) => (
              <T key={i} variant="small" testID={`pt-step-${i}`}>
                {st}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'p₀ − p = ½·ρ·v²        (stagnation − static)\nΔp = (ρm − ρ)·g·h      x = h·(ρm/ρ − 1)\nv = C·√(2·Δp/ρ) = C·√(2·g·x)'}
            </T>
            <T variant="small">{'The open tip faces the flow and feels the stagnation pressure; side holes feel the static pressure. Their difference is the dynamic pressure. A Pitot tube gives the velocity at one point, not the mean velocity of the pipe.'}</T>
            <T variant="caption" tone="faint">
              {'Incompressible, steady flow with the tube aligned to the stream is assumed. For gases above about Mach 0.3 the compressible relation is needed; the Mach number here uses 343 m/s, the speed of sound in air at 20 °C, for any fluid lighter than 10 kg/m³.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pitot" />
      </Stack>
    </Screen>
  );
}
