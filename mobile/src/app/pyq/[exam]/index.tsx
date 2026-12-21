import {
  attemptWeeks,
  filterChapters,
  IMPORTANCE_LABEL,
  PYQ_EXAMS,
  PYQ_SUBJECT_LABEL,
  PYQ_SUBJECT_SHORT,
  PYQ_UNITS,
  pyqChapterStats,
  pyqItems,
  pyqYears,
  STRENGTH_MIN_ATTEMPTS,
  type ChapterFilter,
  type ChapterImportance,
  type ChapterSort,
  type PyqDifficulty,
  type PyqExamId,
  type PyqSubject,
} from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowUp, ArrowUpDown, Atom, BarChart3, Bookmark, ChevronRight, FlaskConical, Leaf, PawPrint, Search, Sigma, SlidersHorizontal, X, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { BottomBar, ChipRow, ChoiceTiles, FilterSection, FilterSheet, WeekBars, examSummary } from '@/components/pyq/PyqUi';
import { Badge, Card, Chip, EmptyState, IconButton, Input, ProgressBar, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { Sheet } from '@/components/ui/Sheet';
import { usePyqProgress } from '@/services/pyqProgress';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Tab = PyqSubject | 'analysis';
const SUBJECT_ICON: Record<PyqSubject, LucideIcon> = { physics: Atom, chemistry: FlaskConical, maths: Sigma, zoology: PawPrint, botany: Leaf };
const SORTS: { value: ChapterSort; label: string }[] = [
  { value: 'default', label: 'Default (syllabus order)' },
  { value: 'az', label: 'Alphabetical (A–Z)' },
  { value: 'za', label: 'Alphabetical (Z–A)' },
  { value: 'importance-desc', label: 'Most asked first' },
  { value: 'importance-asc', label: 'Least asked first' },
];
const STRENGTHS = [
  { value: 'not-started', label: 'Not started' },
  { value: 'strong', label: 'Strong chapter' },
  { value: 'weak', label: 'Weak chapter' },
  { value: 'average', label: 'Average chapter' },
] as const;
type Strength = (typeof STRENGTHS)[number]['value'];
const IMPORTANCES: ChapterImportance[] = ['high-low', 'high-high', 'low-low', 'low-high'];

/** One exam's chapter-wise questions (ADR-279): subject tabs, chapter filters and an analysis tab. */
export default function PyqExamScreen() {
  const params = useLocalSearchParams<{ exam?: string; subject?: string }>();
  const exam = PYQ_EXAMS.find((e) => e.id === params.exam);
  const { c } = useTheme();
  const progress = usePyqProgress();
  const narrow = useWindowDimensions().width < 440;
  const [tab, setTab] = useState<Tab>((exam?.subjects.includes(params.subject as PyqSubject) ? params.subject : exam?.subjects[0]) as Tab);
  const [filter, setFilter] = useState<ChapterFilter>({ syllabus: 'all', sort: 'default' });
  const [draft, setDraft] = useState<ChapterFilter>(filter);
  const [sheet, setSheet] = useState<'filters' | 'sort' | 'unit' | null>(null);
  const [query, setQuery] = useState<string | null>(null);

  const subject = tab === 'analysis' ? null : tab;
  const stats = useMemo(() => (exam && subject ? pyqChapterStats(exam.id, subject, progress) : []), [exam, subject, progress]);
  const shown = useMemo(() => {
    if (!exam) return [];
    const list = filterChapters(stats, exam.id, filter);
    const q = query?.trim().toLowerCase();
    return q ? list.filter((s) => s.chapter.name.toLowerCase().includes(q) || s.chapter.topics.some((t) => t.toLowerCase().includes(q))) : list;
  }, [stats, exam, filter, query]);

  if (!exam) {
    return (
      <Screen title="Chapter-wise PYQs" back>
        <EmptyState icon={Search} title="Exam not found" action="All exams" onAction={() => router.replace('/pyq')} />
      </Screen>
    );
  }
  const continueWith = [...stats].filter((s) => s.lastAt).sort((a, b) => b.lastAt!.localeCompare(a.lastAt!))[0];
  const active = (filter.cls ? 1 : 0) + (filter.unit ? 1 : 0) + (filter.strength?.length ?? 0) + (filter.importance?.length ?? 0) + (filter.syllabus && filter.syllabus !== 'all' ? 1 : 0);
  const toggleStrength = (v: Strength, f: ChapterFilter): ChapterFilter => {
    const cur = f.strength ?? [];
    return { ...f, strength: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] };
  };
  const openChapter = (id: string) => router.push({ pathname: '/pyq/[exam]/[chapter]', params: { exam: exam.id, chapter: id } });

  return (
    <Screen
      title={exam.name}
      subtitle={examSummary(exam.id)}
      back
      right={<IconButton icon={query === null ? Search : X} label={query === null ? 'Search chapters' : 'Close search'} onPress={() => setQuery(query === null ? '' : null)} testID="pyq-search" />}
      footer={
        subject ? (
          <BottomBar
            actions={[
              { label: `${PYQ_SUBJECT_SHORT[subject]} bookmarks`, icon: Bookmark, onPress: () => router.push({ pathname: '/pyq/[exam]/list', params: { exam: exam.id, mode: 'bookmarks', subject } }), testID: 'pyq-subject-bookmarks' },
              { label: `${PYQ_SUBJECT_SHORT[subject]} mistakes`, icon: X, onPress: () => router.push({ pathname: '/pyq/[exam]/list', params: { exam: exam.id, mode: 'mistakes', subject } }), testID: 'pyq-subject-mistakes' },
              { label: `${PYQ_SUBJECT_SHORT[subject]} analysis`, icon: BarChart3, onPress: () => setTab('analysis'), testID: 'pyq-subject-analysis' },
            ]}
          />
        ) : undefined
      }>
      <Segmented options={[...exam.subjects.map((s) => ({ value: s as Tab, label: narrow ? PYQ_SUBJECT_SHORT[s] : PYQ_SUBJECT_LABEL[s], icon: SUBJECT_ICON[s] })), { value: 'analysis' as Tab, label: 'Analysis', icon: BarChart3 }]} value={tab} onChange={setTab} />

      {tab === 'analysis' ? (
        <Analysis exam={exam.id} />
      ) : (
        <>
          {query !== null ? <Input value={query} onChangeText={setQuery} placeholder="Search chapters and topics" accessibilityLabel="Search chapters and topics" autoFocus testID="pyq-search-input" /> : null}
          <ChipRow testID="pyq-chapter-chips">
            <Chip label={active ? `Filters (${active})` : 'Filters'} icon={SlidersHorizontal} selected={active > 0} onPress={() => (setDraft(filter), setSheet('filters'))} testID="pyq-filters" />
            <Chip label="All classes" selected={!filter.cls} onPress={() => setFilter({ ...filter, cls: null })} testID="pyq-class-all" />
            <Chip label="Class 11" selected={filter.cls === 11} onPress={() => setFilter({ ...filter, cls: 11 })} testID="pyq-class-11" />
            <Chip label="Class 12" selected={filter.cls === 12} onPress={() => setFilter({ ...filter, cls: 12 })} testID="pyq-class-12" />
            <Chip label={filter.unit ?? 'All units'} selected={!!filter.unit} onPress={() => setSheet('unit')} testID="pyq-unit" />
            <Chip label="Not started" selected={!!filter.strength?.includes('not-started')} onPress={() => setFilter(toggleStrength('not-started', filter))} testID="pyq-not-started" />
            <Chip label="Weak chapter" selected={!!filter.strength?.includes('weak')} onPress={() => setFilter(toggleStrength('weak', filter))} testID="pyq-weak" />
          </ChipRow>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" tone="muted" testID="pyq-chapter-count">
              {active || query ? `Showing ${shown.length} of ${stats.length} chapters` : `Showing all chapters (${shown.length})`}
            </T>
            <Pressable onPress={() => setSheet('sort')} accessibilityRole="button" accessibilityLabel="Sort chapters" style={styles.sort} testID="pyq-sort">
              <ArrowUpDown size={16} color={c.accent} />
              <T variant="smallStrong" tone="accent">
                Sort
              </T>
            </Pressable>
          </Row>

          {continueWith && !active && !query ? (
            <Card onPress={() => openChapter(continueWith.chapter.id)} label={`${continueWith.chapter.name}, Continue solving, ${continueWith.attempted}/${continueWith.total} Qs`} testID="pyq-continue">
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{continueWith.chapter.name}</T>
                  <T variant="small" tone="accent">
                    Continue solving
                  </T>
                </View>
                <T variant="smallStrong">{`${continueWith.attempted}/${continueWith.total} Qs`}</T>
              </Row>
            </Card>
          ) : null}

          {shown.length === 0 ? (
            <EmptyState icon={SlidersHorizontal} title="No chapters match" body="Try clearing a filter." action="Clear filters" onAction={() => (setFilter({ syllabus: 'all', sort: filter.sort }), setQuery(null))} />
          ) : (
            <Stack gap={space.xs}>
              {shown.map((s, i) => {
                const l = s.total ? s.latest : null;
                const up = l && l.previous !== null && l.count > l.previous;
                const down = l && l.previous !== null && l.count < l.previous;

                return (
                  <Pressable key={s.chapter.id} onPress={() => openChapter(s.chapter.id)} accessibilityRole="button" testID={`pyq-chapter-${s.chapter.id}`} style={[styles.row, { borderColor: c.border, backgroundColor: c.card }]}>
                    <View style={[styles.index, { borderColor: c.border }]}>
                      <T variant="smallStrong">{i + 1}</T>
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T variant="bodyStrong">{s.chapter.name}</T>
                      <Row gap={space.xs} wrap>
                        {l ? (
                          <Row gap={2}>
                            <T variant="small" tone="muted">{`${l.year}: ${l.count} Qs`}</T>
                            {up ? <ArrowUp size={14} color={c.success} /> : down ? <ArrowDown size={14} color={c.danger} /> : null}
                          </Row>
                        ) : (
                          <T variant="small" tone="muted">{`Class ${s.chapter.cls}`}</T>
                        )}
                        {!s.chapter.exams.includes(exam.id) ? <Badge label="REMOVED" tone="danger" /> : null}
                        {s.strength === 'weak' ? <Badge label="Weak" tone="danger" /> : s.strength === 'strong' ? <Badge label="Strong" /> : null}
                      </Row>
                    </View>
                    <T variant="smallStrong" tone={s.total ? 'default' : 'muted'}>
                      {`${s.attempted}/${s.total} Qs`}
                    </T>
                    <ChevronRight size={18} color={c.textMuted} />
                  </Pressable>
                );
              })}
            </Stack>
          )}
          <T variant="small" tone="muted">
            {`A chapter is called strong, average or weak only after ${STRENGTH_MIN_ATTEMPTS} attempts. “Importance” compares how often a chapter is asked with how long it is.`}
          </T>
        </>
      )}

      <Sheet visible={sheet === 'sort'} title="Sort chapters" onClose={() => setSheet(null)}>
        <ChoiceTiles multi={false} choices={SORTS} selected={[filter.sort ?? 'default']} onToggle={(v) => (setFilter({ ...filter, sort: v }), setSheet(null))} testID="pyq-sort-option" />
      </Sheet>
      <Sheet visible={sheet === 'unit'} title={subject ? `${PYQ_SUBJECT_LABEL[subject]} units` : 'Units'} onClose={() => setSheet(null)}>
        <ChoiceTiles multi={false} choices={[{ value: '', label: 'All units' }, ...(subject ? PYQ_UNITS[subject] : []).map((u) => ({ value: u, label: u }))]} selected={[filter.unit ?? '']} onToggle={(v) => (setFilter({ ...filter, unit: v || null }), setSheet(null))} testID="pyq-unit-option" />
      </Sheet>
      <FilterSheet visible={sheet === 'filters'} onClose={() => setSheet(null)} onApply={() => (setFilter(draft), setSheet(null))} onClear={() => setDraft({ syllabus: 'all', sort: 'default' })}>
        <FilterSection title="Sort by">
          <ChoiceTiles multi={false} choices={SORTS} selected={[draft.sort ?? 'default']} onToggle={(v) => setDraft({ ...draft, sort: v })} testID="pyq-f-sort" />
        </FilterSection>
        <FilterSection title="Your chapters" onClear={() => setDraft({ ...draft, strength: [] })}>
          <ChoiceTiles choices={STRENGTHS} selected={draft.strength ?? []} onToggle={(v) => setDraft(toggleStrength(v, draft))} testID="pyq-f-strength" />
        </FilterSection>
        <FilterSection title="Syllabus" onClear={() => setDraft({ ...draft, syllabus: 'all' })}>
          <ChoiceTiles
            multi={false}
            choices={[
              { value: 'current', label: 'As per syllabus' },
              { value: 'removed', label: 'Removed chapters' },
              { value: 'all', label: 'All chapters' },
            ]}
            selected={[draft.syllabus ?? 'all']}
            onToggle={(v) => setDraft({ ...draft, syllabus: v as ChapterFilter['syllabus'] })}
            testID="pyq-f-syllabus"
          />
        </FilterSection>
        <FilterSection title="Importance" onClear={() => setDraft({ ...draft, importance: [] })}>
          <ChoiceTiles
            choices={IMPORTANCES.map((v) => ({ value: v, label: IMPORTANCE_LABEL[v] }))}
            selected={draft.importance ?? []}
            onToggle={(v) => {
              const cur = draft.importance ?? [];
              setDraft({ ...draft, importance: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] });
            }}
            testID="pyq-f-importance"
          />
        </FilterSection>
        <FilterSection title="Class" onClear={() => setDraft({ ...draft, cls: null })}>
          <ChoiceTiles
            multi={false}
            choices={[
              { value: 0, label: 'All classes' },
              { value: 11, label: 'Class 11' },
              { value: 12, label: 'Class 12' },
            ]}
            selected={[draft.cls ?? 0]}
            onToggle={(v) => setDraft({ ...draft, cls: v ? (v as 11 | 12) : null })}
            testID="pyq-f-class"
          />
        </FilterSection>
        {subject ? (
          <FilterSection title={`${PYQ_SUBJECT_LABEL[subject]} units`} onClear={() => setDraft({ ...draft, unit: null })}>
            <ChoiceTiles multi={false} choices={[{ value: '', label: 'All units' }, ...PYQ_UNITS[subject].map((u) => ({ value: u, label: u }))]} selected={[draft.unit ?? '']} onToggle={(v) => setDraft({ ...draft, unit: v || null })} testID="pyq-f-unit" />
          </FilterSection>
        ) : null}
      </FilterSheet>
    </Screen>
  );
}

const RANGES = [
  { value: 1, label: 'Last year' },
  { value: 3, label: 'Last 3 years' },
  { value: 5, label: 'Last 5 years' },
  { value: 10, label: 'Last 10 years' },
  { value: 0, label: 'All years' },
];

/** Overall progress by subject, and the last four weeks of practice. */
function Analysis({ exam }: { exam: PyqExamId }) {
  const progress = usePyqProgress();
  const meta = PYQ_EXAMS.find((e) => e.id === exam)!;
  const years = pyqYears(exam);
  const [range, setRange] = useState(0);
  const [level, setLevel] = useState<PyqDifficulty | 'all'>('all');
  const items = useMemo(() => pyqItems(exam), [exam]);
  const inRange = range && years.length ? items.filter((q) => q.year !== null && q.year > (years[0] ?? 0) - range) : items;
  const per = meta.subjects.map((s) => {
    const qs = inRange.filter((q) => q.subject === s);
    return { s, total: qs.length, done: qs.filter((q) => progress[q.id]?.status).length };
  });
  const total = per.reduce((n, p) => n + p.total, 0);
  const done = per.reduce((n, p) => n + p.done, 0);
  const ids = useMemo(() => new Set(items.map((q) => q.id)), [items]);
  const diff = useMemo(() => new Map(items.map((q) => [q.id, q.difficulty])), [items]);
  const weeks = attemptWeeks(progress, ids, new Date(), (id) => diff.get(id), level === 'all' ? undefined : level);
  const labels = weeks.map((w) => w.label);
  const now = weeks.at(-1)!;
  return (
    <Stack gap={space.md}>
      <Card testID="pyq-analysis-progress">
        <Stack gap={space.sm}>
          <T variant="h3">Your progress</T>
          {years.length ? (
            <ChipRow>
              {RANGES.map((r) => (
                <Chip key={r.value} label={r.label} selected={range === r.value} onPress={() => setRange(r.value)} testID={`pyq-range-${r.value}`} />
              ))}
            </ChipRow>
          ) : null}
          <T variant="h1" tone="accent">{`${total ? ((done / total) * 100).toFixed(done && done / total < 0.1 ? 2 : 0) : 0}%`}</T>
          <T variant="small" tone="muted">
            Overall, of the questions in this range
          </T>
          {per.map((p) => (
            <Stack key={p.s} gap={4}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="smallStrong">{PYQ_SUBJECT_LABEL[p.s]}</T>
                <T variant="small">{`${p.done}/${p.total}`}</T>
              </Row>
              <ProgressBar value={p.total ? p.done / p.total : 0} label={`${PYQ_SUBJECT_LABEL[p.s]}: ${p.done} of ${p.total} attempted`} />
            </Stack>
          ))}
        </Stack>
      </Card>
      <Card testID="pyq-analysis-weeks">
        <Stack gap={space.md}>
          <T variant="h3">{`${meta.name} attempt analysis`}</T>
          <ChipRow>
            {(['all', 'easy', 'medium', 'tough'] as const).map((d) => (
              <Chip key={d} label={d === 'all' ? 'All' : d[0]!.toUpperCase() + d.slice(1)} selected={level === d} onPress={() => setLevel(d)} testID={`pyq-level-${d}`} />
            ))}
          </ChipRow>
          <T variant="small" tone="muted">
            Last 4 weeks
          </T>
          <Stack gap={4}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="bodyStrong">Questions attempted</T>
              <T variant="bodyStrong">{`${now.attempted} this week`}</T>
            </Row>
            <WeekBars values={weeks.map((w) => w.attempted)} labels={labels} format={(v) => String(v)} testID="pyq-bars-attempted" />
          </Stack>
          <Stack gap={4}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="bodyStrong">Time per question</T>
              <T variant="bodyStrong">{now.secs == null ? '–' : `${Math.floor(now.secs / 60)}m ${now.secs % 60}s`}</T>
            </Row>
            <WeekBars values={weeks.map((w) => w.secs)} labels={labels} format={(v) => `${Math.floor(v / 60)}m${v % 60 ? ` ${v % 60}s` : ''}`} />
          </Stack>
          <Stack gap={4}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="bodyStrong">Accuracy</T>
              <T variant="bodyStrong">{now.attempted ? `${Math.round((now.correct / now.attempted) * 100)}%` : '–'}</T>
            </Row>
            <WeekBars values={weeks.map((w) => (w.attempted ? Math.round((w.correct / w.attempted) * 100) : null))} labels={labels} format={(v) => `${v}%`} />
          </Stack>
          {level !== 'all' ? (
            <T variant="small" tone="muted">
              Difficulty is Learnivo’s estimate for each question.
            </T>
          ) : null}
        </Stack>
      </Card>
    </Stack>
  );
}

const styles = StyleSheet.create({
  sort: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: radius.lg, padding: space.sm, minHeight: 64 },
  index: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
