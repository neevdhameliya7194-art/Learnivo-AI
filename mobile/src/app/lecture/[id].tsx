import { router, useLocalSearchParams, type Href } from 'expo-router';
import { AudioLines, Download, NotebookPen, Sparkles, Trash2 } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { formatTimestamp, paragraphs } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useRecord } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import type { ArtifactKind } from '@/services/generate';
import { subjectName } from '@/services/learning';
import { exportTranscript, lectureParts, makeFromLecture, renameLecture, saveTranscriptAsNote } from '@/services/lecture';
import { getState } from '@/stores/db';
import { space } from '@/theme/tokens';

const KINDS: { kind: ArtifactKind; label: string }[] = [
  { kind: 'notes', label: 'Notes' },
  { kind: 'flashcards', label: 'Flashcards' },
  { kind: 'quiz', label: 'Quiz' },
];
const OPEN: Record<ArtifactKind, (id: string) => Href> = {
  notes: (id) => `/note/${id}`,
  flashcards: (id) => `/deck/${id}`,
  quiz: (id) => `/quiz/${id}`,
  mindmap: (id) => `/mindmap/${id}`,
};

export default function LectureScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const l = useRecord('lectures', id);
  const [kinds, setKinds] = useState<ArtifactKind[]>(['notes']);
  const [busyPart, setBusyPart] = useState<number | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const parts = useMemo(() => (l ? lectureParts(l) : []), [l]);
  const paras = useMemo(() => (l ? paragraphs(l.segments) : []), [l]);

  if (!l || l.deletedAt) {
    return (
      <Screen title="Lecture" back>
        <EmptyState icon={AudioLines} title="Lecture not found" body="It may have been deleted on this or another device." action="All lectures" onAction={() => router.replace('/lecture')} />
      </Screen>
    );
  }

  const make = async (part: number) => {
    if (!kinds.length) return toast('Choose at least one thing to make', 'error');
    setBusyPart(part);
    ctrl.current = new AbortController();
    try {
      const res = await makeFromLecture(l.id, part, kinds, ctrl.current.signal);
      for (const r of res) toast(r.message, r.status === 'failed' ? 'error' : 'success');
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'cancelled')) toast(e instanceof Error ? e.message : 'Something went wrong', 'error');
    } finally {
      setBusyPart(null);
    }
  };

  const remove = async () => {
    if (await confirm('Delete this lecture?', 'The transcript will be removed from this device and your synced devices. Notes made from it stay.', 'Delete', true)) {
      getState().remove('lectures', l.id);
      router.replace('/lecture');
    }
  };

  return (
    <Screen
      title={l.title}
      subtitle={[subjectName(l.subjectId), formatTimestamp(l.durationSec), l.source === 'recording' ? 'recorded' : l.fileName ?? 'imported file'].filter(Boolean).join(' · ')}
      back
      right={<IconButton icon={Trash2} label="Delete lecture" tone="muted" onPress={() => void remove()} />}>
      <Row wrap>
        <Badge label={`Speech to text · ${l.provider}`} tone="secondary" />
        <T variant="caption" tone="faint">
          Transcripts can mishear names and formulas: check against your class notes.
        </T>
      </Row>
      <Input label="Title" value={l.title} onChangeText={(t) => renameLecture(l.id, t)} testID="lecture-rename" />

      <SectionHeader title="Make study material" />
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {KINDS.map((k) => (
              <Chip key={k.kind} label={k.label} selected={kinds.includes(k.kind)} onPress={() => setKinds(kinds.includes(k.kind) ? kinds.filter((x) => x !== k.kind) : [...kinds, k.kind])} />
            ))}
          </Row>
          <T variant="caption" tone="faint">
            Each item uses one AI request for that part. If AI is unavailable you get an offline extract instead (labelled “not AI”).
          </T>
          {parts.map((p, i) => {
            const made = l.outputs.filter((o) => o.part === i);
            return (
              <Card key={i} testID="lecture-part">
                <T variant="bodyStrong">
                  {parts.length > 1 ? `Part ${i + 1} · ` : ''}
                  {formatTimestamp(p.start)}–{formatTimestamp(p.end)}
                </T>
                {made.length ? (
                  <Row wrap gap={space.xs}>
                    {made.map((o) => (
                      <Chip key={o.id} label={`Open ${o.kind}${o.status === 'offline' ? ' (offline)' : ''}`} onPress={() => router.push(OPEN[o.kind](o.id))} />
                    ))}
                  </Row>
                ) : null}
                {busyPart === i ? (
                  <Button title="Stop" variant="secondary" onPress={() => ctrl.current?.abort()} />
                ) : (
                  <Button title={`Make ${kinds.map((k) => KINDS.find((x) => x.kind === k)?.label.toLowerCase()).join(', ') || '…'}`} icon={Sparkles} onPress={() => void make(i)} disabled={busyPart !== null} testID="lecture-make" />
                )}
              </Card>
            );
          })}
        </Stack>
      </Card>

      <SectionHeader title="Transcript" />
      <Card testID="lecture-transcript">
        <Stack gap={space.md}>
          {paras.map((p) => (
            <T key={p.start} variant="body" selectable>
              <T variant="smallStrong" tone="accent">
                {formatTimestamp(p.start)}{'  '}
              </T>
              {p.text}
            </T>
          ))}
        </Stack>
      </Card>
      <Row wrap gap={space.sm}>
        <Button
          title="Save transcript to notes"
          icon={NotebookPen}
          variant="secondary"
          onPress={() => {
            const n = saveTranscriptAsNote(l.id);
            router.push(`/note/${n.id}`);
          }}
          testID="lecture-save-note"
        />
        <Button
          title="Download .txt"
          icon={Download}
          variant="ghost"
          onPress={() =>
            void exportTranscript(l.id)
              .then((f) => toast(`Saved ${f}`, 'success'))
              .catch((e: unknown) => toast(e instanceof Error ? e.message : 'Could not export', 'error'))
          }
        />
      </Row>
    </Screen>
  );
}
