import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRivet, showRivet, solveRivet, type RivetResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; t: string; d: string; p: string; n: string; k: string; sigmaT: string; tau: string; sigmaC: string };
const EXAMPLES: Ex[] = [
  { label: 'Double riveted lap', t: '15', d: '25', p: '75', n: '2', k: '1', sigmaT: '400', tau: '320', sigmaC: '640' },
  { label: 'Single riveted lap', t: '8', d: '17', p: '45', n: '1', k: '1', sigmaT: '100', tau: '80', sigmaC: '160' },
  { label: 'Double-strap butt', t: '12', d: '20', p: '80', n: '2', k: '2', sigmaT: '100', tau: '80', sigmaC: '120' },
];

/** One pitch length of the plate with its rivets, and the four strengths as bars. */
function Joint({ r, width }: { r: RivetResult; width: number }) {
  const { c } = useTheme();
  const { t, d, p, n } = r.input;
  const h = 210;
  // Plate strip on the left: the pitch runs up the page, the rows across.
  const stripW = Math.min(150, width * 0.38);
  const rowGap = d * 2;
  const across = rowGap * (n - 1) + d * 3;
  const k = Math.min((h - 50) / p, (stripW - 10) / across);
  const sx = 6;
  const sy = 16;
  const ph = p * k;
  const pw = across * k;
  const holes = Array.from({ length: n }, (_, i) => sx + (1.5 * d + i * rowGap) * k);
  const cy = sy + ph / 2;
  // Bars on the right.
  const bars = [
    { label: 'Tear', value: r.tearing, mode: 'tearing' },
    { label: 'Shear', value: r.shearing, mode: 'shearing' },
    { label: 'Crush', value: r.crushing, mode: 'crushing' },
    { label: 'Solid', value: r.solid, mode: 'solid' },
  ];
  const x0 = stripW + 30;
  const x1 = width - 8;
  const y0 = h - 30;
  const y1 = 22;
  const top = Math.max(...bars.map((b) => b.value)) * 1.05;
  const bw = (x1 - x0) / bars.length;
  return (
    <Svg width={width} height={h}>
      <Rect x={sx} y={sy} width={pw} height={ph} fill={c.secondary} fillOpacity={0.15} stroke={c.text} strokeWidth={1} />
      {holes.map((x, i) => (
        <Circle key={i} cx={x} cy={cy} r={(d / 2) * k} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={2} />
      ))}
      <Line x1={holes[0]!} y1={sy} x2={holes[0]!} y2={sy + ph} stroke={c.danger} strokeWidth={2} strokeDasharray="5 3" />
      <SvgText x={sx + pw / 2} y={sy - 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`p = ${showRivet(p)} mm`}
      </SvgText>
      <SvgText x={sx + pw / 2} y={sy + ph + 14} fontSize={10} textAnchor="middle" fill={c.text}>
        {`d = ${showRivet(d)} mm, t = ${showRivet(t)} mm`}
      </SvgText>
      <SvgText x={sx + pw / 2} y={sy + ph + 28} fontSize={10} textAnchor="middle" fill={c.text}>
        {`${n} rivet${n === 1 ? '' : 's'} per pitch`}
      </SvgText>
      <G>
        <Line x1={x0} y1={y0} x2={x1} y2={y0} stroke={c.text} strokeWidth={1} />
        {bars.map((b, i) => {
          const weakest = (r.modes as string[]).includes(b.mode);
          const bh = (b.value / top) * (y0 - y1);
          const bx = x0 + i * bw + bw * 0.15;
          return (
            <G key={b.label}>
              <Rect
                x={bx}
                y={y0 - bh}
                width={bw * 0.7}
                height={bh}
                fill={b.mode === 'solid' ? c.secondary : weakest ? c.accent : c.text}
                fillOpacity={b.mode === 'solid' ? 0.25 : weakest ? 0.45 : 0.15}
                stroke={weakest ? c.accent : c.text}
                strokeWidth={weakest ? 2 : 1}
              />
              <SvgText x={bx + bw * 0.35} y={y0 - bh - 4} fontSize={10} fontWeight={weakest ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {showRivet(b.value / 1000)}
              </SvgText>
              <SvgText x={bx + bw * 0.35} y={y0 + 13} fontSize={10} fontWeight={weakest ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {b.label}
              </SvgText>
            </G>
          );
        })}
        <SvgText x={(x0 + x1) / 2} y={y0 + 26} fontSize={10} textAnchor="middle" fill={c.text}>
          kN per pitch length
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RivetLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseRivet(v.t, v.d, v.p, v.n, v.k, v.sigmaT, v.tau, v.sigmaC);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RivetResult>(() => solveRivet(parseRivet(e0.t, e0.d, e0.p, e0.n, e0.k, e0.sigmaT, e0.tau, e0.sigmaC).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRivet(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Riveted joints" subtitle="Lap and butt joints over one pitch length: tearing, shearing and crushing strengths, the weakest mode, the efficiency of the joint, the balanced pitch and Unwin's rule." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`rv-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Plate thickness t (mm)', 't', 'rv-t')}
              {field('Rivet diameter d (mm)', 'd', 'rv-d')}
              {field('Pitch p (mm)', 'p', 'rv-p')}
              {field('Rivets per pitch n', 'n', 'rv-n')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Shear planes (1, 2 or 1.875)', 'k', 'rv-k')}
              {field('Tensile σt (N/mm²)', 'sigmaT', 'rv-st')}
              {field('Shear τ (N/mm²)', 'tau', 'rv-tau')}
              {field('Crushing σc (N/mm²)', 'sigmaC', 'rv-sc')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="rv-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One pitch length and its strengths</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`One pitch length of ${showRivet(r.input.p)} millimetres with ${r.input.n} rivets of ${showRivet(r.input.d)} millimetres. Tearing ${showRivet(r.tearing / 1000)}, shearing ${showRivet(r.shearing / 1000)}, crushing ${showRivet(r.crushing / 1000)} and solid plate ${showRivet(r.solid / 1000)} kilonewtons; the joint fails by ${r.modes.join(' and ')}.`}
            >
              <Joint r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Weakest mode: the strength of the joint" />
              <LegendItem color={c.danger} mark="╌" label="Tearing line through the outer row of holes" />
              <LegendItem color={c.secondary} mark="■" label="Solid plate, for the efficiency" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Over one pitch length: tearing Pt = (p − d)·t·σt, shearing Ps = n·(π/4)d²·τ (twice that in double shear), crushing Pc = n·d·t·σc. The joint is only as strong as the least of the three, and its efficiency is that strength ÷ p·t·σt.'}</T>
            <T variant="small">{'A lap joint or a butt joint with one cover plate puts rivets in single shear; a butt joint with two cover plates puts them in double shear. A balanced design chooses the pitch so tearing equals the weaker of shearing and crushing. Unwin: d = 6√t for plates over 8 mm.'}</T>
            <T variant="caption" tone="faint">
              {'d is the hole diameter. Tearing is checked through the outer row only; inner rows of a chain or zig-zag joint, eccentric loads, friction between the plates and the margin to the plate edge are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rivet" />
      </Stack>
    </Screen>
  );
}
