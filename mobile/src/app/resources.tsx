import { router, useLocalSearchParams } from 'expo-router';
import { Library, Route } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { matchStudyArea, searchResources, STUDY_AREAS, studyArea } from '@learnivo/shared';
import { ResourceCard } from '@/components/ResourceCard';
import { Button, Card, Chip, EmptyState, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Free resources library (ADR-196): hand-checked free courses and textbooks, linked, never copied. */
export default function ResourcesScreen() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ area?: string }>();
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const [area, setArea] = useState<string | null>(params.area && studyArea(params.area) ? params.area : null);
  const [q, setQ] = useState('');

  // The student's own subjects first, as shortcuts to their areas.
  const mine = useMemo(() => {
    const ids = new Set<string>();
    for (const s of subjects) {
      const a = matchStudyArea(s.name);
      if (a) ids.add(a.id);
    }
    return STUDY_AREAS.filter((a) => ids.has(a.id));
  }, [subjects]);
  const others = STUDY_AREAS.filter((a) => !mine.includes(a));
  const list = searchResources(q, area);
  const current = area ? studyArea(area) : undefined;
  const subjectFor = (areaId: string) => subjects.find((s) => matchStudyArea(s.name)?.id === areaId)?.id ?? null;

  return (
    <Screen title="Free resources" subtitle="Free courses and textbooks for your subjects" back>
      <Card accent>
        <Row style={{ alignItems: 'flex-start' }}>
          <Library size={20} color={c.accent} />
          <T variant="small" style={{ flex: 1 }}>
            NPTEL, MIT OpenCourseWare, OpenStax and respected free textbooks, checked by hand. Learnivo links to them and copies nothing; each one shows its licence.
          </T>
        </Row>
      </Card>
      <Input value={q} onChangeText={setQ} placeholder="Search, e.g. “nptel networks”" accessibilityLabel="Search free resources" testID="resources-search" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        <Chip label="All subjects" selected={!area} onPress={() => setArea(null)} testID="resources-area-all" />
        {[...mine, ...others].map((a) => (
          <Chip key={a.id} label={mine.includes(a) ? `★ ${a.name}` : a.name} selected={area === a.id} onPress={() => setArea(a.id)} testID={`resources-area-${a.id}`} />
        ))}
      </ScrollView>
      {current ? (
        <Button title={`Study path: ${current.name}`} icon={Route} variant="secondary" onPress={() => router.push({ pathname: '/path/[id]', params: { id: current.id } })} testID="resources-open-path" />
      ) : null}
      <T variant="small" tone="muted" testID="resources-count">
        {list.length === 1 ? '1 resource' : `${list.length} resources`}
      </T>
      <Stack>
        {list.map((r) => (
          <ResourceCard key={r.id} r={r} subjectId={subjectFor(r.areaId)} testID={`resource-${r.id}`} />
        ))}
      </Stack>
      {!list.length ? <EmptyState icon={Library} title="Nothing matches" body="Try fewer words, or pick All subjects." /> : null}
    </Screen>
  );
}
