import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { millmanShow, parseMillman, solveMillman, type MillmanResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two batteries and a load', branches: '12/2, 6/3, 0/6' },
  { label: 'Equal batteries share', branches: '12/1, 12/1, 0/5' },
  { label: 'Weaker battery is charged', branches: '12/0.5, 10/0.5, 0/20' },
  { label: 'Reversed source, idle branch', branches: '10/5, -5/10, 0/10, 20/4' },
];

/** The branches side by side between the two bus lines, with the current in each. */
function Circuit({ r, width }: { r: MillmanResult; width: number }) {
  const { c } = useTheme();
  const n = r.branches.length;
  const left = 10;
  const right = width - 10;
  const colW = (right - left) / n;
  const top = 34;
  const bottom = 172;
  const font = colW < 60 ? 9 : 11;
  return (
    <Svg width={width} height={bottom + 70}>
      <Line x1={left} y1={top} x2={right} y2={top} stroke={c.text} strokeWidth={2.5} />
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.text} strokeWidth={2.5} />
      <SvgText x={left} y={top - 10} fontSize={12} fontWeight="700" fill={c.text}>
        {`Top bus: V = ${millmanShow(r.voltage)} V above the bottom bus`}
      </SvgText>
      {r.branches.map((b, i) => {
        const x = left + colW * (i + 0.5);
        const colour = b.current > 0 ? c.accent : b.current < 0 ? c.secondary : c.textMuted;
        const up = b.current > 0;
        const ay = top + 22;
        return (
          <G key={i}>
            <Line x1={x} y1={top} x2={x} y2={b.emf === 0 ? 96 : 70} stroke={c.text} strokeWidth={1.5} />
            {b.emf === 0 ? null : (
              <G>
                <Circle cx={x} cy={84} r={14} fill={c.accent} fillOpacity={0.12} stroke={c.text} strokeWidth={1.5} />
                <SvgText x={x} y={81} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {b.emf > 0 ? '+' : '−'}
                </SvgText>
                <SvgText x={x} y={93} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {b.emf > 0 ? '−' : '+'}
                </SvgText>
                <Line x1={x} y1={98} x2={x} y2={112} stroke={c.text} strokeWidth={1.5} />
              </G>
            )}
            <Rect x={x - 8} y={b.emf === 0 ? 96 : 112} width={16} height={b.emf === 0 ? 60 : 44} rx={3} fill={c.secondary} fillOpacity={0.15} stroke={c.text} strokeWidth={1.5} />
            <Line x1={x} y1={156} x2={x} y2={bottom} stroke={c.text} strokeWidth={1.5} />
            {b.current === 0 ? null : (
              <Path d={up ? `M ${x + 12} ${ay + 12} L ${x + 12} ${ay - 6} M ${x + 7} ${ay} L ${x + 12} ${ay - 7} L ${x + 17} ${ay}` : `M ${x + 12} ${ay - 7} L ${x + 12} ${ay + 11} M ${x + 7} ${ay + 5} L ${x + 12} ${ay + 12} L ${x + 17} ${ay + 5}`} stroke={colour} strokeWidth={2} fill="none" />
            )}
            <SvgText x={x} y={bottom + 16} fontSize={font} textAnchor="middle" fill={c.textMuted}>
              {`Branch ${i + 1}`}
            </SvgText>
            <SvgText x={x} y={bottom + 31} fontSize={font} textAnchor="middle" fill={c.text}>
              {b.emf === 0 ? 'resistor' : `${millmanShow(b.emf)} V`}
            </SvgText>
            <SvgText x={x} y={bottom + 45} fontSize={font} textAnchor="middle" fill={c.text}>
              {`${millmanShow(b.resistance)} Ω`}
            </SvgText>
            <SvgText x={x} y={bottom + 61} fontSize={font} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`${millmanShow(Math.abs(b.current))} A${b.current > 0 ? ' ↑' : b.current < 0 ? ' ↓' : ''}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function MillmanLab() {
  const { c } = useTheme();
  const [branches, setBranches] = useState(EXAMPLES[0]!.branches);
  const [width, setWidth] = useState(320);
  const parsed = parseMillman(branches);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MillmanResult>(() => solveMillman(parseMillman(EXAMPLES[0]!.branches).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMillman(parsed.values));
  const r = last;

  return (
    <Screen title="Parallel sources: Millman’s theorem" subtitle="One formula for the voltage shared by batteries and resistors in parallel" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={branches === e.branches} onPress={() => setBranches(e.branches)} testID={`mm-example-${i}`} />
              ))}
            </Row>
            <Input label="Branches as EMF (V) / resistance (Ω), separated by commas; EMF 0 for a plain resistor" value={branches} onChangeText={setBranches} testID="mm-branches" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The circuit</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.branches.length} branches joined between a top bus at ${millmanShow(r.voltage)} volts and a bottom bus at 0 volts. ${r.branches.map((b, i) => `Branch ${i + 1} ${b.role}`).join('. ')}.`}
            >
              <Circuit r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="↑" label="Feeds current into the top bus" />
              <LegendItem color={c.secondary} mark="↓" label="Takes current from the top bus" />
              <LegendItem color={c.text} mark="○" label="EMF, + and − as drawn" />
              <LegendItem color={c.text} mark="▯" label="Resistance of the branch" />
            </Row>
            <T variant="caption" tone="muted">
              A positive EMF has its + terminal on the top bus. The arrows show which way the current really flows in each branch.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`mm-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Branch by branch</T>
            {r.branches.map((b, i) => (
              <T key={i} variant="small" testID={`mm-branch-${i}`}>
                {b.line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'V = (E₁/R₁ + E₂/R₂ + …) ÷ (1/R₁ + 1/R₂ + …)\nI = (E − V)/R for each branch,  ΣI = 0\nEquivalent source: V behind 1/ΣG'}
            </T>
            <T variant="small">{'Millman’s theorem is nodal analysis with a single unknown node: every branch is turned into a current source E/R beside its conductance 1/R, the currents and the conductances are added, and one division gives the shared voltage. A plain resistor is a branch with E = 0; it adds to the bottom of the fraction only.'}</T>
            <T variant="small">{'If the shared voltage is higher than a battery’s own EMF, current is pushed backwards through that battery and it is charged instead of helping. That is why batteries or generators run in parallel should have nearly equal EMFs. The EMF powers always add up to the heat in the resistances.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: 2 to 6 branches, each one EMF in series with one resistance above 0 and up to 10000 Ω, EMFs between −500 and 500 V, steady DC only. A branch with no resistance (an ideal source) or a current-source branch is not handled, and neither are AC phasors, although the same formula works with impedances. Values are shown to 4 significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="millman" />
      </Stack>
    </Screen>
  );
}
