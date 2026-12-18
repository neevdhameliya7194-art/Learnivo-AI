/** A question row in PYQ lists, and opening the question screen on a list (ADR-279). */
import { PYQ_FORMAT_LABEL, pyqChapter, type PyqItem, type QuestionSort } from '@learnivo/shared';
import { router } from 'expo-router';
import { Bookmark, CheckCircle2, XCircle } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Row, T } from '@/components/ui/core';
import { usePyqProgress } from '@/services/pyqProgress';
import { usePyqSession } from '@/services/pyqSession';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

export const QUESTION_SORTS: { value: QuestionSort; label: string }[] = [
  { value: 'year-new', label: 'Year (new to old)' },
  { value: 'year-old', label: 'Year (old to new)' },
  { value: 'practised-new', label: 'Last practised (new to old)' },
  { value: 'practised-old', label: 'Last practised (old to new)' },
];

/** Opens the question screen on `items`, starting at `start`. */
export function openQuestions(exam: PyqItem['exam'], title: string, items: readonly PyqItem[], start = 0, chapter?: string) {
  if (!items.length) return;
  usePyqSession.getState().set({ exam, title, ids: items.map((q) => q.id) });
  router.push({ pathname: '/pyq/question', params: { exam, i: String(start), qid: items[start]!.id, ...(chapter ? { chapter } : {}) } });
}

/** One question in a list: number, what kind it is, where it is from and how the student did. */
export function QuestionRow({ q, n, onPress }: { q: PyqItem; n: number; onPress: () => void }) {
  const { c } = useTheme();
  const p = usePyqProgress()[q.id];
  const kind = q.type === 'numeric' ? 'Numerical' : 'Single correct';
  const topic = pyqChapter(q.chapter)?.topics[q.topic ?? -1];
  const preview = q.own ? q.own.prompt : `${topic ?? pyqChapter(q.chapter)?.name ?? 'Question'} · ${kind} · Q${q.official!.question.ref.n} of NTA’s paper`;
  const status = p?.status === 'correct' ? 'Got right' : p?.status === 'incorrect' ? 'Got wrong' : 'Not attempted';
  const level = q.difficulty[0]!.toUpperCase() + q.difficulty.slice(1);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" testID={`pyq-q-${q.id}`} style={[styles.row, { borderColor: c.border, backgroundColor: c.card }]}>
      <T variant="smallStrong" tone="muted" style={{ width: 24 }}>
        {n}
      </T>
      <View style={{ flex: 1, gap: 4 }}>
        <T numberOfLines={3}>{preview}</T>
        <T variant="small" tone="muted">
          {q.source}
        </T>
        <Row gap={space.xs} wrap>
          {q.own ? <Badge label={kind} tone="muted" /> : null}
          <Badge label={level} tone={q.difficulty === 'tough' ? 'danger' : q.difficulty === 'easy' ? 'accent' : 'warning'} />
          {q.formats.slice(0, 2).map((f) => (
            <Badge key={f} label={PYQ_FORMAT_LABEL[f]} tone="secondary" />
          ))}
        </Row>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 6 }}>
        {p?.status ? (
          <Row gap={4}>
            {p.status === 'correct' ? <CheckCircle2 size={16} color={c.success} /> : <XCircle size={16} color={c.danger} />}
            <T variant="small" tone={p.status === 'correct' ? 'success' : 'danger'}>
              {status}
            </T>
          </Row>
        ) : null}
        {p?.bookmarked ? (
          <Row gap={4}>
            <Bookmark size={14} color={c.accent} fill={c.accent} />
            <T variant="small" tone="accent">
              Saved
            </T>
          </Row>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, borderWidth: 1, borderRadius: radius.lg, padding: space.sm, minHeight: 56 },
});
