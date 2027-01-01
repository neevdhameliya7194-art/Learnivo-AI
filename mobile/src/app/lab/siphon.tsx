import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseSiphon, showPlate, solveSiphon, type SiphonResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const WATER = { rho: '1000', atm: '101.3', vapour: '2.34' };
const EXAMPLES = [
  { label: 'Emptying a tank', crest: '2', drop: '3', d: '50', kUp: '0', kDown: '0', ...WATER },
  { label: 'With losses', crest: '2', drop: '3', d: '50', kUp: '1.5', kDown: '2.5', ...WATER },
  { label: 'Outlet too low', crest: '4', drop: '8', d: '50', kUp: '0', kDown: '0', ...WATER },
  { label: 'High in the hills', crest: '3', drop: '3.5', d: '50', kUp: '0.5', kDown: '1', rho: '1000', atm: '62', vapour: '2.34' },
];

/** The highest working crest, when it is near enough to fit in the picture. */
const crestLimit = (r: SiphonResult) => (r.maxCrest > 0 && r.maxCrest <= 1.6 * r.input.crest + 0.5 * r.input.drop ? r.maxCrest : null);

/** Tank, pipe over the crest and outlet, with the heights to scale. */
function Pipe({ r, width }: { r: SiphonResult; width: number }) {
  const { c } = useTheme();
  const { crest, drop } = r.input;
  const [top, tall] = [36, 190];
  const limit = crestLimit(r);
  const high = Math.max(crest, limit ?? 0);
  const k = tall / (high + drop);
  const Y = (h: number) => top + (high - h) * k;
  const surface = Y(0);
  const [yc, yo] = [Y(crest), Y(-drop)];
  const [tl, tr] = [8, width * 0.42];
  const [xi, xo] = [tr - 34, tr + 48];
  const inlet = Math.min(surface + Math.max(26, 0.45 * drop * k), top + tall - 6);
  const floor = Math.max(inlet + 14, surface + 40);
  const bend = Math.min(20, Math.max(2, (surface - yc) * 0.8), (xo - xi) / 2);
  const path = `M${xi},${inlet}L${xi},${yc + bend}Q${xi},${yc} ${xi + bend},${yc}L${xo - bend},${yc}Q${xo},${yc} ${xo},${yc + bend}L${xo},${yo}`;
  const height = Math.max(floor, yo + 26) + 10;
  const colour = r.works ? c.accent : c.danger;
  return (
    <Svg width={width} height={height}>
      <Rect x={tl} y={surface} width={tr - tl} height={floor - surface} fill={c.secondary} fillOpacity={0.22} />
      <Path d={`M${tl},${surface - 14}L${tl},${floor}L${tr},${floor}L${tr},${surface - 14}`} stroke={c.textMuted} strokeWidth={3} fill="none" />
      <Line x1={tl} y1={surface} x2={width - 4} y2={surface} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="6 4" />
      <Path d={path} stroke={c.textMuted} strokeWidth={13} fill="none" />
      <Path d={path} stroke={r.works ? c.secondary : c.cardAlt} strokeWidth={8} fill="none" />
      {r.works ? <Polygon points={`${xo},${yo + 20} ${xo - 8},${yo + 6} ${xo + 8},${yo + 6}`} fill={c.accent} /> : null}
      <Circle cx={(xi + xo) / 2} cy={yc} r={8} fill={colour} />
      <SvgText x={(xi + xo) / 2} y={yc - 14} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`${showPlate(r.pCrest / 1000)} kPa`}
      </SvgText>
      {limit === null ? null : (
        <G>
          <Line x1={xo + 16} y1={Y(limit)} x2={width - 4} y2={Y(limit)} stroke={c.warning} strokeWidth={2} strokeDasharray="4 3" />
          <SvgText x={width - 4} y={Y(limit) - 6} fontSize={12} textAnchor="end" fill={c.text}>
            {`highest crest ${showPlate(limit)} m`}
          </SvgText>
        </G>
      )}
      <SvgText x={width - 4} y={surface + 16} fontSize={12} textAnchor="end" fill={c.text}>
        surface
      </SvgText>
      <SvgText x={xo + 14} y={Math.max(yo, surface + 34)} fontSize={12} fill={c.text}>
        {`outlet −${showPlate(drop)} m`}
      </SvgText>
    </Svg>
  );
}

export default function SiphonLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSiphon(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SiphonResult>(() => solveSiphon(parseSiphon(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSiphon(parsed.values));
  const r = last;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" testID={`si-${key}`} />
    </View>
  );

  return (
    <Screen title="Siphon" subtitle="Water climbs over a wall by itself, as long as the pressure at the top stays high enough." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`si-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('crest', 'Crest above surface (m)')}
              {field('drop', 'Outlet below it (m)')}
            </Row>
            <Row gap={space.sm}>
              {field('d', 'Pipe bore (mm)')}
              {field('rho', 'Density (kg/m³)')}
            </Row>
            <Row gap={space.sm}>
              {field('kUp', 'Loss K to crest')}
              {field('kDown', 'Loss K after crest')}
            </Row>
            <Row gap={space.sm}>
              {field('atm', 'Atmosphere (kPa)')}
              {field('vapour', 'Vapour (kPa)')}
            </Row>
            <T variant="caption" tone="faint">
              Each K counts the loss in units of v²/2g: friction (fL/d), the inlet, bends and valves added together. The vapour pressure of water is 2.34 kPa at 20 °C.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="si-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="si-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A pipe rises ${showPlate(r.input.crest)} m above the tank surface and ends ${showPlate(r.input.drop)} m below it. Pressure at the crest ${showPlate(r.pCrest / 1000)} kPa absolute. The siphon ${r.works ? 'runs' : 'does not work'}.`}
            >
              <Pipe r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="≈" label="liquid" />
              <LegendItem color={r.works ? c.accent : c.danger} mark="●" label={r.works ? 'crest, pressure high enough' : 'crest, liquid boils'} />
              {crestLimit(r) === null ? null : <LegendItem color={c.warning} mark="- -" label="limit for the crest" />}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="si-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'v = √(2g·drop / (1 + K))\np(crest) = p(atm) − ρg(crest + (1 + K₁)v²/2g)'}
            </T>
            <T variant="small">The speed depends on the outlet, not on the crest. The crest decides only whether the siphon can run at all.</T>
            <T variant="small">At sea level water cannot be lifted more than about 10 m, even at rest. Moving water has less room still. A loss after the crest slows the water and so raises the pressure at the top. A loss before the crest gives no such help.</T>
            <T variant="caption" tone="faint">
              Steady flow, a large tank whose level stays the same, one bore all along and an outlet in open air. The pipe must be full of liquid at the start. Real siphons stop earlier than the limit, because dissolved air comes out at low pressure, so designers keep the crest pressure well above the vapour pressure.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="siphon" />
      </Stack>
    </Screen>
  );
}
