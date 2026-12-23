import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseFault, showPlate, solveFault, type FaultResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Power station', base: '100', parts: 'gen 100 11 20\ntr 100 11/132 10\nline 17.424' },
  { label: 'Town substation', base: '100', parts: 'grid 2000 132\ntr 50 132/33 12 x2\nline 3\ntr 10 33/11 8' },
  { label: 'Factory', base: '1', parts: 'grid 250 11\ntr 1 11/0.415 5' },
  { label: 'Two generators', base: '50', parts: 'gen 25 11 15 x2\ntr 50 11/33 8' },
];

/** One-line diagram from top to bottom. The bar beside each busbar shows its fault level. */
function OneLine({ r, width }: { r: FaultResult; width: number }) {
  const { c } = useTheme();
  const step = 74;
  const x = 64;
  const top = Math.max(...r.buses.map((b) => b.mva));
  const barX = 124;
  const room = Math.max(40, width - barX - 8);
  const end = r.buses.length - 1;
  return (
    <Svg width={width} height={r.buses.length * step + 34}>
      {r.buses.map((b, i) => {
        const p = r.input.parts[i]!;
        const y = i * step + 4;
        const bus = y + step - 8;
        const w = Math.max(2, (b.mva / top) * room);
        return (
          <G key={i}>
            <Line x1={x} y1={y + (i === 0 ? 20 : -4)} x2={x} y2={bus} stroke={c.textMuted} strokeWidth={2} />
            {p.kind === 'gen' ? <Circle cx={x} cy={y + 20} r={15} fill={c.card} stroke={c.text} strokeWidth={2} /> : null}
            {p.kind === 'gen' ? <Path d={`M${x - 8},${y + 20}q4,-9 8,0t8,0`} fill="none" stroke={c.text} strokeWidth={2} /> : null}
            {p.kind === 'grid' ? <Rect x={x - 15} y={y + 5} width={30} height={30} fill={c.card} stroke={c.text} strokeWidth={2} /> : null}
            {p.kind === 'grid' ? <Path d={`M${x - 15},${y + 5}l30,30m0,-30l-30,30`} stroke={c.text} strokeWidth={1.5} /> : null}
            {p.kind === 'tr' ? <Circle cx={x} cy={y + 22} r={11} fill={c.card} stroke={c.text} strokeWidth={2} /> : null}
            {p.kind === 'tr' ? <Circle cx={x} cy={y + 37} r={11} fill="none" stroke={c.text} strokeWidth={2} /> : null}
            {p.kind === 'line' ? <Rect x={x - 6} y={y + 12} width={12} height={34} fill={c.card} stroke={c.text} strokeWidth={2} /> : null}
            {p.count > 1 ? (
              <SvgText x={x - 20} y={y + 28} textAnchor="end" fontSize={12} fontWeight="700" fill={c.text}>
                {`${p.count} ×`}
              </SvgText>
            ) : null}
            <SvgText x={barX} y={y + 22} fontSize={12} fill={c.text}>
              {b.name}
            </SvgText>
            <SvgText x={barX} y={y + 38} fontSize={12} fill={c.text}>
              {`${showPlate(b.x)} pu`}
            </SvgText>
            <Rect x={barX} y={bus - 9} width={w} height={18} rx={3} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1} />
            <SvgText x={barX + 6} y={bus + 4} fontSize={12} fontWeight="700" fill={c.text}>
              {`${showPlate(b.mva)} MVA`}
            </SvgText>
            <Line x1={x - 34} y1={bus} x2={x + 34} y2={bus} stroke={c.accent} strokeWidth={5} />
            <SvgText x={x - 5} y={bus - 6} textAnchor="end" fontSize={11} fill={c.text}>
              {`${showPlate(b.kv)} kV`}
            </SvgText>
            {i === end ? <Path d={`M${x + 4},${bus + 3}l-9,12h9l-5,12`} fill="none" stroke={c.danger} strokeWidth={3} /> : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function FaultLevelLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseFault(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FaultResult>(() => solveFault(parseFault(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFault(parsed.values));
  const r = last;

  return (
    <Screen title="Fault level" subtitle="How large a short-circuit current can get, by the per-unit method." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`fl-example-${i}`} />
              ))}
            </Row>
            <Input label="Base (MVA)" value={f.base} onChangeText={(v) => setF({ ...f, base: v })} keyboardType="numbers-and-punctuation" testID="fl-base" />
            <Input label="Parts, from the source to the fault" value={f.parts} onChangeText={(v) => setF({ ...f, parts: v })} multiline autoCapitalize="none" autoCorrect={false} testID="fl-parts" />
            <T variant="caption" tone="faint">
              gen MVA kV %X · grid fault-MVA kV · tr MVA kV/kV %X · line ohms. Add x2 for two equal parts side by side.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`One-line diagram. ${r.buses.map((b) => `After ${b.name.toLowerCase()}: ${showPlate(b.kv)} kilovolts, fault level ${showPlate(b.mva)} megavolt-amperes`).join('. ')}.`}
            >
              <OneLine r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="busbar" />
              <LegendItem color={c.secondary} mark="▬" label="fault level there" />
              <LegendItem color={c.danger} mark="ϟ" label="fault" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">If the fault were at another busbar</T>
            <MonoTable label="Voltage, reactance, fault level and fault current at every busbar" testID="fl-table" header={['after', 'kV', 'X pu', 'MVA', 'kA']} rows={r.buses.map((b) => [b.name, showPlate(b.kv), showPlate(b.total), showPlate(b.mva), showPlate(b.ka)])} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="fl-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'X new = X old × S base ÷ S rated\nX pu = X Ω × S base ÷ kV²\nfault MVA = S base ÷ X pu\nI fault = fault MVA ÷ (√3 kV)'}
            </T>
            <T variant="small">In per unit a transformer has the same reactance seen from either side, so nothing has to be moved across it.</T>
            <T variant="small">The base is free to choose. Change it above: every per-unit value changes, but the fault current stays the same.</T>
            <T variant="small">Every part on the way lowers the fault level. A circuit breaker must be able to break the current at its own busbar.</T>
            <T variant="caption" tone="faint">
              Only a balanced three-phase fault with no resistance in it, at normal voltage before the fault. Resistance, load current and motors that feed the fault for a moment are left out, and the first peak is higher because of the d.c. part. Real protection must be designed by a qualified engineer.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="faultlevel" />
      </Stack>
    </Screen>
  );
}
