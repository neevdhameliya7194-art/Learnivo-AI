import { router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, CircleDashed, CircleX, Eye, EyeOff, FileSearch, RotateCcw, Send, Trash2, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { wordCount } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, Input, ProgressBar, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast, xpToast } from '@/components/ui/feedback';
import { VoiceInputButton } from '@/components/VoiceInput';
import { useRecord } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { markWritten } from '@/services/assignment';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const STATUS = {
  full: { label: 'Full marks', icon: CircleCheck },
  partial: { label: 'Partly', icon: CircleDashed },
  missing: { label: 'Missing', icon: CircleX },
} as const;

export default function WrittenAnswer() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const w = useRecord('written', id);
  const [answer, setAnswer] = useState(w?.answer ?? '');
  const [showPoints, setShowPoints] = useState(false);
  const [busy, setBusy] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  // Save shortly after typing stops (not on every key press, which would queue a sync each time).
  useEffect(() => {
    if (!w || w.deletedAt || answer === w.answer) return;
    const t = setTimeout(() => getState().update('written', w.id, { answer }), 600);
    return () => clearTimeout(t);
  }, [answer, w]);

  if (!w || w.deletedAt) {
    return (
      <Screen title="Practice question" back>
        <EmptyState icon={FileSearch} title="Question not found" body="It may have been deleted on this or another device." action="All questions" onAction={() => router.replace('/written')} />
      </Screen>
    );
  }
  const r = w.result;
  const locked = !!r;

  const mark = async () => {
    getState().update('written', w.id, { answer });
    ctrl.current = new AbortController();
    setBusy(true);
    try {
      const res = await markWritten(w.id, ctrl.current.signal);
      toast(res.message, res.status === 'ai' ? 'success' : 'info');
      if (res.xp) xpToast(res.xp, 'Written answer');
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'cancelled')) toast(e instanceof Error ? e.message : 'Could not mark the answer', 'error');
    } finally {
      setBusy(false);
      ctrl.current = null;
    }
  };

  return (
    <Screen title="Written answer" subtitle={`${w.maxMarks} marks`} back>
      <Card>
        <T variant="bodyStrong" selectable>
          {w.question}
        </T>
      </Card>
      {w.keyPoints.length && !locked ? (
        <Button title={showPoints ? 'Hide marking points' : 'Peek at marking points'} icon={showPoints ? EyeOff : Eye} variant="ghost" size="sm" onPress={() => setShowPoints(!showPoints)} />
      ) : null}
      {showPoints && !locked ? (
        <Card>
          {w.keyPoints.map((p, i) => (
            <T key={i} variant="small">
              • {p}
            </T>
          ))}
        </Card>
      ) : null}
      <Input
        label="Your answer"
        value={answer}
        onChangeText={setAnswer}
        multiline
        editable={!locked}
        placeholder="Answer as you would in the exam: definition, explanation, example, diagram description."
        style={{ minHeight: 200 }}
        hint={`${wordCount(answer)} words`}
        testID="written-answer"
      />
      {!locked ? (
        <>
          <Row gap={space.sm}>
            <VoiceInputButton onText={(t) => setAnswer((prev) => (prev.trim() ? `${prev.trimEnd()} ${t}` : t))} />
            <T variant="caption" tone="faint" style={{ flex: 1 }}>
              Viva practice: tap the microphone and answer aloud. Your words are added to the answer for you to check.
            </T>
          </Row>
          <Button title="Mark my answer" icon={Send} onPress={mark} loading={busy} disabled={busy || !answer.trim()} testID="written-mark" />
          {busy ? <Button title="Cancel" icon={X} variant="ghost" size="sm" onPress={() => ctrl.current?.abort()} /> : null}
          <T variant="caption" tone="faint">
            Uses one AI request (your answer is sent to the AI service for marking). Offline, it can check your answer against your marking points instead.
          </T>
        </>
      ) : null}
      {r ? (
        <>
          <Card accent>
            <Row style={{ justifyContent: 'space-between' }} wrap>
              <T variant="h2" testID="written-total">
                {r.total} / {r.maxMarks}
              </T>
              {r.method === 'ai' ? <Badge label={`AI · ${r.provider ?? ''}`.trim()} /> : <Badge label="Key-word check · not AI" tone="muted" />}
            </Row>
            <ProgressBar value={r.maxMarks ? r.total / r.maxMarks : 0} label={`${r.percent} percent`} />
            <T variant="small">{r.feedback}</T>
            <T variant="caption" tone="faint">
              {r.method === 'ai' ? 'An estimate for practice, not an official mark.' : 'Counts which of your points the answer mentions. It can’t tell whether the explanation is right.'}
            </T>
          </Card>
          <SectionHeader title="Marking points" />
          <Stack gap={space.sm}>
            {r.points.map((p, i) => {
              const s = STATUS[p.status];
              return (
                <Card key={i}>
                  <Row style={{ alignItems: 'flex-start' }}>
                    <s.icon size={20} color={p.status === 'full' ? c.success : p.status === 'partial' ? c.warning : c.danger} />
                    <T variant="bodyStrong" style={{ flex: 1 }}>
                      {p.point}
                    </T>
                    <T variant="smallStrong">
                      {p.marks}/{p.maxMarks}
                    </T>
                  </Row>
                  <T variant="caption" tone="muted">
                    {s.label}
                    {p.comment ? ` · ${p.comment}` : ''}
                  </T>
                </Card>
              );
            })}
          </Stack>
          <Button
            title="Try again"
            icon={RotateCcw}
            variant="secondary"
            onPress={() => {
              getState().update('written', w.id, { result: null });
              setShowPoints(false);
            }}
            testID="written-retry"
          />
        </>
      ) : null}
      <Button
        title="Delete question"
        icon={Trash2}
        variant="danger"
        onPress={async () => {
          if (await confirm('Delete this question?', 'The question, your answer and its marks will be deleted.', 'Delete', true)) {
            getState().remove('written', w.id);
            router.back();
          }
        }}
      />
    </Screen>
  );
}
