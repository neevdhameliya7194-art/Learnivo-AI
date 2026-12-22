import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { EARTH_STATES, parseEarth, showEarth, solveEarth, type EarthResult, type EarthState } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; state: EarthState; height: string; phi: string; gamma: string; surcharge: string; water: string; gammaSat: string }[] = [
  { label: 'Dry sand', state: 'active', height: '6', phi: '30', gamma: '18', surcharge: '0', water: '', gammaSat: '20' },
  { label: 'Blocked drain', state: 'active', height: '6', phi: '30', gamma: '18', surcharge: '0', water: '2', gammaSat: '20' },
  { label: 'Road on top', state: 'active', height: '5', phi: '32', gamma: '17', surcharge: '20', water: '', gammaSat: '20' },
  { label: 'Pushed into the soil', state: 'passive', height: '2', phi: '30', gamma: '18', surcharge: '0', water: '', gammaSat: '20' },
];

/** The wall, the soil behind it, and the pressure on the wall to scale. */
function Wall({ r, width }: { r: EarthResult; width: number }) {
  const { c } = useTheme();
  const { height: H, surcharge, water } = r.input;
  const [top, bottom] = [40, 226];
  const wallX = 34;
  const zero = Math.round(width * 0.5);
  const room = width - zero - 62;
  const most = Math.max(...r.points.map((p) => p.soil + p.water));
  const Y = (z: number) => top + (z / H) * (bottom - top);
  const X = (p: number) => zero + (p / most) * room;
  const soil = r.points.map((p) => `${X(p.soil)},${Y(p.z)}`);
  const total = r.points.map((p) => `${X(p.soil + p.water)},${Y(p.z)}`);
  const armY = bottom - (r.arm / H) * (bottom - top);
  return (
    <Svg width={width} height={262}>
      <Rect x={wallX} y={top} width={zero - wallX - 16} height={bottom - top} fill={c.warning} fillOpacity={0.14} />
      {water === null ? null : (
        <G>
          <Rect x={wallX} y={Y(water)} width={zero - wallX - 16} height={bottom - Y(water)} fill={c.secondary} fillOpacity={0.22} />
          <Line x1={wallX} y1={Y(water)} x2={zero - 16} y2={Y(water)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
          <SvgText x={zero - 20} y={Y(water) + 15} fontSize={12} fill={c.text} textAnchor="end">
            water
          </SvgText>
        </G>
      )}
      <Rect x={wallX - 16} y={top} width={16} height={bottom - top} fill={c.textMuted} />
      <Line x1={wallX} y1={top} x2={zero - 16} y2={top} stroke={c.text} strokeWidth={2} />
      {surcharge > 0 ? (
        <G>
          {[0.15, 0.4, 0.65, 0.9].map((t) => {
            const x = wallX + t * (zero - wallX - 16);
            return (
              <G key={t}>
                <Line x1={x} y1={20} x2={x} y2={top - 6} stroke={c.text} strokeWidth={1.5} />
                <Polygon points={`${x - 4},${top - 9} ${x + 4},${top - 9} ${x},${top - 2}`} fill={c.text} />
              </G>
            );
          })}
          <SvgText x={wallX} y={14} fontSize={12} fill={c.text}>
            {`${showEarth(surcharge)} kPa`}
          </SvgText>
        </G>
      ) : null}
      <Polygon points={[`${zero},${top}`, ...soil, `${zero},${bottom}`].join(' ')} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={2} />
      {water === null ? null : <Polygon points={[...soil, ...total.slice().reverse()].join(' ')} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} strokeWidth={2} />}
      <Line x1={zero} y1={top} x2={zero} y2={bottom} stroke={c.text} strokeWidth={1.5} />
      {r.points.map((p) => (p.soil + p.water > 0 ? (
        <SvgText key={p.z} x={X(p.soil + p.water) + (p.z === 0 ? 13 : 5)} y={Y(p.z) + (p.z === 0 ? 10 : 4)} fontSize={12} fontWeight="700" fill={c.text}>
          {showEarth(p.soil + p.water)}
        </SvgText>
      ) : null))}
      <Line x1={wallX + 8} y1={armY} x2={wallX + 62} y2={armY} stroke={c.danger} strokeWidth={3} />
      <Polygon points={`${wallX + 1},${armY} ${wallX + 11},${armY - 6} ${wallX + 11},${armY + 6}`} fill={c.danger} />
      <SvgText x={zero} y={bottom + 18} fontSize={12} fill={c.text}>
        pressure on the wall, kPa
      </SvgText>
      <SvgText x={2} y={bottom + 18} fontSize={12} fill={c.text}>
        {`H = ${showEarth(H)} m`}
      </SvgText>
    </Svg>
  );
}

export default function EarthPressLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseEarth(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EarthResult>(() => solveEarth(parseEarth(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveEarth(parsed.values));
  const r = last;
  const about = EARTH_STATES.find((x) => x.id === r.input.state)!.about;
  const field = (key: 'height' | 'phi' | 'gamma' | 'surcharge' | 'water' | 'gammaSat', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={`ep-${key}`} />
    </View>
  );

  return (
    <Screen title="Earth pressure on a wall" subtitle="How hard does soil push on a retaining wall, and what does trapped water add?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`ep-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {EARTH_STATES.map((x) => (
                <Chip key={x.id} label={x.name} selected={f.state === x.id} onPress={() => setF({ ...f, state: x.id })} testID={`ep-state-${x.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('height', 'Height (m)')}
              {field('phi', 'Friction φ (°)')}
            </Row>
            <Row gap={space.sm}>
              {field('gamma', 'Weight (kN/m³)')}
              {field('surcharge', 'Load on top (kPa)')}
            </Row>
            <Row gap={space.sm}>
              {field('water', 'Water depth (m)')}
              {field('gammaSat', 'Saturated (kN/m³)')}
            </Row>
            <T variant="caption" tone="faint">
              Leave the water depth empty for dry soil. The saturated weight counts only below the water.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ep-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ep-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small">Here {about}.</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Wall of ${showEarth(r.input.height)} m with soil behind it. Pressure on the wall: ${r.points.map((p) => `${showEarth(p.soil + p.water)} kPa at ${showEarth(p.z)} m depth`).join(', ')}. The thrust acts ${showEarth(r.arm)} m above the base.`}
            >
              <Wall r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="◣" label="from the soil" />
              {r.input.water === null ? null : <LegendItem color={c.secondary} mark="◣" label="from the water" />}
              <LegendItem color={c.danger} mark="←" label="total thrust" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable label="Pressure at each depth" header={['Depth m', "σv' kPa", 'Soil kPa', 'Water kPa']} rows={r.points.map((p) => [p.z, p.vertical, p.soil, p.water].map(showEarth))} testID="ep-table" />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ep-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Ka = (1 − sin φ)/(1 + sin φ)\nKp = 1/Ka\ndry: P = ½·K·γ·H², at H/3'}
            </T>
            <T variant="small">K multiplies only the effective stress carried by the grains. Water pushes with its full pressure in every direction, so it is added without K.</T>
            <T variant="small">In the active state water cuts the soil’s share, because the grains float, but adds far more than it takes away. Many walls fail after heavy rain when their drains are blocked. On the passive side water usually lowers the resistance instead.</T>
            <T variant="caption" tone="faint">
              Rankine’s theory: vertical smooth wall, level surface, soil without cohesion. Clay, sloping ground, wall friction (Coulomb) and earthquakes are not covered. Real passive resistance needs a large movement, so designers use only part of it. A learning aid, not a design tool.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="earthpress" />
      </Stack>
    </Screen>
  );
}
