import { router } from 'expo-router';
import { ChevronRight, Route, Sparkles } from 'lucide-react-native';
import { ScrollView, View } from 'react-native';
import { matchStudyArea, type StudyArea } from '@learnivo/shared';
import { Card, Chip, Row, Stack, T } from '@/components/ui/core';
import { IconBubble } from '@/components/ui/IconBubble';
import { useCollection } from '@/hooks/useCollection';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Study areas for the student's own subjects, in subject order, without repeats. */
export function areasForSubjects(names: string[]): StudyArea[] {
  const seen = new Set<string>();
  const out: StudyArea[] = [];
  for (const n of names) {
    const a = matchStudyArea(n);
    if (a && !seen.has(a.id)) {
      seen.add(a.id);
      out.push(a);
    }
  }
  return out;
}

const openPath = (id: string) => router.push({ pathname: '/path/[id]', params: { id } });

/** Study tab: one chip per study path that matches the student's subjects. */
export function StudyPathChips({ names }: { names: string[] }) {
  const areas = areasForSubjects(names);
  if (!areas.length) return null;
  return (
    <Stack gap={space.xs}>
      <T variant="small" tone="muted">
        Study paths for your subjects
      </T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {areas.map((a) => (
          <Chip key={a.id} icon={Route} label={a.name} onPress={() => openPath(a.id)} testID={`study-path-${a.id}`} />
        ))}
      </ScrollView>
    </Stack>
  );
}

/** Home: the next study path, plus a way to see why Learnivo is more than a chatbot. */
export function StudyPathCard() {
  const { c } = useTheme();
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const areas = areasForSubjects(subjects.map((s) => s.name));
  const first = areas[0];
  return (
    <Stack gap={space.sm}>
      <Card
        onPress={() => (first ? openPath(first.id) : router.push('/resources'))}
        label={first ? `Study path: ${first.name}. Free courses, labs, practice and flashcards` : 'Free courses and textbooks for your subjects'}
        testID="home-study-path"
      >
        <Row>
          <IconBubble icon={Route} tint={c.accent} size={40} />
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">{first ? `Study path: ${first.name}` : 'Free courses for your subjects'}</T>
            <T variant="small" tone="muted">
              {first ? 'Read, see it in a lab, practise, remember, measure' : 'NPTEL, MIT OpenCourseWare and open textbooks, checked by hand'}
            </T>
          </View>
          <ChevronRight size={18} color={c.textFaint} />
        </Row>
      </Card>
      <Card onPress={() => router.push('/why')} label="Why Learnivo? What it does that a chatbot doesn’t" testID="home-why">
        <Row>
          <Sparkles size={18} color={c.secondary} />
          <T variant="small" style={{ flex: 1 }}>
            Why Learnivo, not just a chatbot?
          </T>
          <ChevronRight size={18} color={c.textFaint} />
        </Row>
      </Card>
    </Stack>
  );
}
