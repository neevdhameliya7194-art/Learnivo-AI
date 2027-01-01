import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { TRACEMAT_EXAMPLES, fmtTrace, parseTrace, solveTrace, traceList, type TraceResult, type TraceState } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { reqs: string; tests: string; failed: string; changed: string };

const STATE: Record<TraceState, string> = { passed: 'all tests passed', failed: 'a test failed', untested: 'not tested' };

/** Requirements down the side, tests across the top, a mark where a test checks a requirement. */
function Matrix({ r, width }: { r: TraceResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const left = 46;
  const top = 26;
  const rowH = 28;
  const tests = r.input.tests;
  const cell = Math.min(44, (w - left - 4) / tests.length);
  const gridW = cell * tests.length;
  const h = top + rowH * r.reqs.length + 4;
  return (
    <Svg width={left + gridW + 4} height={h}>
      <G>
        {tests.map((t, j) =>
          r.orphans.includes(t.name) ? <Rect key={t.name} x={left + j * cell} y={2} width={cell} height={h - 6} fill={c.warning} fillOpacity={0.18} /> : null,
        )}
        {r.reqs.map((q, i) => {
          const y = top + i * rowH;
          return (
            <G key={q.name}>
              {q.state === 'untested' ? <Rect x={0} y={y} width={left + gridW} height={rowH} fill={c.danger} fillOpacity={0.16} /> : null}
              {q.changed ? <Rect x={1} y={y + 2} width={left + gridW - 2} height={rowH - 4} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="5 3" /> : null}
              <Line x1={0} y1={y} x2={left + gridW} y2={y} stroke={c.border} strokeWidth={1} />
              <SvgText x={8} y={y + rowH / 2 + 4} fontSize={12} fontWeight="700" fill={c.text}>
                {q.name}
              </SvgText>
              {tests.map((t, j) => {
                if (!t.links.includes(q.name)) return null;
                const bad = r.input.failed.includes(t.name);
                const cx = left + (j + 0.5) * cell;
                const cy = y + rowH / 2;
                return bad ? (
                  <G key={t.name}>
                    <Line x1={cx - 6} y1={cy - 6} x2={cx + 6} y2={cy + 6} stroke={c.danger} strokeWidth={3} />
                    <Line x1={cx - 6} y1={cy + 6} x2={cx + 6} y2={cy - 6} stroke={c.danger} strokeWidth={3} />
                  </G>
                ) : (
                  <Circle key={t.name} cx={cx} cy={cy} r={7} fill={c.accent} />
                );
              })}
            </G>
          );
        })}
        {tests.map((t, j) => (
          <SvgText key={t.name} x={left + (j + 0.5) * cell} y={18} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
            {t.name}
          </SvgText>
        ))}
        <Line x1={left} y1={4} x2={left} y2={h - 4} stroke={c.textFaint} strokeWidth={1} />
      </G>
    </Svg>
  );
}

const E0 = TRACEMAT_EXAMPLES[0];
const START: Fields = { reqs: E0.reqs, tests: E0.tests, failed: E0.failed, changed: E0.changed };
const solve = (f: Fields) => {
  const v = parseTrace(f.reqs, f.tests, f.failed, f.changed);
  return v.values ? { r: solveTrace(v.values) } : { error: v.error };
};

export default function TraceMatLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TraceResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const total = r.input.tests.length;

  return (
    <Screen title="Traceability matrix" subtitle="Link every requirement to the tests that check it, and see what is missing." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {TRACEMAT_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={f.reqs === e.reqs && f.tests === e.tests && f.failed === e.failed && f.changed === e.changed}
                  onPress={() => setF({ reqs: e.reqs, tests: e.tests, failed: e.failed, changed: e.changed })}
                  testID={`tm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Requirements" value={f.reqs} onChangeText={(t) => setF({ ...f, reqs: t })} autoCapitalize="characters" autoCorrect={false} testID="tm-reqs" />
            <Input label="Tests, one on each line, with what they check" value={f.tests} onChangeText={(t) => setF({ ...f, tests: t })} multiline numberOfLines={6} autoCapitalize="characters" autoCorrect={false} testID="tm-tests" />
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Tests that failed" value={f.failed} onChangeText={(t) => setF({ ...f, failed: t })} autoCapitalize="characters" autoCorrect={false} testID="tm-failed" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Changed requirements" value={f.changed} onChangeText={(t) => setF({ ...f, changed: t })} autoCapitalize="characters" autoCorrect={false} testID="tm-changed" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="tm-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="tm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The matrix</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Traceability matrix. ${r.reqs.map((q) => `${q.name}: ${q.tests.length ? traceList(q.tests) : 'no test'}`).join('. ')}.`}
              style={{ alignItems: 'center' }}
            >
              <Matrix r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="checked, passed" />
              {r.input.failed.length ? <LegendItem color={c.danger} mark="×" label="checked, failed" /> : null}
              {r.uncovered.length ? <LegendItem color={c.danger} mark="row" label="no test" /> : null}
              {r.orphans.length ? <LegendItem color={c.warning} mark="col" label="test without a requirement" /> : null}
              {r.input.changed.length ? <LegendItem color={c.secondary} mark="- -" label="changed" /> : null}
            </Row>
            {r.dangling.length ? (
              <T variant="small" testID="tm-dangling">
                {`Links to a requirement that is not in the list: ${r.dangling.join(', ')}. It may have been deleted or mistyped.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Each requirement</T>
            <MonoTable label="Tests and state of each requirement" header={['Name', 'Tests', 'State']} rows={r.reqs.map((q) => [q.name, q.tests.join(' ') || '—', STATE[q.state]])} testID="tm-table" />
            <T variant="small" testID="tm-verified">
              {`Coverage counts requirements with a test (${fmtTrace(r.coverage)}%). With every one of their tests passing: ${fmtTrace(r.verified)}%.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Smallest set of tests</T>
            <T variant="small" testID="tm-smallest">
              {r.smallest.length
                ? `${traceList(r.smallest)} (${r.smallest.length} of ${total}) already ${r.smallest.length === 1 ? 'touches' : 'touch'} every requirement that has a test. ${r.smallest.length < total ? 'That is useful for a quick check, but the other tests may still catch faults these miss.' : 'None can be left out.'}`
                : 'No test checks a listed requirement yet.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Read along a row (forward traceability) to see whether a requirement is tested. Read down a column (backward traceability) to see why a test exists.'}</T>
            <T variant="small">{'An empty row is a requirement nobody checks. An empty column is a test with no reason on record: an old feature, or a requirement nobody wrote down.'}</T>
            <T variant="small">{'When a requirement changes, its row lists the tests to update and run again. This is impact analysis.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: up to 12 requirements and 10 tests, linked directly. Real matrices also trace to design and code. 100% coverage means each requirement has some test, not that it is tested well. When several smallest sets exist, one is shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tracemat" />
      </Stack>
    </Screen>
  );
}
