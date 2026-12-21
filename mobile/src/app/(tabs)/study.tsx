import { router, useLocalSearchParams } from 'expo-router';
import { BookMarked, Compass, Route, FileQuestion, FileText, FolderPlus, GitFork, Layers, Library, ListChecks, NotebookPen, Plus, Search, Sparkles, Timer, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { computeMastery, isDueOn, notePreview, stageOf } from '@learnivo/shared';
import { ExploreHub } from '@/components/ExploreHub';
import { OriginBadge } from '@/components/OriginBadge';
import { StudyPathChips } from '@/components/StudyPathCard';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, ProgressBar, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { HeroStat, PageHero } from '@/components/ui/PageHero';
import { Sheet } from '@/components/ui/Sheet';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { useAuth } from '@/services/auth';
import { topicKeyFor } from '@/services/learning';
import { deleteDocument } from '@/services/documents';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space, SUBJECT_COLORS, type } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';
import { Stagger } from '@/components/ui/motion';

type Tab = 'subjects' | 'documents' | 'notes' | 'quizzes' | 'cards';
const TABS: { value: Tab; label: string; icon: typeof FileText }[] = [
  { value: 'subjects', label: 'Subjects', icon: BookMarked },
  { value: 'documents', label: 'Documents', icon: FileText },
  { value: 'notes', label: 'Notes', icon: NotebookPen },
  { value: 'quizzes', label: 'Quizzes', icon: ListChecks },
  { value: 'cards', label: 'Flashcards', icon: Layers },
];

export default function Study() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const [tab, setTab] = useState<Tab>(params.tab && TABS.some((t) => t.value === params.tab) ? params.tab : 'subjects');
  // Explore (the best ready-made features for this student) comes first; their own saved work is one tap away.
  const [area, setArea] = useState<'explore' | 'library'>(params.tab ? 'library' : 'explore');
  const stage = useDb((s) => stageOf(s.profile));
  const [q, setQ] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null);
  const [newSubject, setNewSubject] = useState<string | null>(null);
  const session = useAuth((s) => s.session);
  const lastSyncAt = useDb((s) => s.settings.lastSyncAt);
  const outboxCount = useDb((s) => s.outbox.length);

  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const documents = useCollection('documents', { sort: byUpdatedDesc });
  const notes = useCollection('notes', { sort: byUpdatedDesc });
  const quizzes = useCollection('quizzes', { sort: byUpdatedDesc });
  const decks = useCollection('decks', { sort: byUpdatedDesc });
  const cards = useCollection('cards');
  const attempts = useCollection('attempts');
  const evidence = useCollection('evidence');

  const match = (s: string) => !q.trim() || s.toLowerCase().includes(q.trim().toLowerCase());
  const bySubject = (id?: string | null) => !subjectFilter || id === subjectFilter;
  const subjectName = (id?: string | null) => subjects.find((s) => s.id === id)?.name;

  const deckStats = useMemo(() => {
    const now = new Date();
    const m = new Map<string, { total: number; due: number }>();
    for (const card of cards) {
      const s = m.get(card.deckId) ?? { total: 0, due: 0 };
      s.total++;
      if (!card.suspended && isDueOn(card.srs, now)) s.due++;
      m.set(card.deckId, s);
    }
    return m;
  }, [cards]);
  const totalDue = useMemo(() => [...deckStats.values()].reduce((n, s) => n + s.due, 0), [deckStats]);

  const addSubject = () => {
    const name = (newSubject ?? '').trim();
    if (name.length < 2) return;
    if (subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      toast('You already have that subject', 'error');
      return;
    }
    getState().create('subjects', { name, color: SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length]! });
    setNewSubject(null);
  };

  return (
    <Screen>
      {/* Sections build up one after another. */}
      <Stagger>
      <PageHero
        eyebrow="Learn and revise"
        title="Study"
        subtitle={session ? `Works offline · synced${lastSyncAt ? ` ${relativeTime(lastSyncAt)}` : ''}${outboxCount ? ` · ${outboxCount} waiting` : ''}` : 'Works offline · sign in to sync'}
        icon={BookMarked}>
        <Row gap={space.sm}>
          <HeroStat value={subjects.length} label={subjects.length === 1 ? 'subject' : 'subjects'} />
          <HeroStat value={notes.length} label={notes.length === 1 ? 'note' : 'notes'} />
          <HeroStat value={totalDue} label="cards due" />
        </Row>
      </PageHero>

      <Segmented
        options={[
          { value: 'explore', label: 'Explore', icon: Compass },
          { value: 'library', label: 'My library', icon: BookMarked },
        ]}
        value={area}
        onChange={setArea}
      />

      {area === 'explore' ? (
        <ExploreHub stage={stage} />
      ) : (
      <>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderColor: c.glassBorder, borderRadius: radius.xl, paddingHorizontal: space.md, backgroundColor: c.glass }}>
        <Search size={18} color={c.textFaint} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search your library" placeholderTextColor={c.textFaint} accessibilityLabel="Search your library" style={[type.body, { flex: 1, color: c.text, minHeight: 48 }]} />
      </View>
      {q.trim() ? (
        <Button title={`Search everything for “${q.trim()}”`} icon={Search} size="sm" variant="ghost" onPress={() => router.push({ pathname: '/search', params: { q: q.trim() } })} style={{ alignSelf: 'flex-start' }} testID="study-search-all" />
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {TABS.map((t) => (
          <Chip key={t.value} icon={t.icon} label={t.label} selected={tab === t.value} onPress={() => setTab(t.value)} />
        ))}
      </ScrollView>

      {tab !== 'subjects' && subjects.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          <Chip label="All subjects" selected={!subjectFilter} onPress={() => setSubjectFilter(null)} />
          {subjects.map((s) => (
            <Chip key={s.id} label={s.name} selected={subjectFilter === s.id} onPress={() => setSubjectFilter(s.id)} />
          ))}
        </ScrollView>
      ) : null}

      {tab === 'subjects' && (
        <Stack>
          <Row>
            <Button title="Add subject" icon={FolderPlus} variant="secondary" onPress={() => setNewSubject('')} style={{ flex: 1 }} />
            <Button title="Free resources" icon={Route} variant="secondary" onPress={() => router.push('/resources')} style={{ flex: 1 }} testID="study-free-resources" />
          </Row>
          <StudyPathChips names={subjects.map((s) => s.name)} />
          {subjects.filter((s) => match(s.name)).map((s) => {
            const counts = [notes.filter((n) => n.subjectId === s.id).length, quizzes.filter((x) => x.subjectId === s.id).length, decks.filter((d) => d.subjectId === s.id).length];
            const subjectEvidence = evidence.filter((e) => e.topicKey === topicKeyFor(s.id) || e.topicKey.startsWith(`${topicKeyFor(s.id)}/`));
            const agg = computeMastery('agg', subjectEvidence.map((e) => ({ ...e, topicKey: 'agg' })), new Date());
            return (
              <Card
                key={s.id}
                onPress={() => {
                  setSubjectFilter(s.id);
                  setTab('notes');
                }}
                label={`Open ${s.name}`}
                action={
                  <IconButton
                    icon={Trash2}
                    label={`Delete ${s.name}`}
                    size={18}
                    tone="muted"
                    onPress={async () => {
                      if (await confirm('Delete subject?', `“${s.name}” will be removed. Notes and cards stay in your library.`, 'Delete', true)) getState().remove('subjects', s.id);
                    }}
                  />
                }>
                <Row>
                  <View style={{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: s.color, opacity: 0.18 }]} />
                    <T variant="bodyStrong" style={{ color: s.color }}>
                      {s.name.trim().charAt(0).toUpperCase()}
                    </T>
                  </View>
                  <T variant="h3" style={{ flex: 1 }}>
                    {s.name}
                  </T>
                  {s.demo ? <Badge label="Sample" tone="warning" /> : null}
                </Row>
                <T variant="caption" tone="faint">
                  {plural(counts[0]!, 'note')} · {plural(counts[1]!, 'quiz', 'quizzes')} · {plural(counts[2]!, 'deck')}
                </T>
                {agg.status === 'measured' ? (
                  <>
                    <ProgressBar value={agg.mastery ?? 0} label={`${s.name} mastery`} color={s.color} />
                    <T variant="caption" tone="muted">
                      Estimated mastery {Math.round((agg.mastery ?? 0) * 100)}% · {agg.attempts} attempts
                    </T>
                  </>
                ) : (
                  <T variant="caption" tone="faint">
                    Not measured yet · take a quiz
                  </T>
                )}
              </Card>
            );
          })}
          {!subjects.length ? <EmptyState icon={BookMarked} title="No subjects yet" body="Add the subjects from your syllabus." /> : null}
        </Stack>
      )}

      {tab === 'documents' && (
        <Stack>
          <Button title="Import PDF or text" icon={Plus} onPress={() => router.push('/import')} />
          {documents.filter((d) => match(d.title) && bySubject(d.subjectId)).map((d) => (
            <Card
              key={d.id}
              onPress={() => router.push(`/document/${d.id}`)}
              label={`Open ${d.title}`}
              action={<IconButton icon={Trash2} label={`Delete ${d.title}`} size={18} tone="muted" onPress={async () => { if (await confirm('Delete document?', `“${d.title}” and its search index will be removed from this device.`, 'Delete', true)) deleteDocument(d.id); }} />}>
              <Row wrap>
                <FileText size={18} color={c.accent} />
                <T variant="h3" style={{ flex: 1 }} numberOfLines={2}>
                  {d.title}
                </T>
                {d.demo ? <Badge label="Sample" tone="warning" /> : null}
                {d.scanned ? <Badge label="Scanned · no text" tone="danger" /> : null}
              </Row>
              <T variant="caption" tone="faint">
                {d.kind === 'photos' ? 'PHOTOS' : d.kind.toUpperCase()} · {d.pageCount} pages · {subjectName(d.subjectId) ?? 'No subject'} · {relativeTime(d.updatedAt)}
              </T>
            </Card>
          ))}
          {!documents.length ? <EmptyState icon={FileText} title="No documents" body="Import a text PDF or paste notes. You can then ask questions with page citations." /> : null}
        </Stack>
      )}

      {tab === 'notes' && (
        <Stack>
          <Row>
            <Button title="New note" icon={Plus} onPress={() => router.push('/note/new')} style={{ flex: 1 }} />
            <Button title="Generate" icon={Sparkles} variant="secondary" onPress={() => router.push('/create')} style={{ flex: 1 }} />
          </Row>
          <Row wrap>
            <Button title="Mind maps" icon={GitFork} variant="secondary" onPress={() => router.push('/mindmap')} testID="open-mindmaps" />
            <Button title="Assignments" icon={NotebookPen} variant="secondary" onPress={() => router.push('/assignment')} testID="open-assignments" />
          </Row>
          {notes
            .filter((n) => (match(n.title) || match(n.body)) && bySubject(n.subjectId))
            // Pinned notes first (ADR-173); otherwise newest first, as before.
            .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
            .map((n) => (
            <Card key={n.id} onPress={() => router.push(`/note/${n.id}`)} label={`Open note ${n.title}`}>
              <Row>
                <T variant="h3" style={{ flex: 1 }} numberOfLines={2}>
                  {n.title}
                </T>
                {n.pinned ? <Badge label="Pinned" tone="accent" /> : null}
                <OriginBadge origin={n.origin} provider={n.provider} demo={n.demo} />
              </Row>
              <T variant="small" tone="muted" numberOfLines={2}>
                {notePreview(n.body)}
              </T>
              <T variant="caption" tone="faint">
                {subjectName(n.subjectId) ?? 'No subject'} · {relativeTime(n.updatedAt)}
              </T>
            </Card>
          ))}
          {!notes.length ? <EmptyState icon={NotebookPen} title="No notes yet" body="Write your own, save a tutor answer, or generate notes from a topic or document." /> : null}
        </Stack>
      )}

      {tab === 'quizzes' && (
        <Stack>
          <Row wrap>
            <Button title="Create a quiz" icon={Sparkles} onPress={() => router.push({ pathname: '/create', params: { kinds: 'quiz' } })} />
            {quizzes.length ? <Button title="Timed mock exam" icon={Timer} variant="secondary" onPress={() => router.push('/mock')} testID="open-mock" /> : null}
            <Button title="Written answers" icon={FileQuestion} variant="secondary" onPress={() => router.push('/written')} testID="open-written" />
          </Row>
          {quizzes.filter((x) => match(x.title) && bySubject(x.subjectId)).map((x) => {
            const mine = attempts.filter((a) => a.quizId === x.id).sort((a, b) => b.at.localeCompare(a.at));
            return (
              <Card key={x.id} onPress={() => router.push(`/quiz/${x.id}`)} label={`Take quiz ${x.title}`}>
                <Row>
                  <T variant="h3" style={{ flex: 1 }} numberOfLines={2}>
                    {x.title}
                  </T>
                  <OriginBadge origin={x.origin} demo={x.demo} />
                </Row>
                <T variant="caption" tone="faint">
                  {x.questions.length} questions · {mine.length ? `best ${Math.max(...mine.map((a) => a.percent))}% · ${mine.length} attempt${mine.length === 1 ? '' : 's'}` : 'not attempted'}
                </T>
              </Card>
            );
          })}
          {!quizzes.length ? <EmptyState icon={ListChecks} title="No quizzes yet" body="Generate a quiz from a topic or document. Quizzes are scored on your device and work offline." /> : null}
        </Stack>
      )}

      {tab === 'cards' && (
        <Stack>
          <Row>
            <Button title="Review due" icon={Layers} onPress={() => router.push('/review')} style={{ flex: 1 }} />
            <Button title="New deck" icon={Plus} variant="secondary" onPress={() => router.push('/deck/new')} style={{ flex: 1 }} />
          </Row>
          <Button title="Browse ready-made decks" icon={Library} variant="secondary" onPress={() => router.push('/deck-library')} testID="open-deck-library" />
          {decks.filter((d) => match(d.title) && bySubject(d.subjectId)).map((d) => {
            const st = deckStats.get(d.id) ?? { total: 0, due: 0 };
            return (
              <Card key={d.id} onPress={() => router.push(`/deck/${d.id}`)} label={`Open deck ${d.title}`}>
                <Row>
                  <T variant="h3" style={{ flex: 1 }} numberOfLines={2}>
                    {d.title}
                  </T>
                  <OriginBadge origin={d.origin} demo={d.demo} />
                </Row>
                <Row>
                  <T variant="caption" tone="faint" style={{ flex: 1 }}>
                    {st.total} cards
                  </T>
                  {st.due ? <Badge label={`${st.due} due`} tone="accent" /> : <Badge label="Up to date" tone="muted" />}
                </Row>
              </Card>
            );
          })}
          {!decks.length ? <EmptyState icon={Layers} title="No flashcards yet" body="Create a deck by hand, import “term: definition” lines, generate cards from your notes, or add a ready-made deck." /> : null}
        </Stack>
      )}

      </>
      )}

      <Sheet visible={newSubject !== null} title="Add subject" onClose={() => setNewSubject(null)}>
        <Input label="Subject name" value={newSubject ?? ''} onChangeText={setNewSubject} placeholder="e.g. Theory of Computation" autoFocus onSubmitEditing={addSubject} />
        <Button title="Add subject" onPress={addSubject} />
      </Sheet>
      </Stagger>
    </Screen>
  );
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
