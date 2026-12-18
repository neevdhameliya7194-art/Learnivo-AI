import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseTankDrain, showTankDrain, solveTankDrain, tankDrainTimeTo, type TankDrainResult, type TankShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; shape: TankShape; size: string; d: string; cd: string; h1: string; h2: string }[] = [
  { label: 'Cylinder 4 m, 5 m deep', shape: 'cylinder', size: '4', d: '40', cd: '0.6', h1: '5', h2: '0' },
  { label: 'Full hemisphere R 2 m', shape: 'hemisphere', size: '2', d: '5', cd: '0.6', h1: '2', h2: '0' },
  { label: 'Fall from 3 m to 1 m', shape: 'cylinder', size: '2', d: '5', cd: '0.62', h1: '3', h2: '1' },
  { label: 'Half-full bowl', shape: 'hemisphere', size: '1.5', d: '4', cd: '0.62', h1: '0.75', h2: '0' },
];

const SHAPES: { shape: TankShape; label: string }[] = [
  { shape: 'cylinder', label: 'Vertical cylinder' },
  { shape: 'hemisphere', label: 'Hemispherical bowl' },
];

/** Cross-section of the tank with the starting and final levels and the jet, and the level–time curve. */
function TankPicture({ r, width }: { r: TankDrainResult; width: number }) {
  const { c } = useTheme();
  const { shape, size, h1, h2 } = r.input;
  const tankW = shape === 'cylinder' ? size : 2 * size;
  const tankH = shape === 'cylinder' ? Math.max(h1 * 1.15, size * 0.3) : size;
  const boxW = width - 130;
  const boxH = 120;
  const scale = Math.min(boxW / tankW, boxH / tankH);
  const cx = width / 2;
  const bottom = 18 + tankH * scale;
  const half = (tankW * scale) / 2;
  const yAt = (h: number) => bottom - h * scale;
  // Half-width of the water surface at depth h.
  const hw = (h: number) => (shape === 'cylinder' ? half : Math.sqrt(Math.max(0, 2 * size * h - h * h)) * scale);
  const wall = shape === 'cylinder' ? `M${cx - half},${yAt(tankH)} L${cx - half},${bottom} L${cx + half},${bottom} L${cx + half},${yAt(tankH)}` : `M${cx - half},${yAt(size)} A${half},${half} 0 0 0 ${cx + half},${yAt(size)}`;
  const waterPts: string[] = [];
  const n = 30;
  for (let i = 0; i <= n; i++) {
    const h = (h1 * i) / n;
    waterPts.push(`${(cx - hw(h)).toFixed(1)},${yAt(h).toFixed(1)}`);
  }
  for (let i = n; i >= 0; i--) {
    const h = (h1 * i) / n;
    waterPts.push(`${(cx + hw(h)).toFixed(1)},${yAt(h).toFixed(1)}`);
  }
  const jetLen = Math.min(60, 14 + r.v1 * 4);
  // Level against time.
  const top = bottom + 44;
  const plotH = 110;
  const left = 44;
  const plotW = width - left - 14;
  const tMax = r.emptyTime;
  const curve: string[] = [];
  for (let i = 0; i <= 50; i++) {
    const h = h1 * (1 - i / 50);
    curve.push(`${(left + (tankDrainTimeTo(r, h) / tMax) * plotW).toFixed(1)},${(top + plotH - (h / h1) * plotH).toFixed(1)}`);
  }
  const px = left + (r.time / tMax) * plotW;
  const py = top + plotH - (h2 / h1) * plotH;
  const hx = left + (r.halfTime / tMax) * plotW;
  const hy = top + plotH / 2;
  return (
    <Svg width={width} height={top + plotH + 30}>
      <Path d={`M${waterPts.join(' L')} Z`} fill={c.accent} fillOpacity={0.3} stroke="none" />
      <Path d={wall} fill="none" stroke={c.text} strokeWidth={2.5} />
      <Line x1={cx - half - 10} y1={yAt(h1)} x2={cx + half + 10} y2={yAt(h1)} stroke={c.accent} strokeWidth={2} />
      <Line x1={cx - half - 10} y1={yAt(h2)} x2={cx + half + 10} y2={yAt(h2)} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
      <SvgText x={cx + half + 12} y={yAt(h1) + 4} fontSize={10} fontWeight="700" fill={c.text}>
        {`H1 ${showTankDrain(h1)} m`}
      </SvgText>
      <SvgText x={cx - half - 12} y={yAt(h2) - 4} fontSize={10} fontWeight="700" textAnchor="end" fill={c.text}>
        {`H2 ${showTankDrain(h2)} m`}
      </SvgText>
      <Line x1={cx} y1={bottom} x2={cx} y2={bottom + jetLen * 0.5} stroke={c.secondary} strokeWidth={3} />
      <SvgText x={cx + 6} y={bottom + 14} fontSize={10} fill={c.text}>
        {`jet ${showTankDrain(r.v1)} m/s at the start`}
      </SvgText>
      <G>
        <Line x1={left} y1={top} x2={left} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        <Line x1={left} y1={top + plotH} x2={left + plotW} y2={top + plotH} stroke={c.text} strokeWidth={1} />
        <Rect x={left} y={top} width={px - left} height={plotH} fill={c.warning} fillOpacity={0.08} />
        <Polyline points={curve.join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Line x1={left} y1={py} x2={px} y2={py} stroke={c.warning} strokeWidth={1} strokeDasharray="3 3" />
        <Circle cx={px} cy={py} r={4} fill={c.warning} />
        <Circle cx={hx} cy={hy} r={3.5} fill={c.accent} />
        <SvgText x={left - 4} y={top + 8} fontSize={9} textAnchor="end" fill={c.text}>
          {showTankDrain(h1)}
        </SvgText>
        <SvgText x={left - 4} y={top + plotH} fontSize={9} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <SvgText x={left + 4} y={top - 4} fontSize={10} fill={c.text}>
          level h (m)
        </SvgText>
        <SvgText x={left + plotW} y={top + plotH + 14} fontSize={10} textAnchor="end" fill={c.text}>
          {`time (s), empty at ${showTankDrain(tMax)}`}
        </SvgText>
        <SvgText x={hx + 6} y={hy - 6} fontSize={10} fill={c.text}>
          {`half head at ${showTankDrain(r.halfTime)} s`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function TankDrainLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [shape, setShape] = useState<TankShape>(e0.shape);
  const [size, setSize] = useState(e0.size);
  const [d, setD] = useState(e0.d);
  const [cd, setCd] = useState(e0.cd);
  const [h1, setH1] = useState(e0.h1);
  const [h2, setH2] = useState(e0.h2);
  const [width, setWidth] = useState(320);
  const parsed = parseTankDrain(shape, size, d, cd, h1, h2);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TankDrainResult>(() => solveTankDrain(parseTankDrain(e0.shape, e0.size, e0.d, e0.cd, e0.h1, e0.h2).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTankDrain(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Draining a tank through an orifice" subtitle="How long a tank takes to empty, or to fall between two levels, through a small hole in its bottom." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={shape === e.shape && size === e.size && d === e.d && cd === e.cd && h1 === e.h1 && h2 === e.h2}
                  onPress={() => {
                    setShape(e.shape);
                    setSize(e.size);
                    setD(e.d);
                    setCd(e.cd);
                    setH1(e.h1);
                    setH2(e.h2);
                  }}
                  testID={`td-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SHAPES.map((s) => (
                <Chip key={s.shape} label={s.label} selected={shape === s.shape} onPress={() => setShape(s.shape)} testID={`td-shape-${s.shape}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field(shape === 'cylinder' ? 'Tank diameter D (m)' : 'Bowl radius R (m)', size, setSize, 'td-size')}
              {field('Orifice diameter d (cm)', d, setD, 'td-d')}
              {field('Coefficient of discharge C_d', cd, setCd, 'td-cd')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Starting head H1 (m)', h1, setH1, 'td-h1')}
              {field('Final head H2 (m), 0 = empty', h2, setH2, 'td-h2')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="td-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="td-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="td-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The tank and its falling level</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Cross-section of a ${r.input.shape === 'cylinder' ? 'vertical cylindrical' : 'hemispherical'} tank with water ${showTankDrain(r.input.h1)} metres deep, and a curve of the level against time. The level reaches ${showTankDrain(r.input.h2)} metres after ${showTankDrain(r.time)} seconds and the tank empties after ${showTankDrain(r.emptyTime)} seconds.`}
            >
              <TankPicture r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="Water at the start (H1)" />
              <LegendItem color={c.warning} mark="┅" label="Final level H2 and its time" />
              <LegendItem color={c.secondary} mark="━" label="Level against time, and the jet" />
            </Row>
            <T variant="caption" tone="faint">
              The tank is drawn to scale. The curve runs on until the tank is empty, so you can see how slowly the last few centimetres go.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Torricelli: the jet leaves at √(2gh), so the outflow C_d a √(2gh) slows as the level falls. Balance it with the falling surface: A(h) dh/dt = −C_d a √(2gh), then integrate.'}</T>
            <T variant="small">{'Constant area: T = 2A(√H1 − √H2)/(C_d a √(2g)). The level falls at a steady rate in √h, not in h, so the top half of the head drains in only about 29% of the emptying time.'}</T>
            <T variant="small">{'A tank whose surface shrinks as it empties, like a hemispherical bowl, drains its last part faster than a cylinder would: integrate π(2Rh − h²)/√h instead.'}</T>
            <T variant="caption" tone="faint">
              {'Small orifice (here at most a tenth of the tank diameter), so the velocity of approach and the time for the flow to start are ignored; C_d is given, not predicted; the orifice is in the bottom with free air outside; g = 9.81 m/s².'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tankdrain" />
      </Stack>
    </Screen>
  );
}
