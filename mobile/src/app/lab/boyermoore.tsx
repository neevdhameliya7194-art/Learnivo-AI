import { useState } from 'react';
import { ScrollView } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { BOYERMOORE_EXAMPLES, BOYERMOORE_MODES, parseBoyerMoore, solveBoyerMoore, type BoyerMooreMode, type BoyerMooreResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const CELL = 22;
const show = (ch: string) => (ch === ' ' ? '␣' : ch);

/** The text in one row, the pattern under it at the current shift, compared cells coloured. */
function Alignment({ r, index }: { r: BoyerMooreResult; index: number }) {
  const { c } = useTheme();
  const a = r.alignments[index]!;
  const w = r.n * CELL + 8;
  const h = 92;
  const firstCompared = a.match ? 0 : a.mismatchAt;
  const done = r.alignments.slice(0, index + 1);
  const matchedText = (i: number) => done.some((x) => x.match && i >= x.shift && i < x.shift + r.m);
  return (
    <Svg width={w} height={h}>
      <G>
        {[...r.input.text].map((ch, i) => {
          const x = 4 + i * CELL;
          const j = i - a.shift;
          const compared = j >= firstCompared && j < r.m;
          const bad = compared && j === a.mismatchAt;
          const fill = bad ? c.danger : compared ? c.success : matchedText(i) ? c.success : c.card;
          const tinted = compared || matchedText(i);
          return (
            <G key={`t${i}`}>
              <SvgText x={x + CELL / 2} y={10} fontSize={8} fill={c.text} textAnchor="middle">
                {String(i)}
              </SvgText>
              <Rect x={x + 1} y={14} width={CELL - 2} height={24} rx={3} fill={fill} fillOpacity={tinted ? (matchedText(i) && !compared ? 0.15 : 0.3) : 1} stroke={j >= 0 && j < r.m ? c.text : c.border} strokeWidth={j >= 0 && j < r.m ? 1.5 : 1} />
              <SvgText x={x + CELL / 2} y={31} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {show(ch)}
              </SvgText>
            </G>
          );
        })}
        {[...r.input.pattern].map((ch, j) => {
          const x = 4 + (a.shift + j) * CELL;
          const compared = j >= firstCompared;
          const bad = j === a.mismatchAt;
          return (
            <G key={`p${j}`}>
              <Rect x={x + 1} y={46} width={CELL - 2} height={24} rx={3} fill={bad ? c.danger : compared ? c.success : c.accent} fillOpacity={0.3} stroke={c.text} strokeWidth={1} />
              <SvgText x={x + CELL / 2} y={63} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {show(ch)}
              </SvgText>
              <SvgText x={x + CELL / 2} y={84} fontSize={8} fill={c.text} textAnchor="middle">
                {String(j)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const solve = (text: string, pattern: string, mode: BoyerMooreMode) => {
  const p = parseBoyerMoore(text, pattern, mode);
  return p.values ? { r: solveBoyerMoore(p.values) } : { error: p.error };
};

export default function BoyerMooreLab() {
  const { c } = useTheme();
  const e0 = BOYERMOORE_EXAMPLES[0];
  const [text, setText] = useState<string>(e0.text);
  const [pattern, setPattern] = useState<string>(e0.pattern);
  const [mode, setMode] = useState<BoyerMooreMode>(e0.mode);
  const now = solve(text, pattern, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BoyerMooreResult>(() => solve(e0.text, e0.pattern, e0.mode).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.alignments.length, JSON.stringify(r.input));
  const a = r.alignments[s.index]!;
  const horspool = r.input.mode === 'horspool';

  return (
    <Screen title="Boyer–Moore string matching" subtitle="Compare the pattern from the right and jump ahead with the bad-character and good-suffix rules." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {BOYERMOORE_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && pattern === e.pattern && mode === e.mode}
                  onPress={() => {
                    setText(e.text);
                    setPattern(e.pattern);
                    setMode(e.mode);
                  }}
                  testID={`bm-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Shift rules</T>
            <Row wrap gap={space.xs}>
              {BOYERMOORE_MODES.map((k) => (
                <Chip key={k.id} label={k.label} selected={mode === k.id} onPress={() => setMode(k.id)} testID={`bm-mode-${k.id}`} />
              ))}
            </Row>
            <Input label="Text (up to 40 characters)" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="bm-text" />
            <Input label="Pattern (up to 10 characters)" value={pattern} onChangeText={setPattern} autoCapitalize="none" autoCorrect={false} testID="bm-pattern" />
            {now.error ? (
              <T variant="small" tone="danger" testID="bm-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <ScrollView
              horizontal
              tabIndex={0}
              accessibilityRole="image"
              accessibilityLabel={`Text ${r.input.text}, pattern ${r.input.pattern} at shift ${a.shift}. ${a.note} Scroll sideways if it is wider than the screen.`}
            >
              <Alignment r={r} index={s.index} />
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.success} mark="✓" label="compared and equal" />
              <LegendItem color={c.danger} mark="✗" label="mismatch" />
              <LegendItem color={c.accent} mark="□" label="pattern, not compared" />
            </Row>
            <T variant="small" testID="bm-shift">
              {`Shift ${a.shift}: ${a.match ? 'full match' : `mismatch at pattern index ${a.mismatchAt}`}. ${a.badShift !== null ? `Bad-character shift ${a.badShift}. ` : ''}${a.goodShift !== null ? `Good-suffix shift ${a.goodShift}. ` : ''}Move ${a.move}.`}
            </T>
            <StepControls s={s} note={a.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Shift tables</T>
            {horspool ? (
              <T variant="small" testID="bm-table-bc">
                {`Horspool shift (m − 1 − last place before the end): ${r.horspoolTable.length ? r.horspoolTable.map((x) => `${show(x.ch)} → ${x.shift}`).join(', ') : 'none'}; every other character → ${r.m}.`}
              </T>
            ) : (
              <T variant="small" testID="bm-table-bc">
                {`Last occurrence in the pattern: ${r.lastTable.map((x) => `${show(x.ch)} → ${x.last}`).join(', ')}; every other character → −1.`}
              </T>
            )}
            {r.input.mode === 'full' ? (
              <MonoTable
                label="Good-suffix shifts"
                header={['j', 'P[j]', 'Matched suffix', 'Shift']}
                rows={r.goodSuffix.map((g, j) => [String(j), show(r.input.pattern[j]!), r.input.pattern.slice(j + 1).replace(/ /g, '␣') || '—', String(g)])}
                testID="bm-table-gs"
              />
            ) : null}
            {r.input.mode === 'full' ? <T variant="small" testID="bm-period">{`After a full match the pattern moves by its smallest period, ${r.matchShift}.`}</T> : null}
            <MonoTable
              label="Every alignment"
              header={['Shift', 'Compared', 'Result', 'Move']}
              rows={r.alignments.map((x) => [String(x.shift), String(x.comparisons), x.match ? 'match' : `j = ${x.mismatchAt}`, String(x.move)])}
              testID="bm-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Compare from the right end of the pattern. On a mismatch at index j with text character c, the bad-character rule shifts by j − last[c] (at least 1); a character not in the pattern lets the pattern jump right past it.'}</T>
            <T variant="small">{'The good-suffix rule lines the suffix that already matched up with its next copy in the pattern (preceded by a different character), or with a prefix that is also a suffix. Full Boyer–Moore takes the larger of the two shifts.'}</T>
            <T variant="small">{'Horspool keeps only a bad-character table, indexed by the text character under the pattern’s last position. Long patterns over large alphabets give big jumps, often fewer than n comparisons; the worst case of the basic algorithm is still O(n·m).'}</T>
            <T variant="caption" tone="faint">
              {'Shifts and indexes count from 0. This lab uses the strong good-suffix rule; some books use the weaker rule without the different-character condition, which can shift less. Up to 40 text and 10 pattern characters.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="boyermoore" />
      </Stack>
    </Screen>
  );
}
