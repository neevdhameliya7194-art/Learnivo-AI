import { router, useLocalSearchParams } from 'expo-router';
import { BookOpen, CheckCircle2, FileText, GitFork, Layers, ListChecks, NotebookPen, Sparkles, Square, XCircle, type LucideIcon } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { Badge, Button, Card, Chip, Input, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { useCollection, useRecord } from '@/hooks/useCollection';
import { AI_STATUS_LABEL, useAiStatus } from '@/hooks/useAiStatus';
import { generateArtifacts, type ArtifactKind, type ArtifactResult } from '@/services/generate';
import { documentSpan } from '@/services/documents';
import { coverageText, enableLongReader, longReaderAllowed, sourceLimit } from '@/services/longReader';
import { useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { parsePageRange } from '@/utils/pages';

const KINDS: { kind: ArtifactKind; label: string; icon: LucideIcon; hint: string }[] = [
  { kind: 'notes', label: 'Notes', icon: NotebookPen, hint: 'Summary, key concepts, formulas, examples' },
  { kind: 'quiz', label: 'Quiz', icon: ListChecks, hint: 'Multiple-choice with explanations' },
  { kind: 'flashcards', label: 'Flashcards', icon: Layers, hint: 'Spaced-repetition deck' },
  { kind: 'mindmap', label: 'Mind map', icon: GitFork, hint: 'Branches of the topic you can expand, edit and export' },
];

type SourceKind = 'topic' | 'document' | 'text';

export default function CreateScreen() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ topic?: string; kinds?: string; fromMessage?: string; fromNote?: string; doc?: string }>();
  const status = useAiStatus();
  const message = useRecord('messages', params.fromMessage);
  const note = useRecord('notes', params.fromNote);
  const documents = useCollection('documents', { filter: (d) => !d.scanned, sort: (a, b) => b.updatedAt.localeCompare(a.updatedAt) });
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });

  const initialText = message?.content ?? note?.body ?? '';
  const [source, setSource] = useState<SourceKind>(params.doc ? 'document' : initialText ? 'text' : 'topic');
  const [topic, setTopic] = useState(params.topic ?? note?.title ?? '');
  const [text, setText] = useState(initialText);
  const [docId, setDocId] = useState<string | null>(params.doc ?? documents[0]?.id ?? null);
  const [pages, setPages] = useState('');
  const [subjectId, setSubjectId] = useState<string | null>(note?.subjectId ?? null);
  const [kinds, setKinds] = useState<ArtifactKind[]>(() => {
    const k = (params.kinds ?? '').split(',').filter((x): x is ArtifactKind => ['notes', 'quiz', 'flashcards', 'mindmap'].includes(x));
    return k.length ? k : ['notes', 'quiz', 'flashcards'];
  });
  const [count, setCount] = useState(8);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ArtifactResult[] | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  const doc = documents.find((d) => d.id === docId) ?? null;
  const readerOn = useDb((st) => st.settings.geminiForDocs === true);
  const chunks = useDb((st) => st.data.chunks);
  const limit = sourceLimit(readerOn);
  // What one request will read, so nothing is cut off silently.
  const span = source === 'document' && doc ? documentSpan(doc.id, pages.trim() ? parsePageRange(pages, doc.pageCount) : undefined, limit, chunks) : null;
  const textTooLong = source === 'text' && text.trim().length > limit;
  const cutOff = !!span?.truncated || textTooLong;
  const toggle = (k: ArtifactKind) => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));

  const run = async () => {
    const t = topic.trim() || doc?.title || '';
    if (t.length < 2) return toast('Add a topic name', 'error');
    if (!kinds.length) return toast('Pick at least one thing to create', 'error');
    if (source === 'document' && !doc) return toast('Choose a document first', 'error');
    if (source === 'text' && text.trim().length < 40) return toast('Paste at least a paragraph of source text', 'error');
    const pageList = source === 'document' && doc && pages.trim() ? parsePageRange(pages, doc.pageCount) : undefined;
    if (pages.trim() && source === 'document' && !pageList?.length) return toast('Page range not understood. Try “3-7, 10”.', 'error');
    setBusy(true);
    setResults(null);
    ctrl.current = new AbortController();
    try {
      const res = await generateArtifacts(
        {
          topic: t,
          subjectId: subjectId ?? (source === 'document' ? doc?.subjectId : null) ?? null,
          documentId: source === 'document' ? doc?.id : null,
          pages: pageList,
          sourceText: source === 'text' ? text : undefined,
          kinds,
          count,
          difficulty,
        },
        ctrl.current.signal,
      );
      setResults(res);
    } catch (e) {
      if (!ctrl.current?.signal.aborted) toast(e instanceof Error ? e.message : 'Generation failed', 'error');
    } finally {
      setBusy(false);
      ctrl.current = null;
    }
  };

  const open = (r: ArtifactResult) => {
    if (!r.id) return;
    if (r.kind === 'notes') router.push(`/note/${r.id}`);
    else if (r.kind === 'quiz') router.push(`/quiz/${r.id}`);
    else if (r.kind === 'mindmap') router.push(`/mindmap/${r.id}`);
    else router.push(`/deck/${r.id}`);
  };

  return (
    <Screen title="Create study pack" subtitle="One source → notes, quiz, flashcards and mind map" back>
      <View style={{ gap: space.xs, alignItems: 'flex-start' }}>
        <Badge label={AI_STATUS_LABEL[status]} tone={status === 'online' ? 'accent' : 'warning'} />
        {status !== 'online' ? (
          <T variant="caption" tone="faint">
            Without AI, Learnivo extracts definitions and key sentences from your source (clearly labelled, not AI).
          </T>
        ) : null}
      </View>

      <Stack>
        <T variant="smallStrong">Source</T>
        <Segmented
          value={source}
          onChange={setSource}
          options={[
            { value: 'topic', label: 'Topic' },
            { value: 'document', label: 'Document' },
            { value: 'text', label: 'Paste text' },
          ]}
        />
        <Input label="Topic" value={topic} onChangeText={setTopic} placeholder={doc && source === 'document' ? doc.title : 'e.g. Process scheduling algorithms'} testID="create-topic" />
        {source === 'topic' ? (
          <T variant="caption" tone="faint">
            Topic-only generation needs AI. For source-grounded material that works offline, use a document or pasted text.
          </T>
        ) : null}
        {source === 'document' ? (
          documents.length ? (
            <>
              <Row wrap>
                {documents.map((d) => (
                  <Chip key={d.id} label={d.title} icon={BookOpen} selected={docId === d.id} onPress={() => setDocId(d.id)} />
                ))}
              </Row>
              {doc ? <Input label={`Pages (optional, 1–${doc.pageCount})`} value={pages} onChangeText={setPages} placeholder="e.g. 3-7, 10 — leave empty for the whole document" /> : null}
              {span ? (
                <T variant="small" tone={span.truncated ? 'warning' : 'muted'} testID="create-coverage">
                  {coverageText(span)}
                </T>
              ) : null}
              <T variant="caption" tone="faint">
                {readerOn
                  ? 'Long documents are read by Google Gemini (you turned this on in Privacy); shorter ones go to AI services that don’t train on them.'
                  : 'Document content is only sent to AI services that don’t train on it by policy (see Privacy). If none is available, offline extraction is used.'}
              </T>
            </>
          ) : (
            <Button title="Import a document first" icon={FileText} variant="secondary" onPress={() => router.push('/import')} />
          )
        ) : null}
        {source === 'text' ? <Input label="Source text" value={text} onChangeText={setText} multiline style={{ minHeight: 160 }} placeholder="Paste lecture notes or a textbook section" /> : null}
        {textTooLong ? (
          <T variant="small" tone="warning" testID="create-coverage">
            {`Only the first ${limit.toLocaleString('en-IN')} of ${text.trim().length.toLocaleString('en-IN')} characters fit in one request.`}
          </T>
        ) : null}
        {cutOff && !readerOn && longReaderAllowed() ? (
          <Card testID="long-reader-offer">
            <Stack gap={space.xs}>
              <T variant="bodyStrong">Read all of it?</T>
              <T variant="small" tone="muted">
                Google Gemini can read the whole thing in one go, for free. It stays off until you allow it, because Google may use what you send.
              </T>
              <Button title="Read the whole document" icon={BookOpen} size="sm" variant="secondary" onPress={() => void enableLongReader()} testID="long-reader-enable" />
            </Stack>
          </Card>
        ) : null}
      </Stack>

      <Stack gap={space.sm}>
        <SectionHeader title="Create" />
        <T variant="caption" tone="faint">
          Pick only what you need — each item uses one AI request from your free daily allowance.
        </T>
        {KINDS.map((k) => {
          const sel = kinds.includes(k.kind);
          return (
            <Card key={k.kind} onPress={() => toggle(k.kind)} checked={sel} label={k.label} style={sel ? { borderColor: c.accent } : undefined}>
              <Row>
                <k.icon size={20} color={sel ? c.accent : c.textMuted} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{k.label}</T>
                  <T variant="caption" tone="faint">
                    {k.hint}
                  </T>
                </View>
                {sel ? <CheckCircle2 size={20} color={c.accent} /> : <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: c.border }} />}
              </Row>
            </Card>
          );
        })}
        {kinds.some((k) => k === 'quiz' || k === 'flashcards') ? (
          <>
            <T variant="smallStrong">Number of questions / cards</T>
            <Row wrap>
              {(readerOn ? [5, 8, 12, 20, 30, 40] : [5, 8, 12, 20]).map((n) => (
                <Chip key={n} label={String(n)} selected={count === n} onPress={() => setCount(n)} />
              ))}
            </Row>
            <T variant="smallStrong">Difficulty</T>
            <Segmented value={difficulty} onChange={setDifficulty} options={[{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }]} />
          </>
        ) : null}
        {subjects.length ? (
          <>
            <T variant="smallStrong">Save under subject</T>
            <Row wrap>
              <Chip label="None" selected={!subjectId} onPress={() => setSubjectId(null)} />
              {subjects.map((s) => (
                <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(s.id)} />
              ))}
            </Row>
          </>
        ) : null}
      </Stack>

      {busy ? (
        <Row>
          <Button title="Creating…" icon={Sparkles} loading onPress={() => undefined} style={{ flex: 1 }} />
          <Button title="Stop" icon={Square} variant="secondary" onPress={() => ctrl.current?.abort()} />
        </Row>
      ) : (
        <Button title={`Create ${kinds.length} item${kinds.length === 1 ? '' : 's'}`} icon={Sparkles} size="lg" onPress={() => void run()} disabled={!kinds.length} testID="create-run" />
      )}

      {results ? (
        <Stack gap={space.sm}>
          <SectionHeader title="Results" />
          {results.map((r, i) => (
            <Card key={i} onPress={r.id ? () => open(r) : undefined} label={r.id ? `Open ${r.kind}` : undefined}>
              <Row style={{ alignItems: 'flex-start' }}>
                {r.status === 'failed' ? <XCircle size={20} color={c.danger} /> : <CheckCircle2 size={20} color={r.status === 'ai' ? c.secondary : c.accent} />}
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{KINDS.find((k) => k.kind === r.kind)?.label}</T>
                  <T variant="small" tone={r.status === 'failed' ? 'danger' : 'muted'}>
                    {r.message}
                  </T>
                </View>
                {r.status === 'ai' ? <Badge label="AI" tone="secondary" /> : r.status === 'offline' ? <Badge label="Not AI" tone="muted" /> : null}
              </Row>
            </Card>
          ))}
        </Stack>
      ) : null}
    </Screen>
  );
}
