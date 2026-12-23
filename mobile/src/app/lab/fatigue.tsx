import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseFatigue, showFatigue, solveFatigue, type FatigueResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Steel rod', max: '200', min: '40', sut: '600', sy: '400', se: '240', kf: '1' },
  { label: 'Same rod with a notch', max: '200', min: '40', sut: '600', sy: '400', se: '240', kf: '2.6' },
  { label: 'Turning shaft', max: '150', min: '-150', sut: '600', sy: '400', se: '240', kf: '1' },
  { label: 'Pressed surface', max: '40', min: '-200', sut: '600', sy: '400', se: '240', kf: '1' },
  { label: 'High mean stress', max: '390', min: '290', sut: '600', sy: '400', se: '240', kf: '1' },
];

type Colors = ReturnType<typeof useTheme>['c'];
const lineColors = (c: Colors) => ({ goodman: c.accent, soderberg: c.secondary, gerber: c.success, yielding: c.danger });

/** Haigh diagram: mean stress to the right, alternating stress (with Kf) upwards. */
function Haigh({ r, width }: { r: FatigueResult; width: number }) {
  const { c } = useTheme();
  const k = lineColors(c);
  const { sut, sy, se } = r.input;
  const h = 280;
  const left = 40;
  const right = 16;
  const top = 22;
  const bottom = 40;
  const xMax = Math.max(sut, r.mean) * 1.06;
  const yMax = Math.max(se * 1.35, r.ka * 1.15);
  const x = (v: number) => left + (v / xMax) * (width - left - right);
  const y = (v: number) => h - bottom - (v / yMax) * (h - top - bottom);
  const curve = Array.from({ length: 41 }, (_, i) => {
    const m = (sut * i) / 40;
    return `${x(m)},${y(se * (1 - (m / sut) ** 2))}`;
  }).join(' ');
  // Yield line σa + σm = Sy, cut off at the top of the picture.
  const from = Math.max(0, sy - yMax);
  // The load line goes on from the point to the Goodman line when the point is safe.
  const reach = Math.max(1, Math.min(r.goodman, 50));
  return (
    <Svg width={width} height={h}>
      <Line x1={left} y1={y(0)} x2={width - right} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top} x2={left} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={x(from)} y1={y(sy - from)} x2={x(sy)} y2={y(0)} stroke={k.yielding} strokeWidth={2} strokeDasharray="3,4" />
      <Line x1={x(0)} y1={y(se)} x2={x(sy)} y2={y(0)} stroke={k.soderberg} strokeWidth={2} strokeDasharray="8,4" />
      <Polyline points={curve} fill="none" stroke={k.gerber} strokeWidth={2} />
      <Line x1={x(0)} y1={y(se)} x2={x(sut)} y2={y(0)} stroke={k.goodman} strokeWidth={3} />
      <Line x1={x(0)} y1={y(0)} x2={x(r.mean * reach)} y2={y(r.ka * reach)} stroke={c.text} strokeWidth={1.5} strokeDasharray="2,4" />
      <Circle cx={x(r.mean)} cy={y(r.ka)} r={7} fill={c.warning} stroke={c.text} strokeWidth={1.5} />
      {[
        { v: sy, name: 'Sy' },
        { v: sut, name: 'Sut' },
      ].map(({ v, name }) => (
        <G key={name}>
          {name === 'Sy' && x(sut) - x(sy) < 24 ? null : (
            <SvgText x={x(v)} y={h - bottom + 15} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {name}
            </SvgText>
          )}
        </G>
      ))}
      <SvgText x={left - 6} y={y(se) + 4} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
        Se
      </SvgText>
      <SvgText x={left - 6} y={12} fontSize={12} fill={c.text}>
        Kf·σa
      </SvgText>
      <SvgText x={(left + width - right) / 2} y={h - 6} fontSize={12} textAnchor="middle" fill={c.text}>
        mean stress σm
      </SvgText>
    </Svg>
  );
}

export default function FatigueLab() {
  const { c } = useTheme();
  const k = lineColors(c);
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseFatigue(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveFatigue(parseFatigue(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveFatigue(parsed.values));
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} testID={`ft-${key}`} />
    </View>
  );
  const verdict = (n: number) => (n >= 1 - 1e-12 ? 'safe' : 'not safe');

  return (
    <Screen title="Fatigue" subtitle="A stress that goes up and down can break a part that carries the same stress easily once." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`ft-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('max', 'Largest stress (MPa)')}
              {field('min', 'Smallest stress (MPa)')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('sut', 'Tensile strength Sut')}
              {field('sy', 'Yield strength Sy')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('se', 'Endurance limit Se')}
              {field('kf', 'Notch factor Kf')}
            </Row>
            <T variant="caption" tone="muted">
              Tension is positive, compression is negative.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ft-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ft-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Haigh diagram. The load point is at mean stress ${showFatigue(r.mean)} and alternating stress ${showFatigue(r.ka)} MPa, ${r.goodman >= 1 - 1e-12 ? 'on or below' : 'above'} the Goodman line.`}
            >
              <Haigh r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="●" label="this load" />
              <LegendItem color={k.goodman} mark="—" label="Goodman" />
              <LegendItem color={k.soderberg} mark="- -" label="Soderberg" />
              <LegendItem color={k.gerber} mark="—" label="Gerber (curve)" />
              <LegendItem color={k.yielding} mark="···" label="yield" />
            </Row>
            <MonoTable
              label="Safety factor by each rule"
              header={['Rule', 'n', '']}
              rows={[
                ['Soderberg', showFatigue(r.soderberg), verdict(r.soderberg)],
                ['Goodman', showFatigue(r.goodman), verdict(r.goodman)],
                ['Gerber', showFatigue(r.gerber), verdict(r.gerber)],
                ['First-cycle yield', showFatigue(r.yielding), verdict(r.yielding)],
              ]}
              testID="ft-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <View testID="ft-working">
              {r.working.map((w) => (
                <T key={w} variant="small">
                  {w}
                </T>
              ))}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'σa = (σmax − σmin)/2\nσm = (σmax + σmin)/2\nGoodman: σa/Se + σm/Sut = 1/n'}
            </T>
            <T variant="small">A small crack starts at a notch, a scratch or a hole and grows a little in every cycle. So the part breaks without a warning, although it never yields.</T>
            <T variant="small">Soderberg is the most careful rule and also prevents yielding. Goodman is the usual choice for design. Gerber follows test results of ductile steel best, but it leaves less room for error.</T>
            <T variant="small">A mean stress in tension opens the cracks and makes things worse. Compression closes them, which is why surfaces are shot-peened.</T>
            <T variant="caption" tone="faint">
              Se is the endurance limit of the real part, with surface, size and reliability already counted. Aluminium has no true endurance limit. The number of cycles comes from the usual straight S–N line between 0.9 Sut at 1000 cycles and Se at a million cycles; real parts scatter widely around it. Loads of changing size (Miner’s rule) are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fatigue" />
      </Stack>
    </Screen>
  );
}
