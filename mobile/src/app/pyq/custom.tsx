import { router } from 'expo-router';
import { Check, ChevronDown, ChevronUp, Timer } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { filterOfficial, officialBank, officialChapterList, pickCustomTest, type CompSubject, type PyqStatusFilter } from '@learnivo/shared';
import { Button, Card, Chip, Row, Screen, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { startOfficialCustomTest } from '@/services/officialPapers';
import { usePyqProgress } from '@/services/pyqProgress';
import { markTried, recordTool } from '@/services/toolUsage';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const SUBJECTS: { value: CompSubject; label: string }[] = [
  { value: 'maths', label: 'Mathematics' },
  { value: 'physics', label: 'Physics' },
  { value: 'chemistry', label: 'Chemistry' },
];
const COUNTS = [10, 20, 30, 45, 75];
const FROM: { value: PyqStatusFilter; label: string }[] = [
  { value: 'all', label: 'Any question' },
  { value: 'unattempted', label: 'Not attempted' },
  { value: 'incorrect', label: 'Got wrong' },
  { value: 'bookmarked', label: 'Bookmarked' },
];
/** JEE Main gives 180 minutes for 75 questions: 2.4 minutes each. */
const minutesFor = (n: number) => Math.max(5, Math.round(n * 2.4));

/** Build a timed test from chosen chapters of official questions, marked +4 / −1 (ADR-278). */
export default function PyqCustomTestScreen() {
  const progress = usePyqProgress();
  const [chosen, setChosen] = useState<string[]>([]);
  const [count, setCount] = useState(20);
  const [from, setFrom] = useState<PyqStatusFilter>('all');
  // One subject's chapters open at a time keeps the settings and Start button in view.
  const [open, setOpen] = useState<CompSubject | null>('maths');
  const lists = useMemo(() => SUBJECTS.map((s) => ({ ...s, chapters: officialChapterList(s.value) })), []);
  const pool = filterOfficial(
    officialBank().filter((e) => chosen.includes(e.chapter)),
    progress,
    { status: from },
  );
  const n = Math.min(count, pool.length);
  const toggle = (id: string) => setChosen((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));

  const start = () => {
    try {
      const picked = pickCustomTest(pool, chosen, n);
      const subjects = [...new Set(picked.map((e) => e.question.subject))].join(', ');
      recordTool('pyq');
      markTried('mock');
      const mock = startOfficialCustomTest(`Custom PYQ test · ${subjects} · ${picked.length} questions`, picked, minutesFor(picked.length));
      router.replace(`/mock/${mock.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start the test.');
    }
  };

  return (
    <Screen title="Custom test" subtitle="Real NTA questions from the chapters you choose · +4 / −1" back>
      <Card>
        <Stack gap={space.sm}>
          <T variant="smallStrong">Questions from</T>
          <Row wrap>
            {FROM.map((f) => (
              <Chip key={f.value} label={f.label} selected={from === f.value} onPress={() => setFrom(f.value)} testID={`custom-from-${f.value}`} />
            ))}
          </Row>
          <T variant="smallStrong">How many</T>
          <Row wrap>
            {COUNTS.map((k) => (
              <Chip key={k} label={String(k)} selected={count === k} onPress={() => setCount(k)} testID={`custom-count-${k}`} />
            ))}
          </Row>
          <T variant="caption" tone="muted" testID="custom-summary">
            {chosen.length === 0
              ? 'Choose at least one chapter.'
              : pool.length === 0
                ? 'No questions in these chapters match. Choose more chapters or “Any question”.'
                : `${n} questions${n < count ? ` (all that match)` : ''} · ${minutesFor(n)} minutes · +4 for right, −1 for wrong, 0 if left, as in JEE Main.`}
          </T>
          <Button title="Start test" icon={Timer} onPress={start} disabled={!n} testID="custom-start" />
        </Stack>
      </Card>

      {lists.map((s) => {
        const all = s.chapters.every((ch) => chosen.includes(ch.id));
        const picked = s.chapters.filter((ch) => chosen.includes(ch.id)).length;
        const isOpen = open === s.value;
        return (
          <Stack key={s.value} gap={space.xs}>
            <SubjectHeader
              label={s.label}
              detail={`${s.chapters.length} chapters${picked ? ` · ${picked} chosen` : ''}`}
              open={isOpen}
              onPress={() => setOpen(isOpen ? null : s.value)}
              testID={`custom-subject-${s.value}`}
            />
            {isOpen ? (
              <Stack gap={space.xs}>
                <Button
                  title={all ? 'Clear all' : 'Select all'}
                  variant="ghost"
                  onPress={() => setChosen((x) => (all ? x.filter((id) => !s.chapters.some((ch) => ch.id === id)) : [...new Set([...x, ...s.chapters.map((ch) => ch.id)])]))}
                  testID={`custom-all-${s.value}`}
                />
                {s.chapters.map((ch) => (
                  <ChapterPick key={ch.id} name={ch.name} count={ch.count} on={chosen.includes(ch.id)} onPress={() => toggle(ch.id)} testID={`custom-${ch.id}`} />
                ))}
              </Stack>
            ) : null}
          </Stack>
        );
      })}
    </Screen>
  );
}

function SubjectHeader({ label, detail, open, onPress, testID }: { label: string; detail: string; open: boolean; onPress: () => void; testID: string }) {
  const { c } = useTheme();
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      aria-expanded={open}
      accessibilityHint={open ? 'Hides its chapters' : 'Shows its chapters'}
      testID={testID}
      style={({ pressed }) => [s.row, { borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.75 : 1, minHeight: 56 }]}
    >
      <Stack gap={2} style={{ flex: 1 }}>
        <T variant="smallStrong">{label}</T>
        <T variant="caption" tone="muted">
          {detail}
        </T>
      </Stack>
      <Icon size={20} color={c.textMuted} />
    </Pressable>
  );
}

function ChapterPick({ name, count, on, onPress, testID }: { name: string; count: number; on: boolean; onPress: () => void; testID: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      accessibilityLabel={`${name}, ${count} questions`}
      testID={testID}
      style={({ pressed }) => [s.row, { borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSoft : c.card, opacity: pressed ? 0.75 : 1 }]}
    >
      <Row gap={10} style={{ flex: 1 }}>
        <Row style={[s.box, { borderColor: on ? c.accent : c.textFaint, backgroundColor: on ? c.accent : 'transparent' }]}>{on ? <Check size={14} color={c.bg} /> : null}</Row>
        <T variant="small" style={{ flex: 1 }}>
          {name}
        </T>
      </Row>
      <T variant="caption" tone="muted">
        {count}
      </T>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, minHeight: 48 },
  box: { width: 20, height: 20, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
