import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { FAULTLOC_EXAMPLES, FAULTLOC_FORMULAS, fmtFaultLoc, parseFaultLoc, solveFaultLoc, type FaultLocFields, type FaultLocResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const LEFT = 48;
const CELL = 26;
const ROW = 28;
const BAR = 90;

/** One row for each line, one column for each test, and the suspicion as a bar. */
function Spectrum({ r }: { r: FaultLocResult }) {
  const { c } = useTheme();
  const { tests, bug } = r.input;
  const bars = LEFT + tests.length * CELL + 12;
  const width = bars + BAR + 46;
  const height = 30 + r.lines.length * ROW;
  return (
    <Svg width={width} height={height}>
      <G>
        {tests.map((q, i) => (
          <G key={i}>
            <Rect x={LEFT + i * CELL + 1} y={2} width={CELL - 2} height={height - 4} rx={5} fill={q.failed ? c.danger : c.secondary} fillOpacity={0.14} />
            <SvgText x={LEFT + (i + 0.5) * CELL} y={19} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {q.failed ? '✕' : '✓'}
            </SvgText>
          </G>
        ))}
        {r.lines.map((q, i) => {
          const y = 28 + i * ROW;
          return (
            <G key={q.line}>
              <SvgText x={LEFT - 8} y={y + 18} fontSize={13} fontWeight={q.line === bug ? '700' : '400'} textAnchor="end" fill={c.text}>
                {q.line === bug ? `bug ${q.line}` : String(q.line)}
              </SvgText>
              {tests.map((w, k) => (w.ran.includes(q.line) ? <Circle key={k} cx={LEFT + (k + 0.5) * CELL} cy={y + 13} r={5} fill={c.text} /> : null))}
              <Rect x={bars} y={y + 4} width={BAR} height={ROW - 10} rx={4} fill={c.textMuted} fillOpacity={0.15} />
              <Rect x={bars} y={y + 4} width={BAR * q.score} height={ROW - 10} rx={4} fill={q.place === 1 ? c.warning : c.accent} />
              <SvgText x={bars + BAR + 6} y={y + 18} fontSize={12} fill={c.text}>
                {fmtFaultLoc(q.score)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = FAULTLOC_EXAMPLES[0]!.fields;

export default function FaultLocLab() {
  const { c } = useTheme();
  const [t, setT] = useState<FaultLocFields>(START);
  const parsed = parseFaultLoc(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FaultLocResult>(() => solveFaultLoc(parseFaultLoc(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFaultLoc(parsed.values));
  const r = last;

  return (
    <Screen title="Fault localisation" subtitle="Which lines ran in the tests that failed, and not in the tests that passed? Those are the suspects." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FAULTLOC_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`flo-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {FAULTLOC_FORMULAS.map((q) => (
                <Chip key={q.id} label={q.label} selected={t.formula === q.id} onPress={() => setT({ ...t, formula: q.id })} testID={`flo-${q.id}`} />
              ))}
            </Row>
            <Input label="Tests: pass or fail, then the lines that ran" value={t.tests} onChangeText={(tests) => setT({ ...t, tests })} multiline numberOfLines={6} autoCorrect={false} autoCapitalize="none" testID="flo-tests" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Lines in all" value={t.lines} onChangeText={(lines) => setT({ ...t, lines })} keyboardType="number-pad" testID="flo-lines" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Line with the bug" value={t.bug} onChangeText={(bug) => setT({ ...t, bug })} keyboardType="number-pad" testID="flo-bug" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="flo-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="flo-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What ran in which test</T>
            <ScrollView horizontal tabIndex={0} role="group" accessibilityLabel={`${r.lines.length} lines and ${r.input.tests.length} tests. ${r.answer} Scroll sideways if it is wider than the screen.`}>
              <Spectrum r={r} />
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.text} mark="●" label="the test ran this line" />
              <LegendItem color={c.warning} mark="■" label="highest suspicion" />
              <LegendItem color={c.accent} mark="■" label="other lines" />
            </Row>
            <T variant="small">✕ marks a failed test, ✓ a passed one. You would not know the bug beforehand; it is marked here to see how well the ranking works.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The ranking</T>
            <MonoTable label="Lines from most to least suspicious" header={['place', 'line', 'failed', 'passed', 'score']} rows={[...r.lines].sort((a, b) => a.place - b.place || a.line - b.line).map((q) => [String(q.place), String(q.line), `${q.ef}/${r.failed}`, `${q.ep}/${r.passed}`, fmtFaultLoc(q.score)])} testID="flo-table" />
            <T variant="smallStrong">Lines to read before the bug is found</T>
            <MonoTable label="Lines to read with each formula" header={['formula', 'score of bug', 'lines read']} rows={r.compare.map((q) => [q.label, fmtFaultLoc(q.score), q.best === q.worst ? String(q.best) : `${q.best}–${q.worst}`])} testID="flo-compare" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"Tarantula = (ef/F) / (ef/F + ep/P)\nOchiai = ef / √(F · (ef + ep))\nJaccard = ef / (F + ep)"}
            </T>
            <T variant="small">{"ef and ep count the failed and the passed tests that ran a line. F and P are all failed and all passed tests."}</T>
            <T variant="small">{"A line that ran only in failed tests is suspicious. A line that ran in every test tells you little."}</T>
            <T variant="small">{"Tarantula gives the full score to any line that only failures ran, even if it ran in just one of them. Ochiai and Jaccard also ask how many of the failures the line explains."}</T>
            <T variant="small">{"Lines that always run together get the same score. Only a new test that runs one of them without the other can separate them."}</T>
            <T variant="caption" tone="faint">
              {"One bug, and it ran in every failed test. A high score is a reason to look, not a proof: a wrong value is often made in one line and noticed in another. A bug that is a missing line has no line to point at."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="faultloc" />
      </Stack>
    </Screen>
  );
}
