import {
  PYQ_EXAMS,
  PYQ_SUBJECT_LABEL,
  pickTest,
  pyqChapter,
  pyqChaptersFor,
  pyqItems,
  pyqYears,
  recommendedMinutes,
  testPool,
  type PyqSubject,
  type TestSource,
} from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { AlertCircle, Bookmark, ChevronDown, ChevronUp, ListChecks, Pencil, Timer, XCircle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChoiceTiles } from '@/components/pyq/PyqUi';
import { Button, Card, Chip, EmptyState, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { Sheet } from '@/components/ui/Sheet';
import { usePyqProgress } from '@/services/pyqProgress';
import { startPyqTest } from '@/services/pyqTests';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const SOURCES: { value: TestSource; label: string; icon: typeof ListChecks }[] = [
  { value: 'all', label: 'All Qs', icon: ListChecks },
  { value: 'incorrect', label: 'Incorrect Qs', icon: XCircle },
  { value: 'unattempted', label: 'Unattempted Qs', icon: AlertCircle },
  { value: 'bookmarked', label: 'Bookmarked Qs', icon: Bookmark },
];

/** Create your own test (ADR-279): from a chapter, or from chapters you pick, timed and marked like the exam. */
export default function PyqTestScreen() {
  const params = useLocalSearchParams<{ exam?: string; chapter?: string; subject?: string; from?: string }>();
  const exam = PYQ_EXAMS.find((e) => e.id === params.exam);
  const fixed = params.chapter ? pyqChapter(String(params.chapter)) : undefined;
  const { c } = useTheme();
  const progress = usePyqProgress();
  const [source, setSource] = useState<TestSource>((SOURCES.some((s) => s.value === params.from) ? params.from : 'all') as TestSource);
  const [subject, setSubject] = useState<PyqSubject | null>((params.subject as PyqSubject) ?? exam?.subjects[0] ?? null);
  const [chosen, setChosen] = useState<string[]>(fixed ? [fixed.id] : []);
  const [count, setCount] = useState('');
  const [minutes, setMinutes] = useState<string | null>(null);
  const [years, setYears] = useState<number[]>([]);
  const [yearSheet, setYearSheet] = useState(false);

  const all = useMemo(() => (exam ? pyqItems(exam.id) : []), [exam]);
  const inChapters = useMemo(() => all.filter((q) => chosen.includes(q.chapter)), [all, chosen]);
  const counts = useMemo(() => Object.fromEntries(SOURCES.map((s) => [s.value, testPool(inChapters, progress, s.value, years).length])) as Record<TestSource, number>, [inChapters, progress, years]);
  if (!exam) {
    return (
      <Screen title="Create your own test" back>
        <EmptyState icon={Timer} title="Exam not found" action="All exams" onAction={() => router.replace('/pyq')} />
      </Screen>
    );
  }
  const pool = testPool(inChapters, progress, source, years);
  const n = Math.min(pool.length, Math.max(0, Math.floor(Number(count) || 0)));
  const recommended = n ? recommendedMinutes(n, exam.paper) : 0;
  const mins = minutes === null ? recommended : Math.max(1, Math.min(600, Math.floor(Number(minutes) || 0)));
  const allYears = pyqYears(exam.id);
  const chapterList = subject ? pyqChaptersFor(exam.id, subject).filter((ch) => all.some((q) => q.chapter === ch.id)) : [];
  const names = chosen.map((id) => pyqChapter(id)?.name ?? id);

  const generate = () => {
    if (!n) return;
    try {
      const picked = pickTest(pool, n);
      const title = `${exam.name} · ${names.length === 1 ? names[0] : `${names.length} chapters`} test`;
      const mock = startPyqTest(exam.id, title, picked, mins);
      router.replace({ pathname: '/mock/[id]', params: { id: mock.id } });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start the test.', 'error');
    }
  };

  return (
    <Screen
      title="Create your own test"
      subtitle={exam.name}
      back
      footer={
        <View style={[styles.footer, { borderColor: c.border, backgroundColor: c.bgElevated }]}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="smallStrong">Test preview</T>
            <T variant="small" tone="muted" testID="pyq-test-preview">{`${years.length ? years.join(', ') : 'All years'} · ${n} Qs · ${mins} min`}</T>
          </Row>
          <T variant="small" tone="muted" numberOfLines={1}>
            {names.length ? names.join(' · ') : 'No chapter chosen'}
          </T>
          <Button title="Generate test" onPress={generate} disabled={!n} testID="pyq-test-generate" />
        </View>
      }>
      <SectionHeader title="Create test from" />
      <ChoiceTiles multi={false} choices={SOURCES.map((s) => ({ value: s.value, label: s.label, icon: s.icon, detail: `${counts[s.value]} Qs` }))} selected={[source]} onToggle={setSource} testID="pyq-test-from" />

      {!fixed ? (
        <Card testID="pyq-test-chapters">
          <Stack gap={space.sm}>
            <T variant="bodyStrong">{`Chapters (${chosen.length} chosen)`}</T>
            <Row wrap>
              {exam.subjects.map((s) => (
                <Chip key={s} label={PYQ_SUBJECT_LABEL[s]} selected={subject === s} onPress={() => setSubject(s)} testID={`pyq-test-subject-${s}`} />
              ))}
            </Row>
            <Button
              title={chapterList.every((ch) => chosen.includes(ch.id)) ? 'Clear all' : 'Select all'}
              variant="ghost"
              size="sm"
              style={{ alignSelf: 'flex-start' }}
              onPress={() => {
                const ids = chapterList.map((ch) => ch.id);
                setChosen(ids.every((id) => chosen.includes(id)) ? chosen.filter((id) => !ids.includes(id)) : [...new Set([...chosen, ...ids])]);
              }}
              testID="pyq-test-all"
            />
            <ChoiceTiles choices={chapterList.map((ch) => ({ value: ch.id, label: ch.name }))} selected={chosen} onToggle={(id) => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])} testID="pyq-test-ch" />
          </Stack>
        </Card>
      ) : null}

      <Card>
        <Stack gap={space.sm}>
          <T variant="bodyStrong">Number of questions</T>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" tone="muted">{`Available: ${pool.length} Qs`}</T>
            <Pressable onPress={() => setCount(String(pool.length))} accessibilityRole="button" accessibilityLabel="Select all Qs" style={styles.link} testID="pyq-test-select-all">
              <T variant="smallStrong" tone="accent">
                Select all Qs
              </T>
            </Pressable>
          </Row>
          <Input value={count} onChangeText={(t) => setCount(t.replace(/[^0-9]/g, '').slice(0, 4))} keyboardType="number-pad" placeholder={pool.length ? `1 to ${pool.length}` : 'No questions available'} accessibilityLabel="Number of questions" testID="pyq-test-count" />
        </Stack>
      </Card>

      <Card>
        <Stack gap={space.sm}>
          <T variant="bodyStrong">Test duration</T>
          <T variant="small" tone="muted">{`Recommended time: ${recommended} min (${exam.name} pace)`}</T>
          <Row>
            <View style={{ flex: 1 }}>
              <Input value={minutes ?? String(recommended)} onChangeText={(t) => setMinutes(t.replace(/[^0-9]/g, '').slice(0, 3))} keyboardType="number-pad" accessibilityLabel="Test duration in minutes" testID="pyq-test-minutes" />
            </View>
            <Pencil size={18} color={c.textMuted} />
          </Row>
        </Stack>
      </Card>

      {allYears.length ? (
        <Card>
          <Stack gap={space.sm}>
            <T variant="bodyStrong">Years of papers to include</T>
            <Button title={years.length ? years.join(', ') : 'All years'} icon={yearSheet ? ChevronUp : ChevronDown} variant="secondary" onPress={() => setYearSheet(true)} testID="pyq-test-years" />
            <T variant="small" tone="muted">
              If none is chosen, the test uses every year.
            </T>
          </Stack>
        </Card>
      ) : null}

      <T variant="small" tone="muted">{`Marked like ${exam.name}: +${exam.marks.right} for a right answer, ${exam.marks.wrong} for a wrong one.`}</T>

      <Sheet visible={yearSheet} title="Years" onClose={() => setYearSheet(false)}>
        <ChoiceTiles choices={allYears.map((y) => ({ value: y, label: `${exam.name} ${y}` }))} selected={years} onToggle={(y) => setYears(years.includes(y) ? years.filter((x) => x !== y) : [...years, y])} testID="pyq-test-year" />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { borderTopWidth: 1, padding: space.md, gap: space.xs, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  link: { minHeight: 44, justifyContent: 'center' },
});
