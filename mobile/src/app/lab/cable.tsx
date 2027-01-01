import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { cableHeight, parseCable, showPlate, solveCable, type CableResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Bridge', kind: 'parabola', span: '100', dipA: '10', dipB: '10', w: '10' },
  { label: 'Uneven towers', kind: 'parabola', span: '100', dipA: '4', dipB: '9', w: '20' },
  { label: 'Power line', kind: 'catenary', span: '300', dipA: '8', dipB: '8', w: '0.015' },
  { label: 'Slack chain', kind: 'catenary', span: '10', dipA: '6', dipB: '8', w: '0.1' },
];

/** The cable between its towers; heights are stretched when the cable is shallow. */
function Bridge({ r, width }: { r: CableResult; width: number }) {
  const { c } = useTheme();
  const { span, dipA, dipB, kind } = r.input;
  const [x0, x1, top, tall] = [26, width - 26, 46, 130];
  const k = (x1 - x0) / span;
  const kv = tall / Math.max(dipA, dipB);
  const low = top + tall;
  const deck = low + 26;
  const X = (x: number) => x0 + (x + r.a) * k;
  const Y = (x: number) => low - cableHeight(r, x) * kv;
  const xs = Array.from({ length: 61 }, (_, i) => -r.a + (span * i) / 60);
  const path = xs.map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(x).toFixed(1)}`).join('');
  const ends = [
    { x: x0, y: low - dipA * kv, t: r.ta, at: 'start' as const, tx: 2 },
    { x: x1, y: low - dipB * kv, t: r.tb, at: 'end' as const, tx: width - 2 },
  ];
  return (
    <Svg width={width} height={deck + 46}>
      {ends.map((e, i) => (
        <G key={i}>
          <Rect x={e.x - 4} y={e.y} width={8} height={deck + 14 - e.y} fill={c.textMuted} fillOpacity={0.35} />
          <Circle cx={e.x} cy={e.y} r={6} fill={c.warning} />
          <SvgText x={e.tx} y={e.y - 14} fontSize={13} fontWeight="700" textAnchor={e.at} fill={c.text}>
            {`${showPlate(e.t)} kN`}
          </SvgText>
        </G>
      ))}
      {kind === 'parabola' ? (
        <G>
          {xs.filter((_, i) => i % 4 === 2).map((x, i) => (
            <Line key={i} x1={X(x)} y1={Y(x)} x2={X(x)} y2={deck} stroke={c.textMuted} strokeWidth={1.2} />
          ))}
          <Rect x={x0} y={deck} width={x1 - x0} height={8} fill={c.secondary} fillOpacity={0.5} />
        </G>
      ) : null}
      <Path d={path} stroke={c.accent} strokeWidth={4} fill="none" />
      <Circle cx={X(0)} cy={low} r={6} fill={c.secondary} />
      <SvgText x={Math.min(Math.max(X(0), 74), width - 74)} y={low - 14} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`H = ${showPlate(r.h)} kN`}
      </SvgText>
      <SvgText x={width / 2} y={deck + 34} fontSize={12} textAnchor="middle" fill={c.text}>
        {r.a > 0.02 * span && r.b > 0.02 * span ? `${showPlate(r.a)} m to the left, ${showPlate(r.b)} m to the right` : `span ${showPlate(span)} m`}
      </SvgText>
    </Svg>
  );
}

export default function CableLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseCable(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CableResult>(() => solveCable(parseCable(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCable(parsed.values));
  const r = last;
  const field = (key: 'span' | 'dipA' | 'dipB' | 'w', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`ca-${key}`} />
    </View>
  );

  return (
    <Screen title="Hanging cable" subtitle="Bridge deck or its own weight: how hard does the cable pull?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`ca-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Load along the span" selected={f.kind === 'parabola'} onPress={() => setF({ ...f, kind: 'parabola' })} testID="ca-kind-parabola" />
              <Chip label="Own weight" selected={f.kind === 'catenary'} onPress={() => setF({ ...f, kind: 'catenary' })} testID="ca-kind-catenary" />
            </Row>
            <Row gap={space.sm}>
              {field('span', 'Span (m)')}
              {field('w', 'Load (kN/m)')}
            </Row>
            <Row gap={space.sm}>
              {field('dipA', 'Dip, left (m)')}
              {field('dipB', 'Dip, right (m)')}
            </Row>
            <T variant="caption" tone="faint">
              The dip is measured from each support down to the lowest point of the cable. Different dips mean supports at different heights.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ca-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ca-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A cable over a span of ${showPlate(r.input.span)} m. Its lowest point is ${showPlate(r.a)} m from the left support. Tension ${showPlate(r.ta)} kN at the left support, ${showPlate(r.h)} kN at the lowest point and ${showPlate(r.tb)} kN at the right support.`}
            >
              <Bridge r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="⌣" label="cable" />
              <LegendItem color={c.warning} mark="●" label="support, with the tension there" />
              <LegendItem color={c.secondary} mark="●" label="lowest point, smallest tension" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ca-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'load along the span: y = wx²/2H,  H = wL²/8d\nown weight: y = c(cosh(x/c) − 1),  T = H + w·dip'}
            </T>
            <T variant="small">A cable can only pull, along its own direction. The deck pulls straight down, so the horizontal part of the tension is the same at every point.</T>
            <T variant="small">Half the dip means about twice the pull. A cable pulled nearly straight needs an enormous force.</T>
            <T variant="small">The tension is smallest at the lowest point and largest at the higher support.</T>
            <T variant="small">A deck gives a parabola and the own weight gives a catenary. For shallow cables the two are almost the same, so the parabola is often used for both.</T>
            <T variant="caption" tone="faint">
              A cable that bends freely and does not stretch, with an even load. The parabola leaves out the weight of the cable itself. Temperature, wind and the cable behind the towers are not covered. The heights in the drawing are stretched to fit. This is a learning aid, not a design tool.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cable" />
      </Stack>
    </Screen>
  );
}
