import { router, useLocalSearchParams } from 'expo-router';
import { Flag, MessageCircle, NotebookPen, ScanText, Sparkles, Trash2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Badge, Button, Card, EmptyState, IconButton, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { Markdown } from '@/components/ui/Markdown';
import { OriginBadge } from '@/components/OriginBadge';
import { useRecord } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { markDoubtWrong, photoFor, rememberPhoto, saveDoubtAsNote, solveDoubt, tutorPrompt } from '@/services/doubt';
import { subjectName } from '@/services/learning';
import { getState } from '@/stores/db';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const CONFIDENCE = { high: { label: 'AI is fairly sure', tone: 'accent' }, medium: { label: 'AI is somewhat sure', tone: 'secondary' }, low: { label: 'AI is unsure: check carefully', tone: 'warning' } } as const;

export default function DoubtScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useRecord('doubts', id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  if (!d || d.deletedAt) {
    return (
      <Screen title="Scanned question" back>
        <EmptyState icon={ScanText} title="Not found" body="It may have been deleted on this or another device." action="All scanned questions" onAction={() => router.replace('/scan')} />
      </Screen>
    );
  }

  const photo = photoFor(d.id);
  const conf = CONFIDENCE[d.confidence];

  const fullSolution = async () => {
    if (!photo) return;
    setBusy(true);
    setError(null);
    ctrl.current = new AbortController();
    try {
      const next = await solveDoubt({ image: photo, mode: 'solve', note: d.note ?? undefined, subjectId: d.subjectId }, ctrl.current.signal);
      rememberPhoto(next.id, photo);
      router.replace(`/scan/${next.id}`);
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'cancelled')) setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (await confirm('Delete this scanned question?', 'The question text and answer will be removed from this device and your synced devices.', 'Delete', true)) {
      getState().remove('doubts', d.id);
      router.replace('/scan');
    }
  };

  return (
    <Screen
      title={d.topic || 'Scanned question'}
      subtitle={[subjectName(d.subjectId), relativeTime(d.createdAt)].filter(Boolean).join(' · ')}
      back
      right={<IconButton icon={Trash2} label="Delete scanned question" tone="muted" onPress={() => void remove()} />}>
      <Row wrap>
        <OriginBadge origin="ai" provider={d.provider} />
        <Badge label={conf.label} tone={conf.tone} />
        {d.reportedWrong ? <Badge label="You marked this wrong" tone="danger" /> : null}
      </Row>

      <SectionHeader title="What the AI read from your photo" />
      <Card testID="scan-question">
        {d.legible ? (
          <Markdown source={d.question} />
        ) : (
          <T variant="body">The photo could not be read well enough to help, so no answer was made up.</T>
        )}
        {d.unclear.length ? (
          <Stack gap={space.xs} style={{ marginTop: space.sm }}>
            <T variant="label" tone="warning">
              Couldn’t read clearly
            </T>
            {d.unclear.map((u) => (
              <T key={u} variant="small">
                • {u}
              </T>
            ))}
          </Stack>
        ) : null}
        <T variant="caption" tone="faint" style={{ marginTop: space.sm }}>
          Check this matches your question. If it doesn’t, the answer below is for a different question.
        </T>
      </Card>

      {d.steps.length ? (
        <>
          <SectionHeader title={d.mode === 'hint' ? 'Hint' : 'Worked solution'} />
          <Stack gap={space.sm}>
            {d.steps.map((s, i) => (
              <Card key={i} testID="scan-step">
                <T variant="bodyStrong">{s.title || `Step ${i + 1}`}</T>
                <Markdown source={s.text} compact />
              </Card>
            ))}
          </Stack>
        </>
      ) : null}

      {d.finalAnswer ? (
        <Card accent testID="scan-answer">
          <T variant="label" tone="accent">
            Answer
          </T>
          <Markdown source={d.finalAnswer} compact />
        </Card>
      ) : null}

      {d.checks.length ? (
        <Card>
          <T variant="label" tone="muted">
            Check it yourself
          </T>
          {d.checks.map((c) => (
            <T key={c} variant="small">
              • {c}
            </T>
          ))}
        </Card>
      ) : null}

      {error ? (
        <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID="scan-error">
          {error}
        </T>
      ) : null}

      <Stack gap={space.sm}>
        {d.mode === 'hint' && d.legible ? (
          photo ? (
            busy ? (
              <Button title="Stop" variant="secondary" onPress={() => ctrl.current?.abort()} />
            ) : (
              <Button title="Show the full solution (1 AI request)" icon={Sparkles} onPress={() => void fullSolution()} testID="scan-full" />
            )
          ) : (
            <T variant="caption" tone="faint">
              To see the full solution, scan the photo again with “Full solution”, or ask the tutor for the next hint.
            </T>
          )
        ) : null}
        {d.legible ? (
          <Button
            title="Ask the tutor about this"
            icon={MessageCircle}
            variant="secondary"
            onPress={() => router.push({ pathname: '/tutor', params: { q: tutorPrompt(d), ...(d.mode === 'hint' ? { mode: 'guided' } : {}) } })}
            testID="scan-tutor"
          />
        ) : null}
        {d.legible ? (
          <Button
            title="Save to notes"
            icon={NotebookPen}
            variant="secondary"
            onPress={() => {
              const n = saveDoubtAsNote(d.id);
              toast('Saved to notes', 'success');
              router.push(`/note/${n.id}`);
            }}
            testID="scan-save-note"
          />
        ) : null}
        <Button
          title={d.reportedWrong ? 'Unmark as wrong' : 'This is wrong'}
          icon={Flag}
          variant="ghost"
          onPress={() => {
            markDoubtWrong(d.id, !d.reportedWrong);
            if (!d.reportedWrong) toast('Marked as wrong. Thanks: check the steps with your textbook or the tutor.', 'info');
          }}
          testID="scan-wrong"
        />
        <Button title="Scan another question" icon={ScanText} variant="ghost" onPress={() => router.replace('/scan')} />
      </Stack>
    </Screen>
  );
}
