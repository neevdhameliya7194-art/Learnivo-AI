import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { drePercent, parseDre, sig4, solveDre, type DreResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  steps: string;
  field: string;
  kloc: string;
}

const EXAMPLES: Example[] = [
  { label: 'Five filters, 20 KLOC', steps: 'Requirements review 12\nDesign review 18\nCode inspection 30\nUnit test 25\nSystem test 15', field: '10', kloc: '20' },
  { label: 'Testing only', steps: 'Unit test 40\nSystem test 35', field: '25', kloc: '8' },
  { label: 'Strong inspections', steps: 'Design inspection 45\nCode inspection 60\nTesting 12', field: '3', kloc: '15' },
];

/** One bar per removal step plus the defects that escaped to users, each labelled with its DRE. */
function Bars({ r, width }: { r: DreResult; width: number }) {
  const { c } = useTheme();
  const rowH = 38;
  const top = 6;
  const left = 8;
  const plotW = Math.max(80, width - left - 12);
  const n = r.rows.length + 1;
  const h = top + n * rowH + 4;
  const max = Math.max(1, r.input.field, ...r.rows.map((x) => x.found));
  const barW = (v: number) => Math.max(v > 0 ? 2 : 0, (v / max) * plotW);
  return (
    <Svg width={width} height={h}>
      <G>
        {r.rows.map((row, i) => {
          const y = top + i * rowH;
          const weak = r.weakest === i;
          return (
            <G key={row.name}>
              <SvgText x={left} y={y + 11} fontSize={11} fontWeight={weak ? 'bold' : 'normal'} fill={c.text}>
                {`${row.name}: ${row.found} found, DRE ${row.dre === null ? '—' : drePercent(row.dre)}${weak ? ' (weakest)' : ''}`}
              </SvgText>
              <Rect x={left} y={y + 16} width={barW(row.found)} height={14} rx={3} fill={weak ? c.warning : c.accent} fillOpacity={0.35} stroke={weak ? c.warning : c.accent} strokeWidth={1.5} />
            </G>
          );
        })}
        <Line x1={left} y1={top + r.rows.length * rowH - 2} x2={left + plotW} y2={top + r.rows.length * rowH - 2} stroke={c.text} strokeOpacity={0.4} strokeDasharray="4 4" />
        <SvgText x={left} y={top + r.rows.length * rowH + 11} fontSize={11} fontWeight="bold" fill={c.text}>
          {`After release: ${r.input.field} escaped to users`}
        </SvgText>
        <Rect x={left} y={top + r.rows.length * rowH + 16} width={barW(r.input.field)} height={14} rx={3} fill={c.danger} fillOpacity={0.35} stroke={c.danger} strokeWidth={1.5} />
      </G>
    </Svg>
  );
}

export default function DreLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [steps, setSteps] = useState(e0.steps);
  const [field, setField] = useState(e0.field);
  const [kloc, setKloc] = useState(e0.kloc);
  const [width, setWidth] = useState(320);
  const parsed = parseDre(steps, field, kloc);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DreResult>(() => solveDre(parseDre(e0.steps, e0.field, e0.kloc).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDre(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setSteps(e.steps);
    setField(e.field);
    setKloc(e.kloc);
  };

  return (
    <Screen title="Defect removal efficiency" subtitle="How well reviews and tests filter out defects before users see them: overall DRE, the DRE of each step and defect density." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={steps === e.steps && field === e.field && kloc === e.kloc} onPress={() => apply(e)} testID={`dre-example-${i}`} />
              ))}
            </Row>
            <Input label="Review and test steps in order, with defects found in each (one per line)" value={steps} onChangeText={setSteps} multiline numberOfLines={5} autoCorrect={false} style={{ minHeight: 120 }} testID="dre-steps" />
            <Input label="Defects found by users after release" value={field} onChangeText={setField} keyboardType="number-pad" testID="dre-field" />
            <Input label="Size (KLOC, thousands of lines of code)" value={kloc} onChangeText={setKloc} keyboardType="decimal-pad" testID="dre-kloc" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dre-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dre-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="dre-steps-out">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Defects caught by each filter</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.rows.map((x) => `${x.name} found ${x.found}, DRE ${x.dre === null ? 'undefined' : drePercent(x.dre)}`).join('; ')}; ${r.input.field} escaped to users.`}
            >
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Defects removed in a step" />
              <LegendItem color={c.warning} mark="■" label="Step with the lowest DRE" />
              <LegendItem color={c.danger} mark="■" label="Escaped to users" />
            </Row>
            <T variant="small" testID="dre-density">
              {`Defect density ${sig4(r.density)} per KLOC in all; ${sig4(r.deliveredDensity)} per KLOC reached users.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Overall DRE = E / (E + D): defects removed before release over all defects. 1 (100%) is ideal; every defect users find pulls it down.'}</T>
            <T variant="small">{'Each review or test is a filter. Its DRE = E_i / (E_i + E_(i+1)) treats what the next step finds as defects it let through.'}</T>
            <T variant="small">{'A defect fixed in the step that made it is far cheaper than one found in system test or by a user, so early reviews pay off.'}</T>
            <T variant="caption" tone="faint">
              {'The step formula assumes everything the next step finds escaped from this one; with records of where each defect was introduced, phase containment is measured exactly. D only counts defects found so far, so DRE can fall as users find more.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dre" />
      </Stack>
    </Screen>
  );
}
