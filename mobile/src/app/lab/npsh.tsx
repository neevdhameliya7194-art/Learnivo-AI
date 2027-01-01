import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseNpsh, showNpsh, solveNpsh, type NpshInput, type NpshResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const BASE = { patm: '101.3', temp: '20', lift: '3', flow: '20', diameter: '150', length: '8', f: '0.02', k: '2.5', required: '3.5' };
const EXAMPLES = [
  { label: 'Cold water', ...BASE },
  { label: 'Hot water', ...BASE, temp: '80' },
  { label: 'In the mountains', ...BASE, patm: '65', lift: '4' },
  { label: 'Narrow pipe', ...BASE, diameter: '80' },
  { label: 'Boiler feed pump', ...BASE, temp: '100', lift: '-6', length: '10' },
];

/** The tank, the suction pipe and the pump; the dashed line is the highest safe place. */
function Sketch({ r, width }: { r: NpshResult; width: number }) {
  const { c } = useTheme();
  const { lift } = r.input;
  const h = 220;
  const lo = Math.min(-3, lift - 1.5, r.maxLift - 1);
  const hi = Math.max(3, lift + 1.5, r.maxLift + 1);
  const y = (m: number) => 14 + ((hi - m) / (hi - lo)) * (h - 28);
  const tank = width * 0.42;
  const px = width * 0.66;
  const inTank = tank * 0.62;
  const deep = Math.min(h - 22, Math.max(y(0) + 24, y(Math.min(0, lift)) + 24));
  const color = r.cavitates ? c.danger : c.success;
  const level = y(lift);
  return (
    <Svg width={width} height={h}>
      <Rect x={8} y={y(0)} width={tank - 8} height={h - 8 - y(0)} fill={c.secondary} fillOpacity={0.3} />
      <Polyline points={`8,${y(0) - 16} 8,${h - 8} ${tank},${h - 8} ${tank},${y(0) - 16}`} fill="none" stroke={c.textMuted} strokeWidth={2} />
      <Line x1={8} y1={y(0)} x2={width - 8} y2={y(0)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="3,4" />
      {lift >= 0 ? (
        <Polyline points={`${inTank},${deep} ${inTank},${level} ${px},${level}`} fill="none" stroke={c.text} strokeWidth={6} strokeLinejoin="round" />
      ) : (
        <Line x1={tank} y1={level} x2={px} y2={level} stroke={c.text} strokeWidth={6} />
      )}
      <Line x1={tank + 8} y1={y(r.maxLift)} x2={width - 8} y2={y(r.maxLift)} stroke={c.warning} strokeWidth={2.5} strokeDasharray="8,5" />
      <Circle cx={px} cy={level} r={17} fill={c.card} stroke={color} strokeWidth={4} />
      <Polygon points={`${px - 6},${level - 8} ${px - 6},${level + 8} ${px + 9},${level}`} fill={color} />
      <SvgText x={px + 26} y={level + 4} fontSize={12} fontWeight="700" fill={c.text}>
        {`${showNpsh(lift)} m`}
      </SvgText>
    </Svg>
  );
}

/** The air pressure as a head, cut into what is used up and what is left for the pump. */
function Heads({ r, width }: { r: NpshResult; width: number }) {
  const { c } = useTheme();
  const total = Math.max(r.air + Math.max(0, -r.input.lift), r.vapour + Math.max(0, r.input.lift) + r.loss + r.input.required) * 1.02;
  const w = (m: number) => (Math.max(0, m) / total) * (width - 4);
  const parts = [
    { key: 'vapour', v: r.vapour, color: c.danger },
    { key: 'lift', v: Math.max(0, r.input.lift), color: c.secondary },
    { key: 'loss', v: r.loss, color: c.warning },
    { key: 'left', v: r.available, color: c.accent },
  ];
  const start = parts.map((_, i) => 2 + parts.slice(0, i).reduce((s, q) => s + w(q.v), 0));
  return (
    <Svg width={width} height={78}>
      {parts.map((p, i) => (
        <G key={p.key}>
          <Rect x={start[i]} y={8} width={w(p.v)} height={28} fill={p.color} fillOpacity={0.3} stroke={p.color} strokeWidth={1.5} />
          {w(p.v) > 34 ? (
            <SvgText x={start[i]! + w(p.v) / 2} y={27} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {showNpsh(Number(p.v.toPrecision(3)))}
            </SvgText>
          ) : null}
        </G>
      ))}
      <Rect x={start[3]} y={42} width={w(r.input.required)} height={12} fill={c.text} fillOpacity={0.25} stroke={c.text} strokeWidth={1.5} />
      <SvgText x={Math.max(start[3]! + w(r.input.required) / 2, 50)} y={70} fontSize={12} textAnchor="middle" fill={c.text}>
        needed
      </SvgText>
    </Svg>
  );
}

export default function NpshLab() {
  const { c } = useTheme();
  const [f, setF] = useState(BASE);
  const [width, setWidth] = useState(320);
  const parsed = parseNpsh(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveNpsh(parseNpsh(BASE).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveNpsh(parsed.values));
  const field = (key: keyof NpshInput, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} testID={`np-${key}`} />
    </View>
  );

  return (
    <Screen title="Cavitation and NPSH" subtitle="If the pressure at the inlet falls to the vapour pressure, the water boils and harms the pump." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`np-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('temp', 'Water (°C)')}
              {field('patm', 'Air pressure (kPa)')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('lift', 'Pump above water (m)')}
              {field('required', 'NPSH needed (m)')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('flow', 'Flow (L/s)')}
              {field('diameter', 'Pipe (mm)')}
              {field('length', 'Length (m)')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('f', 'Friction factor f')}
              {field('k', 'Other losses ΣK')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="np-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="np-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A tank, a suction pipe and a pump ${showNpsh(Math.abs(r.input.lift))} m ${r.input.lift < 0 ? 'below' : 'above'} the water level. The highest safe place is at ${showNpsh(r.maxLift)} m.`}
            >
              <Sketch r={r} width={width} />
            </View>
            <LegendItem color={c.warning} mark="- -" label="highest safe place for the pump" />
            <T variant="smallStrong">{`Where the ${showNpsh(Number(r.air.toPrecision(3)))} m of air pressure go`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Heads in metres: vapour pressure ${showNpsh(r.vapour)}, height of the pump ${showNpsh(r.input.lift)}, losses ${showNpsh(r.loss)}, left for the pump ${showNpsh(r.available)}, needed ${showNpsh(r.input.required)}.`}>
              <Heads r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="▮" label="vapour pressure" />
              <LegendItem color={c.secondary} mark="▮" label="height" />
              <LegendItem color={c.warning} mark="▮" label="losses" />
              <LegendItem color={c.accent} mark="▮" label="left for the pump" />
            </Row>
            {r.input.lift < 0 ? (
              <T variant="caption" tone="muted">
                The pump is below the water, so the height adds to the air pressure instead of using it up.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <View testID="np-working">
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
              {'NPSH available\n  = (p_air − p_vapour)/(ρg) − z − hf'}
            </T>
            <T variant="small">A pump does not pull water up. The air presses it up, so even a perfect pump cannot lift cold water more than about 10 m.</T>
            <T variant="small">Hot water boils at a higher pressure. That is why boiler feed pumps stand far below their tank.</T>
            <T variant="small">To stop cavitation: put the pump lower, use a wider and shorter suction pipe, open the suction valve fully, or pump less.</T>
            <T variant="caption" tone="faint">
              The NPSH needed comes from the maker of the pump and grows with the flow; here it stays as you typed it. Engineers add a margin of 0.5 m or more. The tank is open and the friction factor is given (Darcy). Dissolved air is not counted.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="npsh" />
      </Stack>
    </Screen>
  );
}
