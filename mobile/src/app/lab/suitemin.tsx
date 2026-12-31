import { useState } from 'react';
import { ScrollView } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { SUITE_EXAMPLES, parseSuite, solveSuite, suiteMissing, type SuiteResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Tests down the side, requirements across the top. A dot = covered; rows that are kept are tinted. */
function Coverage({ r, kept }: { r: SuiteResult; kept: number[] }) {
  const { c } = useTheme();
  const { requirements, tests } = r.input;
  // Each column is as wide as its name needs.
  const widths = requirements.map((q) => Math.max(28, q.length * 7 + 10));
  const missing = suiteMissing(r.input, kept);
  const left = 20 + Math.max(...tests.map((t) => t.name.length)) * 8 + 28;
  const X = (j: number) => left + widths.slice(0, j).reduce((a, w) => a + w, 0);
  const width = X(requirements.length) + 4;
  return (
    <Svg width={width} height={34 + tests.length * 28}>
      <G>
        {requirements.map((q, j) => (
          <G key={q}>
            {missing.includes(j) ? <Rect x={X(j) + 1} y={2} width={widths[j]! - 2} height={28 + tests.length * 28} rx={4} fill={c.warning} fillOpacity={0.2} stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 3" /> : null}
            <SvgText x={X(j) + widths[j]! / 2} y={20} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {q}
            </SvgText>
          </G>
        ))}
        {tests.map((t, i) => {
          const on = kept.includes(i);
          const y = 32 + i * 28;
          return (
            <G key={t.name}>
              <Rect x={1} y={y} width={width - 3} height={25} rx={5} fill={on ? c.accent : c.card} fillOpacity={on ? 0.16 : 0} stroke={on ? c.accent : c.border} strokeWidth={1.2} />
              <SvgText x={8} y={y + 17} fontSize={12} fontWeight={on ? '700' : '400'} fill={c.text}>
                {t.name}
              </SvgText>
              <SvgText x={left - 6} y={y + 17} fontSize={11} textAnchor="end" fill={c.text}>
                {`${t.minutes}m`}
              </SvgText>
              {t.covers.map((j) => (
                <Circle key={j} cx={X(j) + widths[j]! / 2} cy={y + 12.5} r={6.5} fill={on ? c.accent : c.card} stroke={on ? c.accent : c.textMuted} strokeWidth={1.8} />
              ))}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = SUITE_EXAMPLES[0]!.text;

export default function SuiteMinimisationLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const parsed = parseSuite(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SuiteResult>(() => solveSuite(parseSuite(START).values!));
  const [mine, setMine] = useState<number[]>(() => last.input.tests.map((_, i) => i));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) {
    setLast(solveSuite(parsed.values));
    setMine(parsed.values.tests.map((_, i) => i));
  }
  const r = last;
  const { requirements, tests } = r.input;
  const s = useStepper(r.greedy.length, JSON.stringify(r.input));
  const taken = r.greedy.slice(0, s.index + 1).map((g) => g.test);
  const missing = suiteMissing(r.input, mine);
  const minutes = mine.reduce((a, i) => a + tests[i]!.minutes, 0);
  const names = (v: number[]) => v.map((i) => tests[i]!.name).join(', ');
  const verdict = missing.length ? `${minutes} minutes, but nothing tests ${missing.map((q) => requirements[q]).join(', ')}.` : minutes === r.bestMinutes ? `${minutes} minutes, and everything is covered. No set is quicker.` : `${minutes} minutes, and everything is covered. ${r.bestMinutes} would be enough.`;
  const grid = (kept: number[], label: string) => (
    <ScrollView horizontal tabIndex={0} accessibilityRole="image" accessibilityLabel={`${label}: ${names(kept) || 'none'}. Scroll sideways if it is wider than the screen.`}>
      <Coverage r={r} kept={kept} />
    </ScrollView>
  );

  return (
    <Screen title="Smaller test suite" subtitle="Drop tests until the suite is quick, and still covers every requirement." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SUITE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`stm-example-${i}`} />
              ))}
            </Row>
            <Input label="Tests: name, minutes, colon, what it covers" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} testID="stm-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="stm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Try it yourself</T>
            <T variant="small">Tap a test to drop it or bring it back.</T>
            <Row wrap gap={space.xs}>
              {tests.map((t, i) => (
                <Chip key={t.name} label={t.name} selected={mine.includes(i)} onPress={() => setMine(mine.includes(i) ? mine.filter((v) => v !== i) : [...mine, i].sort((a, b) => a - b))} testID={`stm-pick-${t.name}`} />
              ))}
            </Row>
            {grid(mine, 'Tests you keep')}
            <T variant="small" testID="stm-mine" accessibilityLiveRegion="polite">
              {verdict}
            </T>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="kept test and what it covers" />
              <LegendItem color={c.warning} mark="¦" label="covered by nothing" />
            </Row>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="stm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {grid(r.best, 'Quickest set')}
            <T variant="small" testID="stm-essential">
              {r.essential.length ? `Must stay: ${r.essential.map((e) => `${tests[e.test]!.name} is the only test for ${e.only.map((q) => requirements[q]).join(', ')}`).join('; ')}.` : 'Every requirement has at least two tests, so no single test must stay.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The greedy method</T>
            <T variant="small">Always take the test with the most new requirements for each minute.</T>
            {grid(taken, 'Greedy method so far')}
            <StepControls s={s} note={r.greedy[s.index]!.note} />
            <T variant="small" testID="stm-greedy">
              {r.greedyMinutes === r.bestMinutes ? `It ends at ${r.greedyMinutes} minutes, as good as the best here.` : `It ends at ${r.greedyMinutes} minutes, and the best is ${r.bestMinutes}. Taking the best test each time does not always give the best suite.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'This is the set cover problem. Trying every set is exact but doubles with each test, so real tools use greedy methods for large suites.'}</T>
            <T variant="small">{'First keep the tests that are the only one for some requirement. Then see what is still open.'}</T>
            <T variant="small">{'A smaller suite can miss faults: two tests of the same requirement may use different data. Many teams run the small suite on every change and the full one at night.'}</T>
            <T variant="caption" tone="faint">
              {'A requirement counts as covered after one test. Tests are taken as independent, one after another, with fixed times.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="suitemin" />
      </Stack>
    </Screen>
  );
}
