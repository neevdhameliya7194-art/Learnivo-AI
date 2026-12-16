import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { MAGCIRCUIT_LIMITS, parseMagCircuit, showMagCircuit, solveMagCircuit, type MagCircuitResult, type MagMode } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; parts: string; turns: string; mode: MagMode; value: string }[] = [
  { label: 'Iron ring, 1 mm gap', parts: 'iron 40 5 1000\ngap 0.1 5 1', turns: '500', mode: 'flux', value: '0.5' },
  { label: 'Two steels and a gap', parts: 'cast 30 4 800\nsilicon 20 6 2000\ngap 0.05 4 1', turns: '200', mode: 'current', value: '1.5' },
  { label: 'Toroid, no gap', parts: 'core 50 4 800', turns: '400', mode: 'current', value: '0.5' },
];

/** The core as a loop with the coil on the left limb, the gap (if any) on the right, and the flux path. */
function Core({ r, width }: { r: MagCircuitResult; width: number }) {
  const { c } = useTheme();
  const x0 = 70;
  const x1 = Math.max(x0 + 120, width - 70);
  const y0 = 18;
  const y1 = 146;
  const cy = (y0 + y1) / 2;
  const gapPart = r.parts.find((p) => p.mur === 1);
  const g = gapPart ? 12 : 0;
  const loop = gapPart
    ? `M${x1},${cy + g / 2} L${x1},${y1} L${x0},${y1} L${x0},${y0} L${x1},${y0} L${x1},${cy - g / 2}`
    : `M${x0},${y0} L${x1},${y0} L${x1},${y1} L${x0},${y1} Z`;
  const turns = [0, 1, 2, 3, 4, 5];
  return (
    <Svg width={width} height={y1 + 26}>
      <Path d={loop} fill="none" stroke={c.text} strokeOpacity={0.35} strokeWidth={16} strokeLinecap="butt" strokeLinejoin="miter" />
      <Rect x={x0 + 14} y={y0 + 14} width={x1 - x0 - 28} height={y1 - y0 - 28} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
      <Path d={`M${(x0 + x1) / 2 - 6},${y0 + 8} L${(x0 + x1) / 2 + 6},${y0 + 14} L${(x0 + x1) / 2 - 6},${y0 + 20}`} fill="none" stroke={c.secondary} strokeWidth={2} />
      <SvgText x={(x0 + x1) / 2} y={cy + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`Φ = ${showMagCircuit(r.flux * 1000)} mWb`}
      </SvgText>
      <G>
        {turns.map((t) => (
          <Line key={t} x1={x0 - 12} y1={cy - 30 + t * 12} x2={x0 + 12} y2={cy - 36 + t * 12} stroke={c.accent} strokeWidth={3} />
        ))}
        <Line x1={x0 - 12} y1={cy - 30} x2={x0 - 40} y2={cy - 30} stroke={c.accent} strokeWidth={2} />
        <Line x1={x0 - 12} y1={cy + 30} x2={x0 - 40} y2={cy + 30} stroke={c.accent} strokeWidth={2} />
        <SvgText x={x0 - 42} y={cy - 4} fontSize={10} textAnchor="middle" fill={c.text}>
          {`N = ${r.input.turns}`}
        </SvgText>
        <SvgText x={x0 - 42} y={cy + 10} fontSize={10} textAnchor="middle" fill={c.text}>
          {`I = ${showMagCircuit(r.current)} A`}
        </SvgText>
      </G>
      {gapPart ? (
        <G>
          <Line x1={x1 + 12} y1={cy - g / 2} x2={x1 + 12} y2={cy + g / 2} stroke={c.warning} strokeWidth={2} />
          <SvgText x={x1 + 16} y={cy + 4} fontSize={10} fill={c.text}>
            {`${gapPart.name} ${showMagCircuit(gapPart.l * 10)} mm`}
          </SvgText>
        </G>
      ) : null}
      <SvgText x={width / 2} y={y1 + 20} fontSize={10} textAnchor="middle" fill={c.text}>
        {`MMF ${showMagCircuit(r.mmf)} A·t   ΣS ${showMagCircuit(r.rel)} A·t/Wb   L ${showMagCircuit(r.inductance * 1000)} mH`}
      </SvgText>
    </Svg>
  );
}

/** Each part's share of the MMF, like voltage drops across resistors in series. */
function Drops({ r, width }: { r: MagCircuitResult; width: number }) {
  const { c } = useTheme();
  const colors = [c.accent, c.secondary, c.warning, c.success, c.danger];
  const left = 76;
  const room = Math.max(60, width - left - 120);
  const rowH = 28;
  return (
    <Svg width={width} height={r.parts.length * rowH + 6}>
      {r.parts.map((p, i) => {
        const col = colors[i % colors.length]!;
        const w = Math.max(2, p.share * room);
        const y = 4 + i * rowH;
        return (
          <G key={p.name}>
            <SvgText x={left - 6} y={y + 15} fontSize={11} textAnchor="end" fill={c.text}>
              {p.name}
            </SvgText>
            <Rect x={left} y={y} width={w} height={20} rx={3} fill={col} fillOpacity={0.3} stroke={col} strokeWidth={1.5} />
            <SvgText x={left + w + 6} y={y + 15} fontSize={10} fill={c.text}>
              {`${showMagCircuit(p.mmf)} A·t (${showMagCircuit(p.share * 100)}%)`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function MagCircuitLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [parts, setParts] = useState(e0.parts);
  const [turns, setTurns] = useState(e0.turns);
  const [mode, setMode] = useState<MagMode>(e0.mode);
  const [value, setValue] = useState(e0.value);
  const [width, setWidth] = useState(320);
  const parsed = parseMagCircuit(parts, turns, mode, value);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MagCircuitResult>(() => solveMagCircuit(parseMagCircuit(e0.parts, e0.turns, e0.mode, e0.value).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMagCircuit(parsed.values));
  const r = last;

  return (
    <Screen title="Magnetic circuits" subtitle="Reluctance in series, MMF = flux × reluctance, and the current a coil needs for a wanted flux." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={parts === e.parts && turns === e.turns && mode === e.mode && value === e.value}
                  onPress={() => {
                    setParts(e.parts);
                    setTurns(e.turns);
                    setMode(e.mode);
                    setValue(e.value);
                  }}
                  testID={`mc-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="Parts in series, one per line: name, length (cm), area (cm²), μr"
              value={parts}
              onChangeText={setParts}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              testID="mc-parts"
            />
            <Row wrap gap={space.xs}>
              <Chip label="Find the current" selected={mode === 'flux'} onPress={() => setMode('flux')} testID="mc-mode-flux" />
              <Chip label="Find the flux" selected={mode === 'current'} onPress={() => setMode('current')} testID="mc-mode-current" />
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Turns N" value={turns} onChangeText={setTurns} keyboardType="number-pad" testID="mc-turns" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label={mode === 'flux' ? 'Wanted flux Φ (mWb)' : 'Coil current I (A)'} value={value} onChangeText={setValue} keyboardType="decimal-pad" testID="mc-value" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="mc-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The core</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Core with a coil of ${r.input.turns} turns carrying ${showMagCircuit(r.current)} amperes and a flux of ${showMagCircuit(r.flux * 1000)} milliwebers. ${r.parts.map((p) => `${p.name}: ${showMagCircuit(p.mmf)} ampere-turns, ${showMagCircuit(p.share * 100)} percent`).join('. ')}.`}
            >
              <Core r={r} width={width} />
              <T variant="smallStrong">MMF drop in each part</T>
              <Drops r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="╱" label="Coil" />
              <LegendItem color={c.secondary} mark="┄" label="Flux path" />
              <LegendItem color={c.warning} mark="┃" label="Air gap" />
            </Row>
            <T variant="caption" tone="faint">
              The core is drawn to show the layout, not to scale. A short gap can take most of the MMF because μr of air is 1.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Reluctance S = l ÷ (μ₀ μr A), with μ₀ = 4π×10⁻⁷ H/m. Parts in series add, like resistors: MMF = N I = Φ × ΣS, the magnetic Ohm\'s law.'}</T>
            <T variant="small">{'The flux is the same in every series part, so B = Φ ÷ A changes with the area, and H = B ÷ (μ₀ μr). Ampère\'s law: Σ H·l around the loop = N I.'}</T>
            <T variant="small">{'Inductance L = N² ÷ ΣS: an air gap lowers L but keeps it steady, which is why chokes have gaps.'}</T>
            <T variant="caption" tone="faint">
              {`Lengths in cm, areas in cm², flux in mWb. Linear materials (μr constant, so no B–H curve or saturation), no fringing at the gap and no leakage flux. Up to ${MAGCIRCUIT_LIMITS.maxParts} parts in series; parallel paths (shell-type cores) are not covered.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="magcircuit" />
      </Stack>
    </Screen>
  );
}
