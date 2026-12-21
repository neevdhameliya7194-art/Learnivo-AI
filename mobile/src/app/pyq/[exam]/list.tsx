import { filterQuestions, PYQ_EXAMS, PYQ_SUBJECT_LABEL, pyqChapter, pyqItems, type PyqSubject, type QuestionFilter } from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowUpDown, Bookmark, Timer, XCircle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ChipRow } from '@/components/pyq/PyqUi';
import { openQuestions, QuestionRow } from '@/components/pyq/QuestionRow';
import { Button, Chip, EmptyState, Row, Screen, Stack, T } from '@/components/ui/core';
import { usePyqProgress } from '@/services/pyqProgress';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** My mistakes or my bookmarks (ADR-279), for a chapter, a subject or a whole exam. */
export default function PyqListScreen() {
  const params = useLocalSearchParams<{ exam?: string; mode?: string; chapter?: string; subject?: string }>();
  const exam = PYQ_EXAMS.find((e) => e.id === params.exam);
  const mode = params.mode === 'bookmarks' ? 'bookmarks' : 'mistakes';
  const chapter = params.chapter ? pyqChapter(String(params.chapter)) : undefined;
  const subject = params.subject as PyqSubject | undefined;
  const { c } = useTheme();
  const progress = usePyqProgress();
  const [year, setYear] = useState<number | null>(null);
  const [newest, setNewest] = useState(false);

  const pool = useMemo(() => (exam ? pyqItems(exam.id).filter((q) => (chapter ? q.chapter === chapter.id : subject ? q.subject === subject : true)) : []), [exam, chapter, subject]);
  const base: QuestionFilter = mode === 'bookmarks' ? { bookmarked: true } : { status: ['incorrect'] };
  const all = useMemo(() => filterQuestions(pool, progress, { ...base, sort: newest ? 'practised-new' : 'practised-old' }), [pool, progress, base.bookmarked, base.status?.[0], newest]); // eslint-disable-line react-hooks/exhaustive-deps
  const years = [...new Set(all.flatMap((q) => (q.year ? [q.year] : [])))].sort((a, b) => b - a);
  const shown = year ? all.filter((q) => q.year === year) : all;

  if (!exam) {
    return (
      <Screen title="Questions" back>
        <EmptyState icon={XCircle} title="Exam not found" action="All exams" onAction={() => router.replace('/pyq')} />
      </Screen>
    );
  }
  const where = chapter?.name ?? (subject ? PYQ_SUBJECT_LABEL[subject] : exam.name);
  const title = mode === 'bookmarks' ? 'My bookmarks' : 'My mistakes';

  return (
    <Screen title={title} subtitle={`${exam.name}${chapter || subject ? ` · ${where}` : ''}`} back>
      {all.length === 0 ? (
        <EmptyState
          icon={mode === 'bookmarks' ? Bookmark : XCircle}
          title={mode === 'bookmarks' ? 'No bookmarks yet' : 'No mistakes here'}
          body={mode === 'bookmarks' ? 'Tap the bookmark on a question to keep it here.' : 'Questions you get wrong appear here until you get them right.'}
        />
      ) : (
        <>
          <ChipRow>
            <Chip label="All" selected={year === null} onPress={() => setYear(null)} testID="pyq-list-all" />
            {years.map((y) => (
              <Chip key={y} label={String(y)} selected={year === y} onPress={() => setYear(y)} testID={`pyq-list-${y}`} />
            ))}
          </ChipRow>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" tone="muted" testID="pyq-list-count">{`Showing ${year ? `${shown.length} of ${all.length}` : `all Qs (${all.length})`}`}</T>
            <Pressable onPress={() => setNewest((v) => !v)} accessibilityRole="button" accessibilityLabel={`Sort: ${newest ? 'New to old' : 'Old to new'}`} style={styles.sort} testID="pyq-list-sort">
              <ArrowUpDown size={16} color={c.accent} />
              <T variant="smallStrong" tone="accent">
                {newest ? 'New to old' : 'Old to new'}
              </T>
            </Pressable>
          </Row>
          <Row>
            <Button title={mode === 'bookmarks' ? 'Practise bookmarks' : 'Practise mistakes'} onPress={() => openQuestions(exam.id, `${exam.name} › ${title}`, shown, 0)} style={{ flex: 1 }} testID="pyq-list-practise" />
            <Button
              title="Test on these"
              icon={Timer}
              variant="secondary"
              onPress={() => router.push({ pathname: '/pyq/[exam]/test', params: { exam: exam.id, from: mode === 'bookmarks' ? 'bookmarked' : 'incorrect', ...(chapter ? { chapter: chapter.id } : {}), ...(subject ? { subject } : {}) } })}
              style={{ flex: 1 }}
              testID="pyq-list-test"
            />
          </Row>
          <Stack gap={space.xs}>
            {shown.map((q, i) => (
              <QuestionRow key={q.id} q={q} n={i + 1} onPress={() => openQuestions(exam.id, `${exam.name} › ${title}`, shown, i)} />
            ))}
          </Stack>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sort: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: space.xs },
});
