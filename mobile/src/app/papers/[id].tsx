/** One past-paper analysis: read the papers, then topics by frequency, repeated questions and next steps. */
import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Clock, LifeBuoy, PenLine, Play, Plus, RotateCcw, Square, Trash2, X } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { analysisCaution, PAPER_LIMITS } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, IconButton, ProgressBar, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { addPapers, analyseNext, analysisFor, deletePaperSet, getPaperSet, pendingPapers, practiseQuestion, removePaper, retryFailed, topicsForExam } from '@/services/pastPapers';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const PRIORITY = { 3: { label: 'Asked in most papers', tone: 'accent' }, 2: { label: 'Asked more than once', tone: 'secondary' }, 1: { label: 'Seen once', tone: 'muted' } } as const;

export default function PaperSetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const rec = useCollection('papers').find((p) => p.id === id);
  const docs = useCollection('documents', { sort: byUpdatedDesc });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  const analysis = useMemo(() => (rec ? analysisFor(rec) : null), [rec]);

  if (!rec || !analysis) {
    return (
      <Screen title="Past-paper analyser" back>
        <EmptyState icon={AlertTriangle} title="Analysis not found" body="It may have been deleted on another device." action="Back to analyses" onAction={() => router.replace('/papers')} />
      </Screen>
    );
  }

  const waiting = pendingPapers(rec);
  const failed = rec.papers.filter((p) => p.status === 'failed').length;
  const titleOf = (documentId: string) => {
    const p = rec.papers.find((x) => x.documentId === documentId);
    return p ? p.session || p.title : 'a paper';
  };
  const others = docs.filter((d) => !rec.papers.some((p) => p.documentId === d.id));

  const run = async () => {
    setError(null);
    ctrl.current = new AbortController();
    try {
      // One paper per request, so progress shows after each and a stop keeps what is done.
      for (;;) {
        const next = getPaperSet(rec.id)?.papers.find((p) => p.status === 'pending');
        if (!next) break;
        setBusy(next.title);
        await analyseNext(rec.id, ctrl.current.signal);
      }
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'cancelled')) setError(e instanceof Error ? e.message : 'The paper could not be read.');
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!(await confirm('Delete this analysis?', 'The list of questions and topics is removed. Your documents stay in the library.', 'Delete', true))) return;
    deletePaperSet(rec.id);
    router.replace('/papers');
  };

  const plan = () => {
    router.push({ pathname: '/exam', params: { title: rec.title, topics: JSON.stringify(topicsForExam(rec)) } });
  };

  return (
    <Screen title={rec.title} subtitle="Past-paper analyser" back>
      <Card>
        <Stack gap={space.sm}>
          <T variant="smallStrong">Papers</T>
          {rec.papers.map((p) => (
            <View key={p.documentId} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }} testID="pp-paper">
              {p.status === 'done' ? <CheckCircle2 size={18} color={c.accent} /> : p.status === 'failed' ? <AlertTriangle size={18} color={c.danger} /> : <Clock size={18} color={c.textMuted} />}
              <View style={{ flex: 1 }}>
                <T variant="small">
                  {p.title}
                  {p.session ? ` · ${p.session}` : ''}
                </T>
                <T variant="caption" tone={p.status === 'failed' ? 'danger' : 'muted'}>
                  {p.status === 'done'
                    ? `${p.questions.length} questions${p.dropped ? ` · ${p.dropped} left out (not found in the text)` : ''}${p.truncated ? ' · long paper: only the first part was read' : ''}`
                    : p.status === 'failed'
                      ? p.error
                      : busy === p.title
                        ? 'Reading…'
                        : 'Waiting to be read'}
                </T>
              </View>
              {!busy ? <IconButton icon={X} label={`Remove ${p.title}`} size={18} tone="muted" onPress={() => removePaper(rec.id, p.documentId)} /> : null}
            </View>
          ))}
          {error ? (
            <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID="pp-error">
              {error}
            </T>
          ) : null}
          {busy ? (
            <Row wrap gap={space.sm}>
              <T variant="small" tone="muted" accessibilityLiveRegion="polite" style={{ flex: 1 }} testID="pp-busy">
                Reading “{busy}”…
              </T>
              <Button title="Stop" icon={Square} variant="secondary" onPress={() => ctrl.current?.abort()} />
            </Row>
          ) : (
            <Row wrap gap={space.sm}>
              {waiting ? <Button title={`Read ${waiting} paper${waiting === 1 ? '' : 's'} (${waiting} AI request${waiting === 1 ? '' : 's'})`} icon={Play} onPress={() => void run()} testID="pp-run" /> : null}
              {failed ? <Button title="Try failed papers again" icon={RotateCcw} variant="secondary" onPress={() => retryFailed(rec.id)} testID="pp-retry" /> : null}
              {rec.papers.length < PAPER_LIMITS.papers && others.length ? <Button title="Add another paper" icon={Plus} variant="secondary" onPress={() => setAdding((v) => !v)} testID="pp-add" /> : null}
            </Row>
          )}
          {adding && !busy ? (
            <Row wrap gap={space.xs}>
              {others.map((d) => (
                <Chip
                  key={d.id}
                  label={d.title}
                  onPress={() => {
                    try {
                      addPapers(rec.id, [d.id]);
                    } catch (e) {
                      toast(e instanceof Error ? e.message : 'Could not add it', 'error');
                    }
                  }}
                  testID="pp-add-doc"
                />
              ))}
            </Row>
          ) : null}
        </Stack>
      </Card>

      {analysis.questionCount ? (
        <>
          <Card accent>
            <T variant="h2" testID="pp-summary">
              {analysis.questionCount} questions · {analysis.topics.length} topics · {analysis.paperCount} paper{analysis.paperCount === 1 ? '' : 's'}
            </T>
            <T variant="small" tone="muted" style={{ marginTop: space.xs }} testID="pp-caution">
              {analysisCaution(analysis.paperCount)}
            </T>
            <View style={{ marginTop: space.sm, alignItems: 'flex-start' }}>
              <Button title="Plan revision from these topics" icon={LifeBuoy} variant="secondary" onPress={plan} testID="pp-plan" />
            </View>
          </Card>

          <SectionHeader title="Topics, most asked first" />
          <Stack gap={space.sm}>
            {analysis.topics.map((t) => {
              const isOpen = open === t.key;
              const P = PRIORITY[t.priority];
              return (
                <Card key={t.key} testID="pp-topic">
                  <Stack gap={space.xs}>
                    <Row wrap>
                      <T variant="bodyStrong" style={{ flex: 1 }}>
                        {t.name}
                      </T>
                      <Badge label={P.label} tone={P.tone} />
                    </Row>
                    <ProgressBar value={t.share} label={`${t.name}: ${Math.round(t.share * 100)}% of questions`} />
                    <T variant="small" tone="muted">
                      {t.count} question{t.count === 1 ? '' : 's'} ({Math.round(t.share * 100)}%) · in {t.papers} of {analysis.paperCount} paper{analysis.paperCount === 1 ? '' : 's'}
                      {analysis.marksKnown && t.marks ? ` · ${t.marks} marks in total` : ''}
                    </T>
                    <Button title={isOpen ? 'Hide questions' : 'Show questions'} icon={isOpen ? ChevronUp : ChevronDown} variant="ghost" onPress={() => setOpen(isOpen ? null : t.key)} testID="pp-topic-toggle" />
                    {isOpen
                      ? t.questions.map((q, i) => (
                          <View key={i} style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: space.xs, gap: 4 }} testID="pp-question">
                            <T variant="small">{q.text}</T>
                            <Row wrap gap={space.sm}>
                              <T variant="caption" tone="faint" style={{ flex: 1 }}>
                                {[titleOf(q.paperId), q.marks ? `${q.marks} marks` : null].filter(Boolean).join(' · ')}
                              </T>
                              <Button title="Practise" icon={PenLine} variant="secondary" size="sm" onPress={() => router.push(`/written/${practiseQuestion(q.text, q.marks)}`)} testID="pp-practise" />
                            </Row>
                          </View>
                        ))
                      : null}
                  </Stack>
                </Card>
              );
            })}
          </Stack>

          {analysis.repeated.length ? (
            <>
              <SectionHeader title="Questions that came up more than once" />
              <Stack gap={space.sm}>
                {analysis.repeated.map((r, i) => (
                  <Card key={i} testID="pp-repeated">
                    <T variant="small">{r.text}</T>
                    <Row wrap gap={space.sm} style={{ marginTop: space.xs }}>
                      <T variant="caption" tone="muted" style={{ flex: 1 }}>
                        {r.topic} · in {r.paperIds.map(titleOf).join(', ')}
                      </T>
                      <Button title="Practise" icon={PenLine} variant="secondary" size="sm" onPress={() => router.push(`/written/${practiseQuestion(r.text, null)}`)} />
                    </Row>
                  </Card>
                ))}
              </Stack>
            </>
          ) : null}
          <T variant="caption" tone="faint">
            Questions are listed by AI ({rec.papers.find((p) => p.provider)?.provider ?? 'AI'}) and may be shortened or filed under the wrong topic; open a topic to check. Counts are worked out on your device.
          </T>
        </>
      ) : !waiting && !busy ? (
        <EmptyState icon={AlertTriangle} title="Nothing to show yet" body="No questions could be read from these papers. Remove the ones that failed and add papers with readable text." />
      ) : null}

      <Button title="Delete this analysis" icon={Trash2} variant="ghost" onPress={() => void remove()} testID="pp-delete" />
    </Screen>
  );
}
