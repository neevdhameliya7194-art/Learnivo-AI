import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { parseRelDiv, solveRelDiv, type RelDivResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Took every course', r: 'sid, course\nS1, DBMS\nS1, OS\nS1, CN\nS2, DBMS\nS2, OS\nS3, DBMS\nS3, OS\nS3, CN\nS4, CN', s: 'course\nDBMS\nOS\nCN' },
  { label: 'The counting trap', r: 'sid, course\nS1, DBMS\nS1, OS\nS2, DBMS\nS2, AI\nS3, OS\nS3, DBMS', s: 'course\nDBMS\nOS' },
  { label: 'Two-column S', r: 'sid, course, grade\nS1, DBMS, A\nS1, OS, A\nS2, DBMS, A\nS2, OS, B\nS3, OS, A\nS3, DBMS, A\nS3, CN, B', s: 'course, grade\nDBMS, A\nOS, A' },
  { label: 'Empty S', r: 'sid, course\nS1, DBMS\nS2, OS', s: 'course' },
] as const;

const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** One row per candidate, one column per row of S: a tick where R has the pair, a cross where it does not. */
function TickGrid({ r, width }: { r: RelDivResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 420));
  const labelW = 78;
  const statusW = 44;
  const n = r.sLabels.length;
  const cw = Math.min(80, (w - labelW - statusW) / n);
  const top = 34;
  const rh = 30;
  const h = top + r.candidates.length * rh + 6;
  const gridW = labelW + cw * n + statusW;
  return (
    <Svg width={gridW} height={h}>
      {r.sLabels.map((s, j) => (
        <SvgText key={`h${j}`} x={labelW + cw * j + cw / 2} y={20} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {short(s, Math.max(4, Math.floor(cw / 6.5)))}
        </SvgText>
      ))}
      {r.candidates.map((cand, i) => {
        const y = top + i * rh;
        return (
          <G key={cand.label}>
            {cand.inResult ? <Rect x={2} y={y} width={gridW - 4} height={rh - 4} rx={6} fill={c.accent} fillOpacity={0.16} stroke={c.accent} strokeWidth={1.5} /> : null}
            <SvgText x={8} y={y + rh / 2 + 2} fontSize={12} fontWeight="bold" fill={c.text}>
              {short(cand.label, 11)}
            </SvgText>
            {cand.has.map((ok, j) => {
              const cx = labelW + cw * j + cw / 2;
              const cy = y + rh / 2 - 2;
              return (
                <G key={j}>
                  <Circle cx={cx} cy={cy} r={10} fill={ok ? c.accent : 'none'} fillOpacity={0.3} stroke={ok ? c.accent : c.danger} strokeWidth={2} strokeDasharray={ok ? undefined : '3 3'} />
                  <SvgText x={cx} y={cy + 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
                    {ok ? '✓' : '✗'}
                  </SvgText>
                </G>
              );
            })}
            <SvgText x={labelW + cw * n + statusW / 2} y={y + rh / 2 + 2} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {cand.inResult ? 'in' : 'out'}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function RelDivLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0];
  const [rText, setRText] = useState<string>(e0.r);
  const [sText, setSText] = useState<string>(e0.s);
  const [width, setWidth] = useState(320);
  const parsed = parseRelDiv(rText, sText);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RelDivResult>(() => solveRelDiv(parseRelDiv(e0.r, e0.s).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRelDiv(parsed.values));
  const r = last;
  const X = r.x.join(', ');

  return (
    <Screen title="Relational division" subtitle="R ÷ S: the values that appear in R with every row of S, as in “students who took all the courses”, worked as a tick grid, in relational algebra and in SQL." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={rText === e.r && sText === e.s}
                  onPress={() => {
                    setRText(e.r);
                    setSText(e.s);
                  }}
                  testID={`rd-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Table R (dividend): column names, then one row per line" value={rText} onChangeText={setRText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 170, fontFamily: 'monospace' }} testID="rd-r" />
            <Input label="Table S (divisor): some of R’s columns, then its rows" value={sText} onChangeText={setSText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 100, fontFamily: 'monospace' }} testID="rd-s" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Separate values with commas. Up to 4 columns, 14 rows in R and 6 rows in S. Every column of S must also be in R; the answer has R’s other columns.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.notes.map((n) => (
              <T key={n} variant="small" testID="rd-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every candidate against every row of S</T>
            {r.sLabels.length ? (
              <>
                <View
                  onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`Tick grid. ${r.candidates.map((x) => `${x.label}: ${x.missing.length ? `missing ${x.missing.join(', ')}` : 'has every row of S'}`).join('. ')}.`}
                >
                  <TickGrid r={r} width={width} />
                </View>
                <Row wrap gap={space.md}>
                  <LegendItem color={c.accent} mark="✓" label="R has this pair" />
                  <LegendItem color={c.danger} mark="✗" label="pair missing" />
                  <LegendItem color={c.accent} mark="▭" label="in R ÷ S" />
                </Row>
              </>
            ) : (
              <T variant="small" testID="rd-empty">
                S has no rows, so there is nothing to check: every candidate is in the answer.
              </T>
            )}
            <MonoTable
              label="Candidates and what they are missing"
              header={[X, 'Missing', 'Result']}
              rows={r.candidates.map((x) => [x.label, x.missing.length ? x.missing.join(' ') : '—', x.inResult ? 'in' : 'out'])}
              testID="rd-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">In relational algebra</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {`R ÷ S = π ${X} (R) − π ${X} ((π ${X} (R) × S) − R)`}
            </T>
            {r.steps.map((s, i) => (
              <T key={s.name} variant="small" testID={`rd-step-${i}`}>
                {`${s.name} = ${s.formula} (${s.rows.length} row${s.rows.length === 1 ? '' : 's'}): ${s.rows.length ? s.rows.join(', ') : 'none'}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">In SQL</T>
            <T variant="small">SQL has no division operator. Write it as a double negative: there is no row of S that the candidate lacks.</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="rd-sql">
              {r.sql}
            </T>
            {r.sLabels.length ? (
              <T variant="small" tone="muted" testID="rd-count">
                {`Counting shortcut: GROUP BY ${X} HAVING COUNT(DISTINCT ${r.y.join(', ')}) = ${r.sLabels.length} gives {${r.countShortcut.join(', ')}}${r.shortcutWrong ? ', which is wrong here.' : ', the same answer here.'}`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Division answers “for all” questions: the students enrolled in every course, the suppliers who supply all parts. A candidate is in R ÷ S when R pairs it with every row of S.'}</T>
            <T variant="small">{'R ÷ S = π X (R) − π X ((π X (R) × S) − R): list every pair each candidate would need, take away what R really has, and throw out any candidate left with a missing pair.'}</T>
            <T variant="small">{'(R ÷ S) × S is always contained in R, and R ÷ S is the largest set with that property. Counting works only after R is filtered to the values in S.'}</T>
            <T variant="caption" tone="faint">{'Relations are sets here: repeated rows count once, and NULL values are not allowed. Values are compared exactly as typed, so CSE and cse differ. Up to 14 rows in R and 6 in S.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="reldiv" />
      </Stack>
    </Screen>
  );
}
