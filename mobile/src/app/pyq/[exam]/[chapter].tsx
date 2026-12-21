import {
  filterQuestions,
  ncertLinks,
  studyPackCounts,
  formatCounts,
  PYQ_EXAMS,
  PYQ_FORMAT_LABEL,
  pyqChapter,
  pyqItems,
  pyqYears,
  topicCounts,
  type PyqDifficulty,
  type PyqFormat,
  type PyqItem,
  type QuestionFilter,
  type QuestionStatus,
} from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ArrowUpDown, BarChart3, AlertTriangle, BookOpen, Bookmark, ChevronRight, ExternalLink, History, Layers, NotebookPen, NotebookText, Sigma, Play, SearchX, SlidersHorizontal, Sparkles, Timer, X, XCircle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BottomBar, ChipRow, ChoiceTiles, FilterSection, FilterSheet } from '@/components/pyq/PyqUi';
import { openQuestions, QUESTION_SORTS, QuestionRow } from '@/components/pyq/QuestionRow';
import { Badge, Button, Card, Chip, EmptyState, ProgressBar, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { Sheet } from '@/components/ui/Sheet';
import { usePyqProgress } from '@/services/pyqProgress';
import { packKey, useStudyPack } from '@/services/studyPacks';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const PAGE = 25;
const DIFFICULTIES: { value: PyqDifficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'tough', label: 'Tough' },
];
const STATUSES: { value: QuestionStatus; label: string }[] = [
  { value: 'correct', label: 'Correct' },
  { value: 'incorrect', label: 'Incorrect' },
  { value: 'unattempted', label: 'Unattempted' },
];
const toggle = <V,>(xs: readonly V[] | undefined, v: V): V[] => ((xs ?? []).includes(v) ? (xs ?? []).filter((x) => x !== v) : [...(xs ?? []), v]);

/** One chapter's questions (ADR-279): all or by topic, with filters, practice and tests. */
export default function PyqChapterScreen() {
  const params = useLocalSearchParams<{ exam?: string; chapter?: string }>();
  const exam = PYQ_EXAMS.find((e) => e.id === params.exam);
  const chapter = pyqChapter(String(params.chapter ?? ''));
  const { c } = useTheme();
  const progress = usePyqProgress();
  const [tab, setTab] = useState<'all' | 'topics' | 'study'>('all');
  const [filter, setFilter] = useState<QuestionFilter>({ sort: 'year-new' });
  const [draft, setDraft] = useState<QuestionFilter>(filter);
  const [sheet, setSheet] = useState<'filters' | 'sort' | 'years' | 'status' | 'difficulty' | 'analysis' | null>(null);
  const [shownCount, setShownCount] = useState(PAGE);

  const items = useMemo(() => (exam && chapter ? pyqItems(exam.id).filter((q) => q.chapter === chapter.id) : []), [exam, chapter]);
  const shown = useMemo(() => filterQuestions(items, progress, filter), [items, progress, filter]);
  const years = exam ? pyqYears(exam.id) : [];
  const formats = useMemo(() => formatCounts(items), [items]);
  const topics = useMemo(() => (chapter ? topicCounts(chapter, items) : []), [chapter, items]);

  if (!exam || !chapter) {
    return (
      <Screen title="Chapter" back>
        <EmptyState icon={SearchX} title="Chapter not found" action="All chapters" onAction={() => router.replace('/pyq')} />
      </Screen>
    );
  }

  const attempted = items.filter((q) => progress[q.id]?.status).length;
  const correct = items.filter((q) => progress[q.id]?.status === 'correct').length;
  const active =
    (filter.difficulty?.length ?? 0) + (filter.type?.length ?? 0) + (filter.formats?.length ?? 0) + (filter.status?.length ?? 0) + (filter.years?.length ?? 0) + (filter.hideAttempted ? 1 : 0) + (filter.topic != null && filter.topic >= 0 ? 1 : 0);
  const title = `${exam.name} › ${chapter.name}`;
  const recentYears = years.slice(0, 5);
  const recent = recentYears.length ? items.filter((q) => q.year !== null && recentYears.includes(q.year)) : [];
  const numericals = items.filter((q) => q.type === 'numeric');
  const quick = (f: QuestionFilter) => {
    setFilter({ sort: filter.sort, ...f });
    setShownCount(PAGE);
    setTab('all');
  };
  const sortLabel = QUESTION_SORTS.find((s) => s.value === (filter.sort ?? 'year-new'))!.label;

  return (
    <Screen
      title={chapter.name}
      subtitle={`${exam.name} · Class ${chapter.cls} · ${chapter.unit}`}
      back
      footer={
        <BottomBar
          actions={[
            { label: 'Test history', icon: History, onPress: () => router.push('/mock'), testID: 'pyq-history' },
            { label: 'Analysis', icon: BarChart3, onPress: () => setSheet('analysis'), testID: 'pyq-chapter-analysis' },
            { label: 'Bookmarks', icon: Bookmark, onPress: () => router.push({ pathname: '/pyq/[exam]/list', params: { exam: exam.id, mode: 'bookmarks', chapter: chapter.id } }), testID: 'pyq-bookmarks' },
            { label: 'Mistakes', icon: XCircle, onPress: () => router.push({ pathname: '/pyq/[exam]/list', params: { exam: exam.id, mode: 'mistakes', chapter: chapter.id } }), testID: 'pyq-mistakes' },
          ]}
        />
      }>
      <Segmented
        options={[
          { value: 'all', label: `All PYQs (${items.length})` },
          { value: 'topics', label: `Topic-wise (${chapter.topics.length})` },
          { value: 'study', label: 'Study' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'study' ? (
        <StudyMaterial chapterId={chapter.id} chapterName={chapter.name} examId={exam.id} examName={exam.name} />
      ) : items.length === 0 ? (
        <EmptyState icon={SearchX} title="No questions in this chapter yet" body={exam.id === 'jee-main' ? 'NTA’s 2025–2026 papers had no question Learnivo sorted here.' : 'Learnivo’s practice bank has no question on this chapter yet.'} />
      ) : tab === 'topics' ? (
        <Stack gap={space.xs}>
          {topics.map((t) => (
            <Pressable
              key={t.topic}
              onPress={() => quick({ topic: t.topic })}
              disabled={!t.count}
              accessibilityRole="button"
              accessibilityState={{ disabled: !t.count }}
              accessibilityLabel={`${t.name}, ${t.count} questions${t.mustDo ? ', must do' : ''}`}
              testID={`pyq-topic-${t.topic}`}
              style={[styles.row, { borderColor: c.border, backgroundColor: c.card, opacity: t.count ? 1 : 0.55 }]}>
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">{t.name}</T>
                <T variant="small" tone="muted">{`${t.count} question${t.count === 1 ? '' : 's'}`}</T>
              </View>
              {t.mustDo ? <Badge label="Must do" tone="danger" /> : null}
              <ChevronRight size={18} color={c.textMuted} />
            </Pressable>
          ))}
          <T variant="small" tone="muted">
            “Must do” marks the topics asked most in this chapter. Topics were sorted by an AI model and may be off now and then.
          </T>
        </Stack>
      ) : (
        <>
          <Card testID="pyq-chapter-progress">
            <Stack gap={space.sm}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="bodyStrong">{`${attempted} of ${items.length} attempted`}</T>
                <T variant="small" tone="muted">
                  {attempted ? `${Math.round((correct / attempted) * 100)}% right` : 'Not started'}
                </T>
              </Row>
              <ProgressBar value={items.length ? attempted / items.length : 0} label={`${chapter.name}: ${attempted} of ${items.length} attempted`} />
              <T variant="caption" tone="muted">
                RECOMMENDED SETS
              </T>
              <ChipRow>
                {DIFFICULTIES.map((d) => {
                  const n = items.filter((q) => q.difficulty === d.value).length;
                  const set = d.value === 'easy' ? 'Beginner' : d.value === 'medium' ? 'Rank booster' : 'Advanced';
                  return n ? <Chip key={d.value} label={`${set} · ${d.label} (${n})`} selected={filter.difficulty?.length === 1 && filter.difficulty[0] === d.value} onPress={() => quick({ difficulty: [d.value] })} testID={`pyq-quick-${d.value}`} /> : null;
                })}
                {recent.length ? <Chip label={`Must do · last ${recentYears.length} years (${recent.length})`} onPress={() => quick({ years: recentYears })} testID="pyq-quick-recent" /> : null}
                {numericals.length ? <Chip label={`Top numericals (${numericals.length})`} onPress={() => quick({ type: ['numeric'] })} testID="pyq-quick-numeric" /> : null}
              </ChipRow>
            </Stack>
          </Card>

          <Row>
            <Button title="Practise" icon={Play} onPress={() => openQuestions(exam.id, title, shown, 0, chapter.id)} disabled={!shown.length} style={{ flex: 1 }} testID="pyq-practise" />
            <Button title="Chapter test" icon={Timer} variant="secondary" onPress={() => router.push({ pathname: '/pyq/[exam]/test', params: { exam: exam.id, chapter: chapter.id } })} style={{ flex: 1 }} testID="pyq-chapter-test" />
          </Row>

          <ChipRow testID="pyq-question-chips">
            <Chip label={active ? `Filters (${active})` : 'Filters'} icon={SlidersHorizontal} selected={active > 0} onPress={() => (setDraft(filter), setSheet('filters'))} testID="pyq-q-filters" />
            <Chip label="Hide attempted" selected={!!filter.hideAttempted} onPress={() => setFilter({ ...filter, hideAttempted: !filter.hideAttempted })} testID="pyq-hide-attempted" />
            {years.length ? <Chip label={filter.years?.length ? `Years (${filter.years.length})` : 'Years'} selected={!!filter.years?.length} onPress={() => setSheet('years')} testID="pyq-years" /> : null}
            <Chip label={filter.status?.length ? `Attempt status (${filter.status.length})` : 'Attempt status'} selected={!!filter.status?.length} onPress={() => setSheet('status')} testID="pyq-status" />
            <Chip label={filter.difficulty?.length ? `Difficulty (${filter.difficulty.length})` : 'Difficulty'} selected={!!filter.difficulty?.length} onPress={() => setSheet('difficulty')} testID="pyq-difficulty" />
            {formats.map((f) => (
              <Chip key={f.format} label={`${PYQ_FORMAT_LABEL[f.format]} ${f.count}`} selected={!!filter.formats?.includes(f.format)} onPress={() => setFilter({ ...filter, formats: toggle(filter.formats, f.format) })} testID={`pyq-format-${f.format}`} />
            ))}
          </ChipRow>

          {filter.topic != null && filter.topic >= 0 ? (
            <Row>
              <Chip label={`Topic: ${chapter.topics[filter.topic]}`} icon={X} selected onPress={() => setFilter({ ...filter, topic: null })} testID="pyq-topic-chip" />
            </Row>
          ) : null}

          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" tone="muted" testID="pyq-question-count">
              {active ? `Showing ${shown.length} of ${items.length} Qs` : `Showing all Qs (${Math.min(shownCount, shown.length)}/${shown.length})`}
            </T>
            <Pressable onPress={() => setSheet('sort')} accessibilityRole="button" accessibilityLabel={`Sort questions: ${sortLabel}`} style={styles.sort} testID="pyq-q-sort">
              <ArrowUpDown size={16} color={c.accent} />
              <T variant="smallStrong" tone="accent" numberOfLines={1}>
                {sortLabel}
              </T>
            </Pressable>
          </Row>

          {shown.length === 0 ? (
            <EmptyState icon={SlidersHorizontal} title="No questions match" body="Try clearing a filter." action="Clear filters" onAction={() => setFilter({ sort: filter.sort })} />
          ) : (
            <Stack gap={space.xs}>
              {shown.slice(0, shownCount).map((q, i) => (
                <QuestionRow key={q.id} q={q} n={i + 1} onPress={() => openQuestions(exam.id, title, shown, i, chapter.id)} />
              ))}
              {shown.length > shownCount ? <Button title={`Show ${Math.min(PAGE, shown.length - shownCount)} more`} variant="ghost" onPress={() => setShownCount((n) => n + PAGE)} testID="pyq-more" /> : null}
            </Stack>
          )}
        </>
      )}

      <Sheet visible={sheet === 'sort'} title="Sort questions" onClose={() => setSheet(null)}>
        <ChoiceTiles multi={false} choices={QUESTION_SORTS} selected={[filter.sort ?? 'year-new']} onToggle={(v) => (setFilter({ ...filter, sort: v }), setSheet(null))} testID="pyq-q-sort-option" />
      </Sheet>
      <Sheet visible={sheet === 'years'} title="Years" onClose={() => setSheet(null)}>
        <ChoiceTiles choices={years.map((y) => ({ value: y, label: `${exam.name} ${y}` }))} selected={filter.years ?? []} onToggle={(v) => setFilter({ ...filter, years: toggle(filter.years, v) })} testID="pyq-year" />
      </Sheet>
      <Sheet visible={sheet === 'status'} title="Attempt status" onClose={() => setSheet(null)}>
        <ChoiceTiles choices={STATUSES} selected={filter.status ?? []} onToggle={(v) => setFilter({ ...filter, status: toggle(filter.status, v) })} testID="pyq-st" />
      </Sheet>
      <Sheet visible={sheet === 'difficulty'} title="Difficulty" onClose={() => setSheet(null)}>
        <ChoiceTiles choices={DIFFICULTIES} selected={filter.difficulty ?? []} onToggle={(v) => setFilter({ ...filter, difficulty: toggle(filter.difficulty, v) })} testID="pyq-diff" />
        <T variant="small" tone="muted">
          Difficulty is Learnivo’s estimate for each question.
        </T>
      </Sheet>
      <FilterSheet
        visible={sheet === 'filters'}
        onClose={() => setSheet(null)}
        onApply={() => {
          setFilter(draft);
          setShownCount(PAGE);
          setSheet(null);
        }}
        onClear={() => setDraft({ sort: 'year-new' })}>
        <FilterSection title="Sort by">
          <ChoiceTiles multi={false} choices={QUESTION_SORTS} selected={[draft.sort ?? 'year-new']} onToggle={(v) => setDraft({ ...draft, sort: v })} testID="pyq-qf-sort" />
        </FilterSection>
        <FilterSection title="Difficulty" onClear={() => setDraft({ ...draft, difficulty: [] })}>
          <ChoiceTiles choices={DIFFICULTIES} selected={draft.difficulty ?? []} onToggle={(v) => setDraft({ ...draft, difficulty: toggle(draft.difficulty, v) })} testID="pyq-qf-diff" />
        </FilterSection>
        <FilterSection title="Question type" onClear={() => setDraft({ ...draft, type: [] })}>
          <ChoiceTiles
            choices={[
              { value: 'mcq' as const, label: 'Single correct' },
              { value: 'numeric' as const, label: 'Numerical' },
            ]}
            selected={draft.type ?? []}
            onToggle={(v) => setDraft({ ...draft, type: toggle(draft.type, v) })}
            testID="pyq-qf-type"
          />
        </FilterSection>
        {formats.length ? (
          <FilterSection title="Question format" onClear={() => setDraft({ ...draft, formats: [] })}>
            <ChoiceTiles choices={formats.map((f) => ({ value: f.format, label: PYQ_FORMAT_LABEL[f.format], detail: String(f.count) }))} selected={draft.formats ?? []} onToggle={(v) => setDraft({ ...draft, formats: toggle<PyqFormat>(draft.formats, v) })} testID="pyq-qf-format" />
          </FilterSection>
        ) : null}
        <FilterSection title="Evaluation status" onClear={() => setDraft({ ...draft, status: [] })}>
          <ChoiceTiles choices={STATUSES} selected={draft.status ?? []} onToggle={(v) => setDraft({ ...draft, status: toggle(draft.status, v) })} testID="pyq-qf-status" />
        </FilterSection>
        {years.length ? (
          <FilterSection title="Years" onClear={() => setDraft({ ...draft, years: [] })}>
            <ChoiceTiles choices={years.map((y) => ({ value: y, label: String(y) }))} selected={draft.years ?? []} onToggle={(v) => setDraft({ ...draft, years: toggle(draft.years, v) })} testID="pyq-qf-year" />
          </FilterSection>
        ) : null}
      </FilterSheet>
      <Sheet visible={sheet === 'analysis'} title={`${chapter.name}: analysis`} onClose={() => setSheet(null)}>
        <ChapterAnalysis items={items} years={years} topics={topics} />
      </Sheet>
    </Screen>
  );
}

function ChapterAnalysis({ items, years, topics }: { items: readonly PyqItem[]; years: readonly number[]; topics: ReturnType<typeof topicCounts> }) {
  const { c } = useTheme();
  const count = (d: PyqDifficulty, xs: readonly PyqItem[]) => xs.filter((q) => q.difficulty === d).length;
  return (
    <Stack gap={space.md}>
      {years.length ? (
        <Stack gap={space.xs}>
          <T variant="bodyStrong">Questions by year</T>
          {years.map((y) => {
            const ys = items.filter((q) => q.year === y);
            return (
              <Row key={y} style={{ justifyContent: 'space-between' }}>
                <T>{y}</T>
                <T variant="small" tone="muted">{`${ys.length} Qs · easy ${count('easy', ys)} · medium ${count('medium', ys)} · tough ${count('tough', ys)}`}</T>
              </Row>
            );
          })}
        </Stack>
      ) : null}
      <Stack gap={space.xs}>
        <T variant="bodyStrong">Topics</T>
        <Row style={[styles.tableRow, { borderColor: c.border }]}>
          <T variant="smallStrong" style={{ flex: 1 }}>
            Topic
          </T>
          {['E', 'M', 'T', 'All'].map((h) => (
            <T key={h} variant="smallStrong" style={styles.cell}>
              {h}
            </T>
          ))}
        </Row>
        {topics.map((t) => {
          const ts = items.filter((q) => q.topic === t.topic);
          return (
            <Row key={t.topic} style={[styles.tableRow, { borderColor: c.border }]}>
              <T variant="small" style={{ flex: 1 }}>
                {t.name}
              </T>
              {[count('easy', ts), count('medium', ts), count('tough', ts), ts.length].map((v, i) => (
                <T key={i} variant="small" style={styles.cell}>
                  {v}
                </T>
              ))}
            </Row>
          );
        })}
        <T variant="small" tone="muted">
          E, M, T: easy, medium and tough, as Learnivo estimates them.
        </T>
      </Stack>
    </Stack>
  );
}

/** Study material for one chapter (ADR-280): NCERT's own chapter PDFs, and Learnivo's tools for this chapter. */
function StudyMaterial({ chapterId, chapterName, examId, examName }: { chapterId: string; chapterName: string; examId: string; examName: string }) {
  const { c } = useTheme();
  const ncert = ncertLinks(chapterId);
  const topic = `${chapterName} (${examName})`;
  const pack = useStudyPack(packKey(chapterId, examId));
  const n = pack.status === 'ready' ? studyPackCounts(pack.pack) : null;
  const open = (view: string) => router.push({ pathname: '/pyq/study', params: { chapter: chapterId, exam: examId, view } });
  const tiles = n
    ? [
        { view: 'notes', label: 'Short notes', sub: `${n.points} key points`, icon: NotebookText, tint: c.accent },
        { view: 'formulas', label: 'Formula sheet', sub: n.formulas ? `${n.formulas} formulas` : 'Facts chapter', icon: Sigma, tint: c.secondary },
        { view: 'cards', label: 'Flashcards', sub: `${n.cards} cards`, icon: Layers, tint: c.success },
        { view: 'traps', label: 'Exam traps', sub: `${n.traps} mistakes`, icon: AlertTriangle, tint: c.danger },
      ]
    : [];
  return (
    <Stack gap={space.md} testID="pyq-study">
      {n ? (
        <Stack gap={space.sm} testID="pyq-study-pack">
          <T variant="caption" tone="muted">
            LEARNIVO SHORT NOTES
          </T>
          <View style={styles.tiles}>
            {tiles.map((t) => (
              <Pressable key={t.view} onPress={() => open(t.view)} accessibilityRole="button" testID={`pyq-pack-${t.view}`} style={[styles.tile, { backgroundColor: c.card, borderColor: c.border }]}>
                <View style={[styles.tileIcon, { backgroundColor: t.tint }]}>
                  <t.icon size={20} color={c.bg} />
                </View>
                <T variant="bodyStrong">{t.label}</T>
                <T variant="small" tone="muted">
                  {t.sub}
                </T>
              </Pressable>
            ))}
          </View>
        </Stack>
      ) : null}
      <Card>
        <Stack gap={space.sm}>
          <Row gap={space.xs}>
            <BookOpen size={18} color={c.accent} />
            <T variant="bodyStrong">NCERT textbook</T>
          </Row>
          {ncert.length ? (
            ncert.map((l) => (
              <Pressable key={l.url} onPress={() => void WebBrowser.openBrowserAsync(l.url)} accessibilityRole="link" testID={`pyq-ncert-${l.cls}-${l.chapterNumber}`} style={[styles.row, { borderColor: c.border, backgroundColor: c.cardAlt }]}>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{`Ch ${l.chapterNumber} · ${l.chapterTitle}`}</T>
                  <T variant="small" tone="muted">{`NCERT ${l.book} · free PDF from ncert.nic.in`}</T>
                </View>
                <ExternalLink size={18} color={c.textMuted} />
              </Pressable>
            ))
          ) : (
            <T variant="small" tone="muted">
              This chapter isn’t in the current NCERT books (it was dropped, or it’s exam-only). Use the tools below.
            </T>
          )}
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.sm}>
          <T variant="bodyStrong">Make more with AI</T>
          <T variant="small" tone="muted">
            AI-written, from this chapter. Check it against your book; it can be wrong now and then.
          </T>
          <Button title="Revision notes" icon={NotebookPen} variant="secondary" onPress={() => router.push({ pathname: '/create', params: { topic, kinds: 'notes' } })} testID="pyq-study-notes" />
          <Button title="Flashcards" icon={Layers} variant="secondary" onPress={() => router.push({ pathname: '/create', params: { topic, kinds: 'flashcards' } })} testID="pyq-study-cards" />
          <Button title="Visualize this chapter" icon={Sparkles} variant="secondary" onPress={() => router.push({ pathname: '/visualize', params: { topic: chapterName } })} testID="pyq-study-visualize" />
        </Stack>
      </Card>
      <Button title="More free courses and books" icon={BookOpen} variant="ghost" onPress={() => router.push('/resources')} testID="pyq-study-resources" />
    </Stack>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexGrow: 1, flexBasis: '45%', minHeight: 112, borderRadius: radius.lg, borderWidth: 1, padding: space.md, gap: 4 },
  tileIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.lg, padding: space.sm, minHeight: 56 },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: space.xs, flexShrink: 1 },
  tableRow: { borderBottomWidth: 1, paddingVertical: 6 },
  cell: { width: 36, textAlign: 'right' },
});
