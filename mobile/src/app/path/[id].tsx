import { router, useLocalSearchParams, type Href } from 'expo-router';
import { BookOpen, Brain, ChevronRight, FlaskConical, Layers, Library, Target, TrendingUp } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { matchStudyArea, PRACTICE_TOPICS, studyArea } from '@learnivo/shared';
import { ResourceCard } from '@/components/ResourceCard';
import { Badge, Button, Card, EmptyState, ProgressBar, Row, Screen, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { dueCards } from '@/services/learning';
import { practiceStats } from '@/services/labPractice';
import { pathProgress } from '@/services/studyPath';
import { useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const pct = (m: number) => `${Math.round(m * 100)}%`;

function Step({ n, icon: Icon, title, body, children, testID }: { n: number; icon: LucideIcon; title: string; body: string; children?: ReactNode; testID?: string }) {
  const { c } = useTheme();
  return (
    <Card testID={testID}>
      <Stack gap={space.sm}>
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
            <T variant="bodyStrong" tone="accent">
              {n}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <Row>
              <Icon size={18} color={c.accent} />
              <T variant="h3" style={{ flex: 1 }}>
                {title}
              </T>
            </Row>
            <T variant="small" tone="muted">
              {body}
            </T>
          </View>
        </Row>
        {children}
      </Stack>
    </Card>
  );
}

/** Study path (ADR-193): read → see → practise → remember → measure, for one study area. */
export default function StudyPathScreen() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const area = studyArea(String(id));
  const evidence = useCollection('evidence');
  const subjects = useCollection('subjects');
  const data = useDb((s) => s.data);
  const stats = useMemo(() => practiceStats(evidence), [evidence]);

  if (!area) {
    return (
      <Screen title="Study path" back>
        <EmptyState icon={Library} title="This study path doesn’t exist" action="All free resources" onAction={() => router.replace('/resources')} />
      </Screen>
    );
  }

  const progress = pathProgress(area, stats);
  const labs = [...new Map(PRACTICE_TOPICS.filter((t) => area.practiceSubjects.includes(t.subject)).map((t) => [t.href, t.name])).entries()];
  const mySubjects = subjects.filter((s) => matchStudyArea(s.name)?.id === area.id);
  const mySubjectIds = new Set(mySubjects.map((s) => s.id));
  const myDecks = Object.values(data.decks).filter((d) => !d.deletedAt && d.subjectId && mySubjectIds.has(d.subjectId));
  const myDeckIds = new Set(myDecks.map((d) => d.id));
  const due = dueCards().filter((card) => myDeckIds.has(card.deckId)).length;
  // One course or lecture series and one textbook, openly licensed first.
  const byOpen = [...area.resources].sort((a, b) => Number(b.open) - Number(a.open));
  const reading = [byOpen.find((r) => r.kind !== 'Textbook'), byOpen.find((r) => r.kind === 'Textbook')].filter((r): r is NonNullable<typeof r> => !!r);
  const topicIds = progress.topics.map((t) => t.id).join(',');

  return (
    <Screen title={area.name} subtitle="Study path: read, see, practise, remember, measure" back>
      <Card accent testID="path-progress">
        <Row>
          <TrendingUp size={20} color={c.accent} />
          <T variant="bodyStrong" style={{ flex: 1 }}>
            {progress.average === null ? 'Not measured yet' : `Estimated mastery ${pct(progress.average)}`}
          </T>
          {mySubjects.length ? <Badge label={mySubjects.map((s) => s.name).join(', ')} tone="secondary" /> : null}
        </Row>
        {progress.average !== null ? <ProgressBar value={progress.average} label={`${area.name} mastery`} /> : null}
        <T variant="small" tone="muted">
          {progress.measured.length} of {progress.topics.length} topics measured from your own answers. Practise a topic a few times to measure it; chatting doesn’t count.
        </T>
      </Card>

      <Step n={1} icon={BookOpen} title="Read or watch" body="Free courses and textbooks from NPTEL, MIT and open textbook authors." testID="path-step-read">
        {reading.map((r) => (
          <ResourceCard key={r.id} r={r} subjectId={mySubjects[0]?.id ?? null} testID={`path-resource-${r.id}`} />
        ))}
        <Button title={`All ${area.resources.length} free resources`} icon={Library} variant="ghost" size="sm" onPress={() => router.push({ pathname: '/resources', params: { area: area.id } })} testID="path-all-resources" />
      </Step>

      <Step n={2} icon={FlaskConical} title="See it work" body="Interactive labs with exact answers you can check, step by step. No AI guesses." testID="path-step-see">
        {labs.map(([href, name]) => (
          <Card key={href} onPress={() => router.push(href as Href)} label={`Open lab: ${name}`}>
            <Row>
              <T variant="body" style={{ flex: 1 }}>
                {name}
              </T>
              <ChevronRight size={18} color={c.textFaint} />
            </Row>
          </Card>
        ))}
      </Step>

      <Step n={3} icon={Target} title="Practise" body="New numbers every time, marked at once with the working. Each answer counts as evidence for your mastery." testID="path-step-practise">
        <Button title={progress.weakest.length ? 'Practise my weakest topics' : 'Practise this subject'} icon={Target} onPress={() => router.push({ pathname: '/lab/practice', params: { topic: progress.weakest.length ? progress.weakest.map((w) => w.id).join(',') : topicIds } })} testID="path-practise" />
        {progress.topics.map((t) => (
          <Row key={t.id}>
            <T variant="small" style={{ flex: 1 }}>
              {t.name}
            </T>
            <T variant="caption" tone={t.mastery === null ? 'faint' : t.mastery >= 0.8 ? 'success' : 'muted'}>
              {t.mastery === null ? (t.attempts ? `${t.attempts} answered` : 'Not tried') : pct(t.mastery)}
            </T>
          </Row>
        ))}
      </Step>

      <Step n={4} icon={Layers} title="Remember" body="Flashcards come back just before you would forget them (spaced repetition)." testID="path-step-remember">
        <T variant="small" testID="path-due">
          {mySubjects.length ? (due ? `${due} card${due === 1 ? '' : 's'} due in ${mySubjects[0]!.name}` : `No cards due in ${mySubjects.map((s) => s.name).join(', ')}`) : `Add “${area.name}” as a subject to keep its cards here.`}
        </T>
        <Row style={{ flexWrap: 'wrap' }}>
          {due ? <Button title="Review due" icon={Layers} size="sm" onPress={() => router.push('/review')} testID="path-review" /> : null}
          <Button title="Make flashcards" icon={Brain} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/create', params: { kinds: 'flashcards' } })} testID="path-make-cards" />
        </Row>
      </Step>

      <Step n={5} icon={TrendingUp} title="Check where you stand" body="Your progress page shows every topic, what is weak, and what to do next." testID="path-step-measure">
        <Button title="Open my progress" icon={TrendingUp} size="sm" variant="secondary" onPress={() => router.push('/progress')} testID="path-progress-link" />
      </Step>
    </Screen>
  );
}
