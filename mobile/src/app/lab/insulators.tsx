import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Ellipse, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseInsulator, showPlate, solveInsulator, type InsulatorResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '33 kV, 3 discs', discs: '3', line: '33', k: '0.11', g: '0', limit: '11' },
  { label: '132 kV, 9 discs', discs: '9', line: '132', k: '0.1', g: '0', limit: '18' },
  { label: 'With guard ring', discs: '9', line: '132', k: '0.1', g: '0.05', limit: '18' },
  { label: 'No leakage', discs: '4', line: '66', k: '0', g: '0', limit: '11' },
];

/** The string hanging from the tower arm, with a bar for the voltage on each disc. */
function StringDrawing({ r, width }: { r: InsulatorResult; width: number }) {
  const { c } = useTheme();
  const { discs, limit, g } = r.input;
  const [cx, top, rowH] = [62, 30, 34];
  const bottom = top + discs * rowH;
  const left = 128;
  const most = Math.max(limit, ...r.volts) * 1.05;
  const X = (v: number) => left + (v / most) * (width - left - 52);
  return (
    <Svg width={width} height={bottom + 40}>
      <Rect x={14} y={6} width={96} height={9} rx={2} fill={c.textMuted} />
      <SvgText x={left} y={15} fontSize={11} fill={c.text}>
        tower arm, 0 kV
      </SvgText>
      <Line x1={cx} y1={15} x2={cx} y2={bottom + 12} stroke={c.textMuted} strokeWidth={3} />
      {r.volts.map((v, i) => {
        const y = top + i * rowH + rowH / 2;
        const over = v > limit * (1 + 1e-9);
        const colour = over ? c.danger : c.accent;
        return (
          <G key={i}>
            <Path d={`M${cx - 30},${y + 5}Q${cx},${y - 20} ${cx + 30},${y + 5}Z`} fill={colour} fillOpacity={0.25} stroke={colour} strokeWidth={2} />
            <Rect x={left} y={y - 9} width={Math.max(1, X(v) - left)} height={16} rx={3} fill={colour} />
            <SvgText x={width - 4} y={y + 4} fontSize={12} textAnchor="end" fontWeight={i === r.worst ? '700' : '400'} fill={c.text}>
              {showPlate(Number(v.toPrecision(3)))}
            </SvgText>
          </G>
        );
      })}
      <Line x1={X(limit)} y1={top - 4} x2={X(limit)} y2={bottom + 2} stroke={c.text} strokeWidth={1.5} strokeDasharray="4 4" />
      {g > 0 ? <Ellipse cx={cx} cy={bottom} rx={46} ry={9} stroke={c.warning} strokeWidth={3} fill="none" /> : null}
      <Rect x={14} y={bottom + 12} width={96} height={7} rx={3} fill={c.secondary} />
      <SvgText x={left} y={bottom + 20} fontSize={11} fill={c.text}>
        {`line, ${showPlate(r.phase)} kV to the tower`}
      </SvgText>
    </Svg>
  );
}

export default function InsulatorsLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseInsulator(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<InsulatorResult>(() => solveInsulator(parseInsulator(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInsulator(parsed.values));
  const r = last;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`is-${key}`} />
    </View>
  );

  return (
    <Screen title="Insulator string" subtitle="Why the disc next to a high-voltage line works harder than all the others." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`is-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('line', 'Line voltage (kV)')}
              {field('discs', 'Discs')}
            </Row>
            <Row gap={space.sm}>
              {field('k', 'Pin to tower ÷ disc')}
              {field('g', 'Pin to ring ÷ disc')}
            </Row>
            {field('limit', 'Limit of one disc (kV)')}
            <T variant="caption" tone="faint">
              The two ratios compare the small stray capacitance at every pin with the capacitance of one disc.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="is-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="is-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`String of ${r.input.discs} discs. Voltages from the tower down to the line: ${r.volts.map((v) => showPlate(Number(v.toPrecision(3)))).join(', ')} kV. The limit of one disc is ${showPlate(r.input.limit)} kV.`}
            >
              <StringDrawing r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="kV" label="voltage on the disc" />
              <LegendItem color={c.danger} mark="!" label="above the limit" />
              <LegendItem color={c.textMuted} mark="¦" label="limit" />
              {r.input.g > 0 ? <LegendItem color={c.warning} mark="○" label="guard ring" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="is-working">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'V2 = V1 (1 + K)\nV3 = V1 (1 + 3K + K²)\nefficiency = V ÷ (n × V next to the line)'}
            </T>
            <T variant="small">Twice as many discs do not carry twice the voltage: the longer the string, the lower its efficiency.</T>
            <T variant="small">Three cures: longer cross-arms make K smaller, graded discs have more capacitance near the line, and a guard ring feeds the pins from the line side.</T>
            <T variant="caption" tone="faint">
              Dry, clean discs that are all alike, and the same stray capacitance at every pin. A real ring helps the nearest pins most. Leakage over wet or dirty surfaces changes the shares. The formulas for V2 and V3 are for a string without a ring.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="insulators" />
      </Stack>
    </Screen>
  );
}
