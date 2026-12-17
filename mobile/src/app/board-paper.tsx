/**
 * A board-style practice paper in progress (CBSE Class 9–10 pattern, half length): Section A MCQs run in
 * the timed mock player; Section B short answers are written here, then self-marked by ticking the
 * marking points of a model answer. Original questions in NCERT style, not CBSE's own papers.
 */
import { router } from 'expo-router';
import { Eye, FileText, Flag, ListChecks, PenLine, Play, Square, SquareCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import { BOARD_SUBJECT_NAMES, boardChapter } from '@learnivo/shared/src/board';
import { boardShortScore } from '@learnivo/shared/src/boardPractice';
import { Badge, Button, Card, EmptyState, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useRecord } from '@/hooks/useCollection';
import { boardPaperScore, paperOf, sendToWritten, startBoardMock, updateBoardPaper, useBoardPaper } from '@/services/boardPractice';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const fmt = (n: number) => String(Math.round(n * 10) / 10);

export default function BoardPaperScreen() {
  const { c } = useTheme();
  const { state, ready } = useBoardPaper();
  const mock = useRecord('mocks', state?.mockId);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  if (!state) {
    return (
      <Screen title="Board-style paper" back>
        {ready ? (
          <EmptyState icon={FileText} title="No paper in progress" body="Choose your class and subject, then start a board-style paper." action="Go to board exam prep" onAction={() => router.replace('/board')} />
        ) : (
          <T tone="muted">Loading your paper…</T>
        )}
      </Screen>
    );
  }

  const paper = paperOf(state);
  const [secA, secB] = [paper.sections.find((s) => s.id === 'A')!, paper.sections.find((s) => s.id === 'B')];
  const score = boardPaperScore(state, mock);
  const left = Math.ceil((new Date(state.endsAt).getTime() - now) / 60_000);
  const finished = !!state.finishedAt;

  const startA = () => {
    try {
      router.push(`/mock/${startBoardMock(state).id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start Section A', 'error');
    }
  };
  const setAt = <V,>(list: readonly V[], i: number, v: V): V[] => list.map((x, j) => (j === i ? v : x));
  const tick = (q: number, p: number) => {
    const row = state.ticks[q] ?? [];
    updateBoardPaper({ ticks: setAt(state.ticks, q, setAt(row, p, !row[p])) });
  };
  const finish = async () => {
    const unmarked = paper.shorts.filter((_, i) => !state.revealed[i]).length;
    const aOpen = mock?.status !== 'submitted';
    const warn = [aOpen ? 'Section A is not submitted, so it counts as 0.' : '', unmarked ? `${unmarked} short answer${unmarked === 1 ? ' is' : 's are'} not marked yet, so they count as 0.` : ''].filter(Boolean).join(' ');
    if (warn && !(await confirm('Finish the paper?', warn, 'Finish'))) return;
    updateBoardPaper({ finishedAt: new Date().toISOString() });
  };

  return (
    <Screen title="Board-style paper" subtitle={paper.title} back>
      <Card accent={finished} testID="board-paper-summary">
        <Stack gap={space.sm}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="h3">{finished ? 'Your result' : `${paper.totalMarks} marks · ${paper.minutes} min`}</T>
            {finished ? <Badge label={`${fmt(score.total)} / ${score.max}`} tone={score.total >= score.max * 0.6 ? 'accent' : 'warning'} /> : null}
          </Row>
          {finished ? (
            <T variant="small" tone="muted">
              {`Section A: ${score.a === null ? 'not submitted' : `${fmt(score.a)} / ${secA.marks}`}. Section B (your own marking): ${fmt(score.b)} / ${secB?.marks ?? 0}. Self-marking is only as strict as you are: a board examiner gives a point only when it is clearly written.`}
            </T>
          ) : (
            <T variant="small" tone={left <= 0 ? 'warning' : 'muted'}>
              {left > 0 ? `About ${left} min left of the suggested time. Nothing locks when it runs out.` : 'Suggested time is up. Finish the answer you are on, then mark your paper.'}
            </T>
          )}
          <T variant="caption" tone="faint">
            {`Class ${state.cls} ${BOARD_SUBJECT_NAMES[state.subject]}. Original practice questions in NCERT style, not CBSE’s own paper.`}
          </T>
          {finished ? <Button title="Back to board exam prep" icon={ListChecks} variant="secondary" onPress={() => router.replace('/board')} /> : null}
        </Stack>
      </Card>

      <SectionHeader title={secA.title} />
      <Card testID="board-paper-a">
        <Stack gap={space.sm}>
          <T variant="small" tone="muted">
            {`${secA.instructions} ${secA.marks} marks, about ${secA.minutes} min.`}
          </T>
          {mock?.status === 'submitted' ? (
            <>
              <T variant="bodyStrong">{`Section A: ${fmt(mock.result?.marks ?? 0)} / ${secA.marks}`}</T>
              <Button title="Review Section A" icon={Eye} variant="secondary" onPress={() => router.push(`/mock/${mock.id}`)} />
            </>
          ) : mock ? (
            <Button title="Continue Section A" icon={Play} onPress={() => router.push(`/mock/${mock.id}`)} testID="board-paper-a-continue" />
          ) : (
            <Button title={`Start Section A: ${paper.mcq.length} MCQs`} icon={Play} onPress={startA} disabled={finished} testID="board-paper-a-start" />
          )}
        </Stack>
      </Card>

      {secB ? (
        <>
          <SectionHeader title={secB.title} />
          <T variant="small" tone="muted">
            {secB.instructions}
          </T>
          {paper.shorts.map((s, i) => {
            const revealed = !!state.revealed[i];
            const ticks = state.ticks[i] ?? [];
            const got = boardShortScore(s, ticks);
            const chapter = boardChapter(s.chapter)?.name ?? '';
            return (
              <Card key={s.id} testID={`board-short-${i}`}>
                <Stack gap={space.sm}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T variant="smallStrong">{`Q${i + 1} · ${s.marks} marks`}</T>
                    <T variant="caption" tone="faint" numberOfLines={1} style={{ flexShrink: 1, marginLeft: space.sm }}>
                      {chapter}
                    </T>
                  </Row>
                  <T>{s.prompt}</T>
                  <Input
                    label={`Your answer to Q${i + 1}`}
                    placeholder="Write your answer as you would in the exam"
                    multiline
                    value={state.answers[i] ?? ''}
                    editable={!finished}
                    onChangeText={(v) => updateBoardPaper({ answers: setAt(state.answers, i, v) })}
                  />
                  {revealed ? (
                    <Stack gap={space.sm}>
                      <T variant="smallStrong">Model answer</T>
                      <T variant="small">{s.model}</T>
                      <T variant="smallStrong">{`Tick each marking point your answer covers (${s.points.length} points, ${s.marks} marks)`}</T>
                      {s.points.map((p, j) => {
                        const on = !!ticks[j];
                        const Icon = on ? SquareCheck : Square;
                        return (
                          <Pressable
                            key={j}
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked: on, disabled: finished }}
                            aria-checked={on}
                            accessibilityLabel={p}
                            disabled={finished}
                            onPress={() => tick(i, j)}
                            style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.sm }}
                          >
                            <Icon size={22} color={on ? c.accent : c.textFaint} />
                            <T variant="small" style={{ flex: 1 }}>
                              {p}
                            </T>
                          </Pressable>
                        );
                      })}
                      <T variant="bodyStrong">{`Your marks: ${fmt(got)} / ${s.marks}`}</T>
                      <Button
                        title="Get it marked in Written practice"
                        icon={PenLine}
                        variant="ghost"
                        size="sm"
                        accessibilityLabel={`Get it marked in Written practice: question ${i + 1}`}
                        onPress={() => router.push(`/written/${sendToWritten(s.prompt, s.marks, s.points, state.answers[i] ?? '')}`)}
                      />
                    </Stack>
                  ) : (
                    <Button
                      title="Show model answer and mark"
                      icon={Eye}
                      variant="secondary"
                      accessibilityLabel={`Show model answer and mark question ${i + 1}`}
                      onPress={() => updateBoardPaper({ revealed: setAt(state.revealed, i, true) })}
                      testID={`board-short-${i}-reveal`}
                    />
                  )}
                </Stack>
              </Card>
            );
          })}
        </>
      ) : null}

      {finished ? null : (
        <Card>
          <Stack gap={space.sm}>
            <T variant="small" tone="muted">
              {`So far: ${fmt(score.total)} / ${score.max} marks (Section A ${score.a === null ? 'not submitted yet' : fmt(score.a)}, Section B ${fmt(score.b)}).`}
            </T>
            <Button title="Finish paper" icon={Flag} onPress={() => void finish()} testID="board-paper-finish" />
          </Stack>
        </Card>
      )}
    </Screen>
  );
}
