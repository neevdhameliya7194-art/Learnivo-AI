import { router } from 'expo-router';
import { GitFork, NotebookPen, Plus, Sparkles } from 'lucide-react-native';
import { View } from 'react-native';
import { OriginBadge } from '@/components/OriginBadge';
import { Button, Card, EmptyState, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { subjectName } from '@/services/learning';
import { mindMapFromNote, newBlankMindMap } from '@/services/mindmap';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

export default function MindMapsScreen() {
  const maps = useCollection('mindmaps', { sort: byUpdatedDesc });
  const notes = useCollection('notes', { sort: byUpdatedDesc });

  const fromNote = (id: string) => {
    try {
      router.push(`/mindmap/${mindMapFromNote(id).id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not make a mind map', 'error');
    }
  };

  return (
    <Screen title="Mind maps" subtitle="See how the ideas in a topic connect" back>
      <Stack gap={space.sm}>
        <Button title="From a topic or document" icon={Sparkles} onPress={() => router.push({ pathname: '/create', params: { kinds: 'mindmap' } })} testID="mindmap-generate" />
        <Button
          title="Blank mind map"
          icon={Plus}
          variant="secondary"
          onPress={() => router.push(`/mindmap/${newBlankMindMap('New mind map').id}`)}
          testID="mindmap-blank"
        />
        <T variant="caption" tone="faint">
          A topic or document uses one AI request from your daily allowance. Maps from your notes are made on this device, with no AI.
        </T>
      </Stack>

      {notes.length ? (
        <>
          <SectionHeader title="From one of your notes" />
          <Stack gap={space.sm}>
            {notes.slice(0, 6).map((n) => (
              <Card key={n.id} onPress={() => fromNote(n.id)} label="Make a mind map from this note">
                <Row>
                  <NotebookPen size={18} color="#818CF8" />
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" numberOfLines={1}>
                      {n.title}
                    </T>
                    <T variant="caption" tone="faint">
                      Instant · no AI{n.demo ? ' · sample' : ''}
                    </T>
                  </View>
                </Row>
              </Card>
            ))}
          </Stack>
        </>
      ) : null}

      <SectionHeader title="Your mind maps" />
      {maps.length ? (
        <Stack gap={space.sm}>
          {maps.map((m) => (
            <Card key={m.id} onPress={() => router.push(`/mindmap/${m.id}`)} label="Open mind map">
              <T variant="bodyStrong">{m.title}</T>
              <Row wrap>
                <OriginBadge origin={m.origin} provider={m.provider} demo={m.demo} />
                <T variant="caption" tone="faint">
                  {[subjectName(m.subjectId), `${m.nodes.length} ideas`, `updated ${relativeTime(m.updatedAt)}`].filter(Boolean).join(' · ')}
                </T>
              </Row>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={GitFork} title="No mind maps yet" body="Make one from a note above, or generate one from a topic or document. Saved maps work offline." />
      )}
    </Screen>
  );
}
