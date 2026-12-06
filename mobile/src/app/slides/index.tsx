import { router } from 'expo-router';
import { NotebookPen, Plus, Presentation, Sparkles } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { OriginBadge } from '@/components/OriginBadge';
import { Button, Card, Chip, EmptyState, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { subjectName } from '@/services/learning';
import { generatePresentation, newBlankPresentation, presentationFromNote } from '@/services/presentation';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const COUNTS = [5, 8, 10, 12] as const;
const MINUTES = [null, 5, 10, 15] as const;

export default function SlidesScreen() {
  const decks = useCollection('presentations', { sort: byUpdatedDesc });
  const notes = useCollection('notes', { sort: byUpdatedDesc });
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState<number>(8);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [noteId, setNoteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  const fromNote = (id: string) => {
    try {
      router.push(`/slides/${presentationFromNote(id).id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not make slides from this note', 'error');
    }
  };

  const generate = async () => {
    const t = topic.trim() || (noteId ? notes.find((n) => n.id === noteId)?.title ?? '' : '');
    if (t.length < 3) return setError('Type a topic (at least 3 characters), or choose a note below.');
    setError(null);
    setBusy(true);
    ctrl.current = new AbortController();
    try {
      const p = await generatePresentation({ topic: t, slideCount: count, minutes, noteId }, ctrl.current.signal);
      setTopic('');
      router.push(`/slides/${p.id}`);
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'cancelled')) setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Presentation maker" subtitle="Draft slides with speaker notes, edit them, download a PowerPoint file" back>
      <Card>
        <Stack gap={space.md}>
          <Input label="Topic" value={topic} onChangeText={setTopic} placeholder="e.g. Deadlocks in operating systems" error={error} testID="slides-topic" />
          <View>
            <T variant="label" tone="muted">
              Slides
            </T>
            <Row wrap gap={space.xs}>
              {COUNTS.map((n) => (
                <Chip key={n} label={`${n} slides`} selected={count === n} onPress={() => setCount(n)} />
              ))}
            </Row>
          </View>
          <View>
            <T variant="label" tone="muted">
              Talk length
            </T>
            <Row wrap gap={space.xs}>
              {MINUTES.map((m) => (
                <Chip key={m ?? 'any'} label={m ? `${m} min` : 'Any'} selected={minutes === m} onPress={() => setMinutes(m)} />
              ))}
            </Row>
          </View>
          {notes.length ? (
            <View>
              <T variant="label" tone="muted">
                Build from my note (optional)
              </T>
              <Row wrap gap={space.xs}>
                {notes.slice(0, 6).map((n) => (
                  <Chip key={n.id} label={n.title.slice(0, 40)} selected={noteId === n.id} onPress={() => setNoteId(noteId === n.id ? null : n.id)} />
                ))}
              </Row>
            </View>
          ) : null}
          {busy ? (
            <Button title="Stop" variant="secondary" onPress={() => ctrl.current?.abort()} testID="slides-stop" />
          ) : (
            <Button title="Draft slides with AI" icon={Sparkles} onPress={() => void generate()} testID="slides-generate" />
          )}
          <T variant="caption" tone="faint">
            Uses one AI request from your daily allowance. If you choose a note, its text is sent to the AI service to build the slides. The draft is a starting point: check every fact and add your own sources.
          </T>
        </Stack>
      </Card>

      <Button
        title="Blank presentation"
        icon={Plus}
        variant="secondary"
        onPress={() => router.push(`/slides/${newBlankPresentation('New presentation').id}`)}
        testID="slides-blank"
      />

      {notes.length ? (
        <>
          <SectionHeader title="Slides from one of your notes" />
          <Stack gap={space.sm}>
            {notes.slice(0, 6).map((n) => (
              <Card key={n.id} onPress={() => fromNote(n.id)} label={`Make slides from the note ${n.title}`} testID="slides-from-note">
                <Row>
                  <NotebookPen size={18} color="#818CF8" />
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" numberOfLines={1}>
                      {n.title}
                    </T>
                    <T variant="caption" tone="faint">
                      Instant · no AI · one slide per section{n.demo ? ' · sample' : ''}
                    </T>
                  </View>
                </Row>
              </Card>
            ))}
          </Stack>
        </>
      ) : null}

      <SectionHeader title="Your presentations" />
      {decks.length ? (
        <Stack gap={space.sm}>
          {decks.map((d) => (
            <Card key={d.id} onPress={() => router.push(`/slides/${d.id}`)} label={`Open presentation ${d.title}`} testID="slides-item">
              <T variant="bodyStrong">{d.title}</T>
              <Row wrap>
                <OriginBadge origin={d.origin} provider={d.provider} demo={d.demo} />
                <T variant="caption" tone="faint">
                  {[subjectName(d.subjectId), `${d.slides.length + 1} slides`, `updated ${relativeTime(d.updatedAt)}`].filter(Boolean).join(' · ')}
                </T>
              </Row>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={Presentation} title="No presentations yet" body="Draft one with AI, make one from a note, or start blank. Saved decks open and export offline." />
      )}
    </Screen>
  );
}
