import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { notchDischarge, parseNotch, showNotch, solveNotch, type NotchKind, type NotchResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: NotchKind; b: string; theta: string; cd: string; h: string; n: string }[] = [
  { label: 'Rectangular 2 m, H 30 cm', kind: 'rectangular', b: '2', theta: '90', cd: '0.6', h: '30', n: '0' },
  { label: 'Right-angled V-notch', kind: 'triangular', b: '2', theta: '90', cd: '0.6', h: '20', n: '0' },
  { label: 'Trapezoidal 0.4 m, 90°', kind: 'trapezoidal', b: '0.4', theta: '90', cd: '0.62', h: '20', n: '0' },
  { label: 'Two end contractions', kind: 'rectangular', b: '1', theta: '90', cd: '0.62', h: '25', n: '2' },
];

const KINDS: { kind: NotchKind; label: string }[] = [
  { kind: 'rectangular', label: 'Rectangular' },
  { kind: 'triangular', label: 'Triangular (V)' },
  { kind: 'trapezoidal', label: 'Trapezoidal' },
];

/** Front view of the notch plate with the water over the crest, and the discharge–head curve. */
function NotchPicture({ r, width }: { r: NotchResult; width: number }) {
  const { c } = useTheme();
  const { kind, b, theta } = r.input;
  const H = r.head;
  const tanHalf = Math.tan((theta * Math.PI) / 360);
  const depth = H * 1.3; // the notch is cut a little deeper than the water stands
  const base = kind === 'triangular' ? 0 : b;
  const spread = kind === 'rectangular' ? 0 : tanHalf;
  const topWidth = base + 2 * depth * spread;
  const boxW = width - 40;
  const boxH = 110;
  const scale = Math.min(boxW / topWidth, boxH / depth);
  const cx = width / 2;
  const crestY = 20 + boxH;
  const yAt = (y: number) => crestY - y * scale;
  const half = (y: number) => ((base / 2 + y * spread) * scale);
  const notch = `M${cx - half(depth)},${yAt(depth)} L${cx - base * scale / 2},${crestY} L${cx + base * scale / 2},${crestY} L${cx + half(depth)},${yAt(depth)}`;
  const water = `M${cx - half(H)},${yAt(H)} L${cx - base * scale / 2},${crestY} L${cx + base * scale / 2},${crestY} L${cx + half(H)},${yAt(H)} Z`;
  // Discharge–head curve from 0 to 1.5 H.
  const top = crestY + 34;
  const plotH = 110;
  const left = 44;
  const plotW = width - left - 12;
  const hMax = 1.5 * H;
  const qMax = notchDischarge(r.input, hMax);
  const pts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const hh = (hMax * i) / 40;
    pts.push(`${(left + (hh / hMax) * plotW).toFixed(1)},${(top + plotH - (notchDischarge(r.input, hh) / qMax) * plotH).toFixed(1)}`);
  }
  const px = left + (H / hMax) * plotW;
  const py = top + plotH - (r.q / qMax) * plotH;
  return (
    <Svg width={width} height={top + plotH + 30}>
      <Rect x={8} y={12} width={width - 16} height={boxH + 22} fill={c.text} fillOpacity={0.08} />
      <Path d={water} fill={c.accent} fillOpacity={0.35} stroke="none" />
      <Path d={notch} fill="none" stroke={c.text} strokeWidth={2} />
      <Line x1={12} y1={yAt(H)} x2={width - 12} y2={yAt(H)} stroke={c.accent} strokeWidth={2} strokeDasharray="6 4" />
      <Line x1={width - 22} y1={yAt(H)} x2={width - 22} y2={crestY} stroke={c.warning} strokeWidth={2} />
      <SvgText x={width - 26} y={(yAt(H) + crestY) / 2 + 4} fontSize={10} fontWeight="700" textAnchor="end" fill={c.text}>
        {`H = ${showNotch(r.input.h)} cm`}
      </SvgText>
      <SvgText x={cx} y={crestY + 14} fontSize={10} textAnchor="middle" fill={c.text}>
        {kind === 'triangular' ? `θ = ${showNotch(theta)}°` : kind === 'rectangular' ? `b = ${showNotch(b)} m` : `b = ${showNotch(b)} m, θ = ${showNotch(theta)}°`}
      </SvgText>
      <G>
        <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={top + plotH} x2={left + plotW} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        <Polyline points={pts.join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Line x1={px} y1={py} x2={px} y2={top + plotH} stroke={c.warning} strokeWidth={1} strokeDasharray="3 3" />
        <Circle cx={px} cy={py} r={4} fill={c.warning} />
        <SvgText x={left - 4} y={top + 8} fontSize={9} textAnchor="end" fill={c.text}>
          {showNotch(qMax * 1000)}
        </SvgText>
        <SvgText x={left - 4} y={top + plotH} fontSize={9} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <SvgText x={left + 4} y={top - 4} fontSize={10} fill={c.text}>
          Q (L/s)
        </SvgText>
        <SvgText x={left + plotW} y={top + plotH + 14} fontSize={10} textAnchor="end" fill={c.text}>
          {`H (cm), up to ${showNotch(hMax * 100)}`}
        </SvgText>
        <SvgText x={px - 6} y={py - 6} fontSize={10} fontWeight="700" textAnchor="end" fill={c.text}>
          {`${showNotch(r.q * 1000)} L/s`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function NotchLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<NotchKind>(e0.kind);
  const [b, setB] = useState(e0.b);
  const [theta, setTheta] = useState(e0.theta);
  const [cd, setCd] = useState(e0.cd);
  const [h, setH] = useState(e0.h);
  const [n, setN] = useState(e0.n);
  const [width, setWidth] = useState(320);
  const parsed = parseNotch(kind, b, theta, cd, h, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NotchResult>(() => solveNotch(parseNotch(e0.kind, e0.b, e0.theta, e0.cd, e0.h, e0.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNotch(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Notches and weirs" subtitle="Discharge over a rectangular, triangular (V) or trapezoidal notch from the head over its crest." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && b === e.b && theta === e.theta && cd === e.cd && h === e.h && n === e.n}
                  onPress={() => {
                    setKind(e.kind);
                    setB(e.b);
                    setTheta(e.theta);
                    setCd(e.cd);
                    setH(e.h);
                    setN(e.n);
                  }}
                  testID={`nw-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.kind} label={k.label} selected={kind === k.kind} onPress={() => setKind(k.kind)} testID={`nw-kind-${k.kind}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {kind !== 'triangular' ? field('Crest width b (m)', b, setB, 'nw-b') : null}
              {kind !== 'rectangular' ? field('Included angle θ (°)', theta, setTheta, 'nw-theta') : null}
              {field('Coefficient of discharge C_d', cd, setCd, 'nw-cd')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Head over the crest H (cm)', h, setH, 'nw-h')}
              {kind === 'rectangular' ? field('End contractions n (Francis)', n, setN, 'nw-n') : null}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="nw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="nw-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The notch and its rating curve</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Front view of a ${r.input.kind} notch with water ${showNotch(r.input.h)} centimetres above the crest, and a curve of discharge against head. At this head the discharge is ${showNotch(r.q * 1000)} litres per second.`}
            >
              <NotchPicture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="Water over the crest" />
              <LegendItem color={c.warning} mark="┃" label="Head H" />
              <LegendItem color={c.secondary} mark="━" label="Discharge against head" />
            </Row>
            <T variant="caption" tone="faint">
              The notch is drawn to scale; the plate is cut a little deeper than the water stands.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Rectangular: Q = (2/3) C_d b √(2g) H^1.5. Triangular: Q = (8/15) C_d tan(θ/2) √(2g) H^2.5. A trapezoidal notch adds the two, because its sides form one V-notch.'}</T>
            <T variant="small">{'A V-notch is more accurate at low flows: its width grows with the head, so small flows still give a readable head. But Q ∝ H^2.5, so a 1% error in H is a 2.5% error in Q (1.5% for a rectangle).'}</T>
            <T variant="small">{'A Cipolletti weir has sides sloping 1 horizontal to 4 vertical (θ/2 ≈ 14°), so the side triangles make up for the end contractions of the rectangular part.'}</T>
            <T variant="caption" tone="faint">
              {'Sharp-crested, freely falling (ventilated) nappe, velocity of approach ignored, g = 9.81 m/s². C_d is given, not predicted. The Francis formula 1.84 (b − 0.1 n H) H^1.5 is an empirical SI rule for rectangular weirs.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="notch" />
      </Stack>
    </Screen>
  );
}
