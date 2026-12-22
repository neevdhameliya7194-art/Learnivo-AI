import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseFaultTree, showFaultTree, solveFaultTree, type FaultTreeResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Website down', gates: 'Down = Power | Servers | Bug; Power = Mains & UPS; Servers = S1 & S2', events: 'Mains 0.02, UPS 0.05, S1 0.03, S2 0.03, Bug 0.001' },
  { label: 'Shared cause', gates: 'Fail = Left & Right; Left = Pump1 | Cooling; Right = Pump2 | Cooling', events: 'Pump1 0.05, Pump2 0.05, Cooling 0.01' },
  { label: 'Two of three sensors', gates: 'Trip = Vote | Logic; Vote = 2 of S1, S2, S3', events: 'S1 0.04, S2 0.04, S3 0.04, Logic 0.0005' },
];
const ROW = 34;

/** The tree as an outline: every gate with its inputs below it, the chosen cut set filled in. */
function Tree({ r, chosen, width }: { r: FaultTreeResult; chosen: string[]; width: number }) {
  const { c } = useTheme();
  const deepest = Math.max(...r.rows.map((x) => x.depth));
  const step = Math.min(24, (width - 210) / Math.max(1, deepest));
  const X = (d: number) => 4 + d * step;
  return (
    <Svg width={width} height={r.rows.length * ROW + 4}>
      {r.rows.map((row, i) => {
        // The line goes up to the gate this row belongs to.
        let up = i - 1;
        while (up >= 0 && r.rows[up]!.depth >= row.depth) up--;
        const y = i * ROW + ROW / 2;
        return up < 0 ? null : (
          <G key={i}>
            <Line x1={X(row.depth) - step / 2} y1={up * ROW + ROW - 4} x2={X(row.depth) - step / 2} y2={y} stroke={c.textMuted} strokeWidth={1.5} />
            <Line x1={X(row.depth) - step / 2} y1={y} x2={X(row.depth)} y2={y} stroke={c.textMuted} strokeWidth={1.5} />
          </G>
        );
      })}
      {r.rows.map((row, i) => {
        const y = i * ROW + ROW / 2;
        const on = row.gate === null && chosen.includes(row.name);
        const colour = row.gate === null ? c.warning : row.gate === 'OR' ? c.accent : c.secondary;
        const wide = row.gate === null ? 20 : row.gate.length * 8 + 10;
        return (
          <G key={i}>
            {row.gate === null ? (
              <Circle cx={X(row.depth) + 10} cy={y} r={9} fill={on ? c.danger : c.card} stroke={on ? c.danger : colour} strokeWidth={2} />
            ) : (
              <>
                <Rect x={X(row.depth)} y={y - 11} width={wide} height={22} rx={5} fill={colour} fillOpacity={0.18} stroke={colour} strokeWidth={1.5} />
                <SvgText x={X(row.depth) + wide / 2} y={y + 4} fontSize={12} fontWeight="700" fill={c.text} textAnchor="middle">
                  {row.gate}
                </SvgText>
              </>
            )}
            <SvgText x={X(row.depth) + wide + 7} y={y + 5} fontSize={14} fontWeight={on || i === 0 ? '700' : '400'} fill={c.text}>
              {row.name}
            </SvgText>
            <SvgText x={width - 3} y={y + 5} fontSize={13} fill={c.text} textAnchor="end">
              {showFaultTree(row.p)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function FaultTreeLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseFaultTree(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FaultTreeResult>(() => solveFaultTree(parseFaultTree(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFaultTree(parsed.values));
  const r = last;
  const s = useStepper(r.cutSets.length, JSON.stringify(r.input));
  const cut = r.cutSets[s.index]!;
  const topName = r.rows[0]!.name;

  return (
    <Screen title="Fault tree analysis" subtitle="Which failures bring the system down, and how likely is it?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.gates === x.gates && f.events === x.events} onPress={() => setF(x)} testID={`ft-example-${i}`} />
              ))}
            </Row>
            <Input label="Gates, the top event first: & for all, | for any, or 2 of A, B, C" value={f.gates} onChangeText={(gates) => setF({ ...f, gates })} multiline autoCorrect={false} autoCapitalize="none" testID="ft-gates" />
            <Input label="Basic events with their chance, 0 to 1" value={f.events} onChangeText={(events) => setF({ ...f, events })} multiline autoCorrect={false} autoCapitalize="none" testID="ft-events" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ft-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ft-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Fault tree. ${r.input.gates.map((g) => `${g.name} needs ${g.kind === 'and' ? 'all' : g.kind === 'or' ? 'any' : g.k} of ${g.inputs.join(', ')}`).join('; ')}. Marked cut set: ${cut.events.join(', ')}.`}
            >
              <Tree r={r} chosen={cut.events} width={width} />
            </View>
            <StepControls s={s} note={`Cut set {${cut.events.join(', ')}}: if ${cut.events.length === 1 ? 'this one happens' : 'all of these happen'}, ${topName} happens. Chance: ${r.cutSets[s.index]!.events.map((e) => showFaultTree(r.input.events.find((x) => x.name === e)!.p)).join(' × ')}${cut.events.length > 1 ? ` = ${showFaultTree(cut.p)}` : ''}.`} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="OR: any input" />
              <LegendItem color={c.secondary} mark="&" label="AND or vote" />
              <LegendItem color={c.warning} mark="○" label="basic event" />
              <LegendItem color={c.danger} mark="●" label="in this cut set" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ft-line">
                {line}
              </T>
            ))}
            <MonoTable label="Every basic event with its effect on the top event" header={['Event', 'Chance', 'Top if it never happens']} rows={r.importance.map((x) => [x.name, showFaultTree(x.p), showFaultTree(x.without)])} testID="ft-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'AND: P = p1 × p2 × …\nOR:  P = 1 − (1 − p1)(1 − p2)…'}
            </T>
            <T variant="small">A cut set is a group of basic events that brings the top event about. It is minimal when no member can be left out. A cut set with one member is a single point of failure.</T>
            <T variant="small">The two formulas hold only when the inputs do not share an event. If the same event feeds two branches, use the cut sets instead, as this page does.</T>
            <T variant="caption" tone="faint">
              Basic events are taken as independent, each with one fixed chance. Repair times, the order of failures and events that make each other more likely are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="faulttree" />
      </Stack>
    </Screen>
  );
}
