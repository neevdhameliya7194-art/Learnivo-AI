import {
  correctAnswerText,
  filterQuestions,
  isAnswerCorrect,
  isNumeric,
  officialAnswerNote,
  parseNumericInput,
  PYQ_EXAMS,
  pyqChapter,
  pyqItems,
  pyqMockQuestion,
  type PyqItem,
} from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, CheckCircle2, ChevronLeft, NotebookPen, Pause, Play, Settings2, Sparkles, XCircle } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { OfficialOption, OfficialStem } from '@/components/OfficialQuestion';
import { StudentSolutions } from '@/components/StudentSolutions';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, Segmented, Stack, T, Toggle } from '@/components/ui/core';
import { Markdown } from '@/components/ui/Markdown';
import { Sheet } from '@/components/ui/Sheet';
import { recordPyq, setPyqNote, toggleBookmark, usePyqProgress } from '@/services/pyqProgress';
import { loadPaperSolutions } from '@/services/pyqSolutions';
import { loadPyqSettings, TEXT_SCALE, usePyqSession, usePyqSettings, type TextSize } from '@/services/pyqSession';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** The PYQ question screen (ADR-279): one question at a time, check, solution and students' solutions. */
export default function PyqQuestionScreen() {
  const params = useLocalSearchParams<{ exam?: string; i?: string; qid?: string; chapter?: string }>();
  const exam = PYQ_EXAMS.find((e) => e.id === params.exam);
  const session = usePyqSession((s) => s.session);
  // After a page reload the list is gone: rebuild it from the chapter (or just this question).
  const list = useMemo(() => {
    if (!exam) return [];
    const all = pyqItems(exam.id);
    if (session && session.exam === exam.id) return session.ids.map((id) => all.find((q) => q.id === id)).filter((q): q is PyqItem => !!q);
    const ch = params.chapter ? String(params.chapter) : null;
    if (ch) return filterQuestions(all.filter((q) => q.chapter === ch), {}, { sort: 'year-new' });
    const one = all.find((q) => q.id === params.qid);
    return one ? [one] : [];
  }, [exam, session, params.chapter, params.qid]);
  const title = session?.title ?? (exam && params.chapter ? `${exam.name} › ${pyqChapter(String(params.chapter))?.name ?? ''}` : (exam?.name ?? 'Question'));
  const startAt = Math.max(0, list.findIndex((q) => q.id === params.qid));
  const [pos, setPos] = useState({ start: startAt, index: startAt });
  if (pos.start !== startAt) setPos({ start: startAt, index: startAt });
  const index = pos.start === startAt ? pos.index : startAt;
  const setIndex = (f: (i: number) => number) => setPos((p) => ({ ...p, index: f(p.index) }));
  useEffect(loadPyqSettings, []);
  const item = list[index];

  if (!exam || !item) {
    return (
      <Screen title="Question" back>
        <EmptyState icon={XCircle} title="Question not found" action="Chapter-wise PYQs" onAction={() => router.replace('/pyq')} />
      </Screen>
    );
  }
  return <QuestionView key={item.id} item={item} index={index} total={list.length} title={title} onMove={(d) => setIndex((i) => Math.max(0, Math.min(list.length - 1, i + d)))} />;
}

function QuestionView({ item, index, total, title, onMove }: { item: PyqItem; index: number; total: number; title: string; onMove: (d: number) => void }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 960;
  const settings = usePyqSettings((s) => s.settings);
  const progress = usePyqProgress()[item.id];
  const quiz = useMemo(() => pyqMockQuestion(item), [item]);
  const numeric = isNumeric(quiz);
  const scale = TEXT_SCALE[settings.textSize];

  const openOnSolution = settings.solutionMode && !!progress?.status;
  const [chosen, setChosen] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState<null | boolean>(openOnSolution ? progress?.status === 'correct' : null);
  const [revealed, setRevealed] = useState(!settings.hideAnswer || openOnSolution);
  const [tab, setTab] = useState<'solution' | 'students'>('solution');
  const [sheet, setSheet] = useState<'settings' | 'note' | null>(null);
  const [note, setNote] = useState(progress?.note ?? '');

  // ---- timer ----
  const [running, setRunning] = useState(settings.autoTimer && !openOnSolution);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!running || checked !== null) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running, checked]);

  const answer: number | null = numeric ? parseNumericInput(typed) : chosen;
  const canCheck = checked === null && answer !== null;
  const check = useCallback(() => {
    if (!canCheck) return;
    const ok = isAnswerCorrect(quiz, answer);
    setChecked(ok);
    setRevealed(!settings.hideAnswer);
    setRunning(false);
    recordPyq(item.id, ok, new Date().toISOString(), secs);
  }, [canCheck, quiz, answer, settings.hideAnswer, item.id, secs]);
  const solveAgain = () => {
    setChecked(null);
    setChosen(null);
    setTyped('');
    setSecs(0);
    setRunning(settings.autoTimer);
    setRevealed(!settings.hideAnswer);
  };

  // Keyboard on the web: Enter checks, the arrow keys move.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === 'Enter' && canCheck) (e.preventDefault(), check());
      else if (tag !== 'INPUT' && tag !== 'TEXTAREA' && e.key === 'ArrowRight') onMove(1);
      else if (tag !== 'INPUT' && tag !== 'TEXTAREA' && e.key === 'ArrowLeft') onMove(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canCheck, check, onMove]);

  const isRight = (i: number) => (quiz.dropped ? false : i === quiz.answerIndex || (quiz.alsoAccept ?? []).includes(i));
  const optionLabel = (i: number) => String.fromCharCode(65 + i);
  const bookmarked = !!progress?.bookmarked;

  const solutionPanel = (
    <SolutionPanel item={item} scale={scale} />
  );
  const studentsPanel = item.official ? <StudentSolutions qid={item.official.question.ref.qid} paper={item.official.paper.id} /> : <T tone="muted">Students’ solutions are shared on official past-paper questions only.</T>;

  return (
    <Screen
      title={title}
      back
      right={<IconButton icon={Settings2} label="Question settings" onPress={() => setSheet('settings')} testID="pyq-settings" />}
      footer={
        <View style={[styles.bar, { borderColor: c.border, backgroundColor: c.bgElevated }]}>
          <Button title="Previous" icon={ChevronLeft} variant="ghost" onPress={() => onMove(-1)} disabled={index === 0} testID="pyq-prev" />
          {checked === null ? (
            <Button title="Check answer" onPress={check} disabled={!canCheck} style={{ flex: 1 }} testID="pyq-check" />
          ) : (
            <Button title="Solve again" variant="secondary" onPress={solveAgain} style={{ flex: 1 }} testID="pyq-again" />
          )}
          <Button title="Next" onPress={() => onMove(1)} disabled={index >= total - 1} variant={checked === null ? 'ghost' : 'primary'} testID="pyq-next" />
        </View>
      }>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="smallStrong" testID="pyq-q-number">{`Q ${index + 1} of ${total}`}</T>
        <Pressable onPress={() => setRunning((r) => !r)} disabled={checked !== null} accessibilityRole="button" accessibilityLabel={running ? `Timer ${fmt(secs)}, pause` : `Timer ${fmt(secs)}, start`} style={[styles.timer, { borderColor: c.border }]} testID="pyq-timer">
          {running ? <Pause size={14} color={c.textMuted} /> : <Play size={14} color={c.textMuted} />}
          <T variant="smallStrong">{fmt(secs)}</T>
        </Pressable>
        <IconButton icon={Bookmark} label={bookmarked ? 'Remove bookmark' : 'Bookmark this question'} tone={bookmarked ? 'accent' : 'default'} onPress={() => toggleBookmark(item.id)} testID="pyq-bookmark" />
      </Row>
      <T variant="small" tone="muted" testID="pyq-source">
        {item.source}
      </T>

      <View style={wide ? styles.columns : undefined}>
        <View style={wide ? { flex: 1 } : undefined}>
          <Stack gap={space.md}>
            {item.official ? (
              <OfficialStem official={item.official.question.ref} />
            ) : (
              <T style={{ fontSize: 17 * scale, lineHeight: 26 * scale }} testID="pyq-prompt">
                {item.own!.prompt}
              </T>
            )}

            {numeric ? (
              <Stack gap={space.xs}>
                <T variant="smallStrong" tone="muted">
                  Numerical
                </T>
                <Input value={typed} onChangeText={setTyped} editable={checked === null} keyboardType="numbers-and-punctuation" placeholder="Enter your answer" accessibilityLabel="Your numerical answer" onSubmitEditing={check} testID="pyq-numeric" />
              </Stack>
            ) : (
              <View style={styles.grid} accessibilityRole="radiogroup">
                {quiz.options.map((opt, i) => {
                  const picked = (checked === null ? chosen : (chosen ?? -1)) === i;
                  const showRight = checked !== null && revealed && isRight(i);
                  const showWrong = checked === false && picked;
                  const border = showRight ? c.success : showWrong ? c.danger : picked ? c.accent : c.border;
                  return (
                    <Pressable
                      key={i}
                      onPress={() => checked === null && setChosen(i)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: picked, disabled: checked !== null }}
                      aria-checked={picked}
                      accessibilityLabel={`Option ${optionLabel(i)}${item.own ? `: ${opt}` : ''}${showRight ? ', correct answer' : ''}${showWrong ? ', your answer, wrong' : ''}`}
                      testID={`pyq-option-${i}`}
                      style={[styles.option, { borderColor: border, backgroundColor: picked ? c.accentSoft : c.card, flexBasis: width < 520 ? '100%' : '48%' }]}>
                      <View style={[styles.letter, { borderColor: border }]}>
                        <T variant="smallStrong">{optionLabel(i)}</T>
                      </View>
                      <View style={{ flex: 1 }}>{item.official ? <OfficialOption official={item.official.question.ref} index={i} /> : <T style={{ fontSize: 15 * scale }}>{opt}</T>}</View>
                      {showRight ? <CheckCircle2 size={18} color={c.success} /> : showWrong ? <XCircle size={18} color={c.danger} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            )}

            {checked !== null ? (
              <Card testID="pyq-result">
                <Stack gap={space.xs}>
                  <Row gap={space.sm}>
                    {checked ? <CheckCircle2 size={20} color={c.success} /> : <XCircle size={20} color={c.danger} />}
                    <T variant="bodyStrong" tone={checked ? 'success' : 'danger'}>
                      {openOnSolution && chosen === null && !typed ? (checked ? 'You got this right last time' : 'You got this wrong last time') : checked ? 'Correct' : 'Incorrect'}
                    </T>
                  </Row>
                  {revealed ? (
                    <T testID="pyq-correct-answer">{item.official ? officialAnswerNote(item.official.question) : `Correct answer: ${correctAnswerText(quiz)}`}</T>
                  ) : (
                    <Button title="Show answer" variant="ghost" size="sm" onPress={() => setRevealed(true)} style={{ alignSelf: 'flex-start' }} testID="pyq-reveal" />
                  )}
                </Stack>
              </Card>
            ) : null}

            {settings.showNote && progress?.note ? (
              <Card testID="pyq-note">
                <Row gap={space.xs}>
                  <NotebookPen size={16} color={c.accent} />
                  <T variant="smallStrong">My note</T>
                </Row>
                <T>{progress.note}</T>
              </Card>
            ) : null}
            <Button title={progress?.note ? 'Edit my note' : 'Add a note'} icon={NotebookPen} variant="ghost" size="sm" onPress={() => (setNote(progress?.note ?? ''), setSheet('note'))} style={{ alignSelf: 'flex-start' }} testID="pyq-note-edit" />
          </Stack>
        </View>

        {checked !== null && revealed ? (
          wide ? (
            <View style={[styles.side, { borderColor: c.border }]}>
              <Stack gap={space.md}>
                <T variant="h3">Solution</T>
                {solutionPanel}
                {item.official ? <T variant="h3">Students’ solutions</T> : null}
                {item.official ? studentsPanel : null}
              </Stack>
            </View>
          ) : (
            <Stack gap={space.md}>
              {item.official ? (
                <Segmented
                  options={[
                    { value: 'solution', label: 'Solution' },
                    { value: 'students', label: 'Students’ solutions' },
                  ]}
                  value={tab}
                  onChange={setTab}
                />
              ) : null}
              {tab === 'solution' || !item.official ? solutionPanel : studentsPanel}
            </Stack>
          )
        ) : null}
      </View>

      <Sheet visible={sheet === 'note'} title="My note" onClose={() => setSheet(null)}>
        <Input value={note} onChangeText={setNote} multiline placeholder="What to remember about this question" accessibilityLabel="My note" style={{ minHeight: 120 }} testID="pyq-note-input" />
        <Button
          title="Save note"
          onPress={() => {
            setPyqNote(item.id, note);
            setSheet(null);
          }}
          testID="pyq-note-save"
        />
      </Sheet>
      <SettingsSheet visible={sheet === 'settings'} onClose={() => setSheet(null)} />
    </Screen>
  );
}

/** The worked solution: an AI-written one checked against NTA's key, or Learnivo's own explanation. */
function SolutionPanel({ item, scale }: { item: PyqItem; scale: number }) {
  const { c } = useTheme();
  const [loaded, setLoaded] = useState<{ id: string; text: string | null } | null>(null);
  const text = item.own ? item.own.explanation : !item.checkedSolution ? null : loaded?.id === item.id ? loaded.text : undefined;
  useEffect(() => {
    if (!item.official || !item.checkedSolution) return;
    let live = true;
    void loadPaperSolutions(item.official.paper.id).then((all) => live && setLoaded({ id: item.id, text: all[item.id] ?? null }));
    return () => {
      live = false;
    };
  }, [item]);
  if (text === undefined) return <T tone="muted">Loading the solution…</T>;
  if (!text) {
    return (
      <Card testID="pyq-no-solution">
        <T variant="bodyStrong">No checked solution yet</T>
        <T tone="muted">NTA publishes answers only. Learnivo shows an AI-written worked solution only when its final answer matches NTA’s key, and there isn’t one for this question yet (or it can’t load offline). Try students’ solutions, or ask the AI tutor.</T>
      </Card>
    );
  }
  return (
    <Stack gap={space.xs} testID="pyq-solution">
      <Row gap={space.xs}>
        <Sparkles size={16} color={c.secondary} />
        <Badge label={item.official ? 'AI-written · answer matches NTA’s key' : 'Learnivo’s explanation'} tone="secondary" />
      </Row>
      <View style={{ transform: [{ scale: 1 }] }}>
        <Markdown source={text} compact={scale < 1} />
      </View>
      {item.official ? (
        <T variant="small" tone="muted">
          Written by an AI model and checked only on its final answer, so a step can still be wrong. Report it if you spot one.
        </T>
      ) : null}
    </Stack>
  );
}

function SettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const settings = usePyqSettings((s) => s.settings);
  const update = usePyqSettings((s) => s.update);
  const sizes: { value: TextSize; label: string }[] = [
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
    { value: 'large', label: 'Large' },
    { value: 'xlarge', label: 'Extra large' },
  ];
  return (
    <Sheet visible={visible} title="Question settings" onClose={onClose}>
      <T variant="smallStrong" tone="muted">
        NOTES AND SOLUTIONS
      </T>
      <Toggle label="Always show my note" value={settings.showNote} onValueChange={(v) => update({ showNote: v })} />
      <Toggle label="Open attempted questions on the solution" value={settings.solutionMode} onValueChange={(v) => update({ solutionMode: v })} />
      <T variant="smallStrong" tone="muted">
        PRACTICE
      </T>
      <Toggle label="Start the timer automatically" value={settings.autoTimer} onValueChange={(v) => update({ autoTimer: v })} />
      <Toggle label="Don’t show the correct answer straight away" value={settings.hideAnswer} onValueChange={(v) => update({ hideAnswer: v })} />
      <T variant="smallStrong" tone="muted">
        TEXT SIZE
      </T>
      <Row wrap>
        {sizes.map((s) => (
          <Chip key={s.value} label={s.label} selected={settings.textSize === s.value} onPress={() => update({ textSize: s.value })} testID={`pyq-size-${s.value}`} />
        ))}
      </Row>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 1, padding: space.sm },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, minHeight: 44 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'space-between' },
  option: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1.5, borderRadius: radius.lg, padding: space.sm, minHeight: 56 },
  letter: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  columns: { flexDirection: 'row', gap: space.lg, alignItems: 'flex-start' },
  side: { flex: 1, borderLeftWidth: 1, paddingLeft: space.lg },
});
