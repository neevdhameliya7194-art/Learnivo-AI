import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, CheckCircle2, Circle, Flame, Play, SearchX, XCircle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import {
  chapterProgress,
  filterOfficial,
  officialBank,
  officialChapterById,
  officialPaperTitle,
  officialYears,
  type OfficialBankEntry,
  type PyqStatusFilter,
  type PyqTypeFilter,
} from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, ProgressBar, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { startChapterPractice } from '@/services/officialPapers';
import { usePyqProgress } from '@/services/pyqProgress';
import { markTried, recordTool } from '@/services/toolUsage';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const STATUS: { value: PyqStatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unattempted', label: 'Not attempted' },
  { value: 'incorrect', label: 'Got wrong' },
  { value: 'correct', label: 'Got right' },
  { value: 'bookmarked', label: 'Bookmarked' },
];
const TYPES: { value: PyqTypeFilter; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'mcq', label: 'MCQ' },
  { value: 'numeric', label: 'Numerical' },
];
const SHOWN = 40;

/** One chapter's official questions, filtered by year, type and the student's own progress (ADR-278). */
export default function PyqChapterScreen() {
  const { chapter = '' } = useLocalSearchParams<{ chapter: string }>();
  const info = officialChapterById(chapter);
  const progress = usePyqProgress();
  const all = useMemo(() => officialBank().filter((e) => e.chapter === chapter), [chapter]);
  const [year, setYear] = useState<number | null>(null);
  const [status, setStatus] = useState<PyqStatusFilter>('all');
  const [type, setType] = useState<PyqTypeFilter>('all');
  const [more, setMore] = useState(false);
  const shown = filterOfficial(all, progress, { years: year ? [year] : undefined, status, type });
  const p = chapterProgress(all, progress);

  if (!info || !all.length) {
    return (
      <Screen title="Chapter-wise PYQs" back>
        <EmptyState icon={SearchX} title="Chapter not found" body="This chapter has no official questions in Learnivo." action="All chapters" onAction={() => router.replace('/pyq')} />
      </Screen>
    );
  }

  const practise = (firstQid?: string) => {
    try {
      recordTool('pyq');
      markTried('pyq');
      const id = startChapterPractice(`${info.name} · JEE Main PYQs`, shown, firstQid);
      router.push({ pathname: '/quiz/[id]', params: { id, autostart: '1' } });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start practice.');
    }
  };

  return (
    <Screen title={info.name} subtitle={`JEE Main · ${all.length} official ${all.length === 1 ? 'question' : 'questions'}`} back>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={6}>
            {info.often ? <Badge label="Often asked" tone="warning" /> : null}
            <Badge label={`${p.attempted} of ${p.total} attempted`} tone="muted" />
            {p.accuracy === null ? null : <Badge label={`${Math.round(p.accuracy * 100)}% right`} tone={p.accuracy >= 0.6 ? 'accent' : 'warning'} />}
          </Row>
          <ProgressBar value={p.total ? p.attempted / p.total : 0} label={`${info.name}: ${p.attempted} of ${p.total} attempted`} />
        </Stack>
      </Card>

      <Stack gap={space.sm}>
        <T variant="smallStrong">Year</T>
        <Row wrap>
          <Chip label="All years" selected={year === null} onPress={() => setYear(null)} testID="pyq-year-all" />
          {officialYears().map((y) => (
            <Chip key={y} label={String(y)} selected={year === y} onPress={() => setYear(y)} testID={`pyq-year-${y}`} />
          ))}
        </Row>
        <T variant="smallStrong">Your progress</T>
        <Row wrap>
          {STATUS.map((s) => (
            <Chip key={s.value} label={s.label} selected={status === s.value} onPress={() => setStatus(s.value)} testID={`pyq-status-${s.value}`} />
          ))}
        </Row>
        <Row wrap>
          {TYPES.map((t) => (
            <Chip key={t.value} label={t.label} selected={type === t.value} onPress={() => setType(t.value)} testID={`pyq-type-${t.value}`} />
          ))}
        </Row>
      </Stack>

      {shown.length ? (
        <Button title={`Practise ${shown.length} ${shown.length === 1 ? 'question' : 'questions'}`} icon={Play} onPress={() => practise()} testID="pyq-practise" />
      ) : (
        <EmptyState icon={SearchX} title="No questions match" body={status === 'bookmarked' ? 'Bookmark a question while practising and it appears here.' : 'Try another year or progress filter.'} />
      )}

      {shown.length ? <SectionHeader title={`${shown.length} ${shown.length === 1 ? 'question' : 'questions'}`} /> : null}
      <Stack gap={space.xs}>
        {(more ? shown : shown.slice(0, SHOWN)).map((e) => (
          <QuestionRow key={e.question.ref.qid} entry={e} onPress={() => practise(e.question.ref.qid)} />
        ))}
      </Stack>
      {!more && shown.length > SHOWN ? <Button title={`Show all ${shown.length}`} variant="ghost" onPress={() => setMore(true)} testID="pyq-more" /> : null}
      {info.often ? (
        <Row gap={6}>
          <Flame size={14} color="#F97316" />
          <T variant="caption" tone="faint" style={{ flex: 1 }}>
            Often asked: listed among the most repeated chapters in common weightage analyses. It changes every year.
          </T>
        </Row>
      ) : null}
    </Screen>
  );
}

function QuestionRow({ entry, onPress }: { entry: OfficialBankEntry; onPress: () => void }) {
  const { c } = useTheme();
  const progress = usePyqProgress()[entry.question.ref.qid];
  const q = entry.question;
  const Icon = progress?.status === 'correct' ? CheckCircle2 : progress?.status === 'incorrect' ? XCircle : Circle;
  const tint = progress?.status === 'correct' ? c.success : progress?.status === 'incorrect' ? c.danger : c.textFaint;
  const statusText = progress?.status === 'correct' ? 'Got right' : progress?.status === 'incorrect' ? 'Got wrong' : 'Not attempted';
  const where = `${officialPaperTitle(entry.paper)} · Q${q.ref.n}`;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint="Practise from this question"
      testID={`pyq-q-${q.ref.qid}`}
      style={({ pressed }) => [s.row, { borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.75 : 1 }]}
    >
      <Icon size={18} color={tint} />
      <Stack gap={2} style={{ flex: 1 }}>
        <T variant="smallStrong">{where}</T>
        <T variant="caption" tone="muted">{`${q.type === 'numeric' ? 'Numerical answer' : 'Multiple choice'} · ${statusText}${progress?.bookmarked ? ' · Bookmarked' : ''}`}</T>
      </Stack>
      {progress?.bookmarked ? <Bookmark size={16} color={c.accent} /> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 10, minHeight: 52 },
});
