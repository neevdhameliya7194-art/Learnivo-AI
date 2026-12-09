/** Syllabus tracker: paste or import a syllabus, get units and topics to tick off. No AI. */
import { router } from 'expo-router';
import { ClipboardList, FileText, ListChecks } from 'lucide-react-native';
import { useState } from 'react';
import { parseSyllabus, syllabusProgress, SYLLABUS_LIMITS } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, Input, ProgressBar, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { documentText } from '@/services/documents';
import { addSyllabus } from '@/services/syllabus';
import { space } from '@/theme/tokens';

const SAMPLE = 'Unit 1: Introduction\nOperating system functions, system calls, types of operating systems\n\nUnit 2: Process management\nProcess states – PCB – CPU scheduling (FCFS, SJF, round robin) – threads';

export default function SyllabusHome() {
  const list = useCollection('syllabi', { sort: byUpdatedDesc });
  const subjects = useCollection('subjects');
  const docs = useCollection('documents', { sort: byUpdatedDesc });
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const preview = text.trim() ? parseSyllabus(text) : null;

  const pickDocument = (id: string, docTitle: string) => {
    setDocumentId(id);
    setText(documentText(id, undefined, SYLLABUS_LIMITS.maxChars));
    if (!title.trim()) setTitle(docTitle.slice(0, SYLLABUS_LIMITS.titleMax));
    setError(null);
  };

  const save = () => {
    try {
      const { rec } = addSyllabus({ title, text, subjectId, documentId });
      setTitle('');
      setText('');
      setDocumentId(null);
      setError(null);
      router.push(`/syllabus/${rec.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the syllabus.');
    }
  };

  return (
    <Screen title="Syllabus tracker" subtitle="Your own syllabus as a checklist: see what is done and what is left" back>
      <Stack gap={space.md}>
        {list.length ? (
          <Stack gap={space.sm}>
            {list.map((s) => {
              const p = syllabusProgress(s.units);
              const subject = subjects.find((x) => x.id === s.subjectId);
              return (
                <Card key={s.id} onPress={() => router.push(`/syllabus/${s.id}`)} label={`Open syllabus ${s.title}, ${p.done} of ${p.total} topics done`} testID="syllabus-card">
                  <Stack gap={space.xs}>
                    <Row>
                      <T variant="h3" style={{ flex: 1 }} numberOfLines={2}>
                        {s.title}
                      </T>
                      {subject ? <Badge label={subject.name} tone="secondary" /> : null}
                    </Row>
                    <ProgressBar value={p.total ? p.done / p.total : 0} label={`${s.title} progress`} />
                    <T variant="small" tone="muted" testID="syllabus-card-progress">
                      {p.done} of {p.total} topics done ({p.percent}%){p.learning ? ` · ${p.learning} being learnt` : ''} · {s.units.length} unit{s.units.length === 1 ? '' : 's'}
                    </T>
                  </Stack>
                </Card>
              );
            })}
          </Stack>
        ) : (
          <EmptyState icon={ClipboardList} title="No syllabus yet" body="Paste the unit-by-unit topics from your university syllabus below. Learnivo turns them into a checklist." />
        )}

        <SectionHeader title="Add a syllabus" />
        <Card>
          <Stack gap={space.sm}>
            <Input label="Name" value={title} onChangeText={setTitle} placeholder="e.g. Operating Systems, Sem 4" maxLength={SYLLABUS_LIMITS.titleMax} testID="syllabus-title" />
            <Input
              label="Syllabus text"
              value={text}
              onChangeText={(t) => {
                setText(t);
                setDocumentId(null);
              }}
              placeholder={SAMPLE}
              multiline
              maxLength={SYLLABUS_LIMITS.maxChars}
              testID="syllabus-text"
            />
            <T variant="caption" tone="faint">
              Headings like “Unit 1”, “Module II” or “Chapter 3” start a unit. Topics can be separated by commas, semicolons, dashes or new lines. Book lists and course outcomes are left out. Nothing is sent anywhere: this is read on your device, not by AI.
            </T>
            {docs.length ? (
              <Stack gap={space.xs}>
                <T variant="smallStrong">Or use a document from your library</T>
                <Row wrap gap={space.xs}>
                  {docs.slice(0, 8).map((d) => (
                    <Chip key={d.id} icon={FileText} label={d.title} selected={documentId === d.id} onPress={() => pickDocument(d.id, d.title)} testID="syllabus-doc" />
                  ))}
                </Row>
              </Stack>
            ) : null}
            {subjects.length ? (
              <Stack gap={space.xs}>
                <T variant="smallStrong">Subject (optional)</T>
                <Row wrap gap={space.xs}>
                  <Chip label="None" selected={!subjectId} onPress={() => setSubjectId(null)} />
                  {subjects.map((s) => (
                    <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(s.id)} />
                  ))}
                </Row>
              </Stack>
            ) : null}
            {preview ? (
              <T variant="small" tone={preview.topicCount ? 'muted' : 'danger'} testID="syllabus-preview" accessibilityLiveRegion="polite">
                {preview.topicCount
                  ? `Found ${preview.topicCount} topic${preview.topicCount === 1 ? '' : 's'} in ${preview.units.length} unit${preview.units.length === 1 ? '' : 's'}. ${preview.notes.join(' ')}`
                  : preview.notes.join(' ')}
              </T>
            ) : null}
            {error ? (
              <T variant="small" tone="danger" accessibilityRole="alert" testID="syllabus-error">
                {error}
              </T>
            ) : null}
            <Button title="Make my checklist" icon={ListChecks} onPress={save} testID="syllabus-save" />
          </Stack>
        </Card>
        <T variant="caption" tone="faint">
          Your syllabus stays on this device and, when you are signed in, in your own account. You can rename, add or remove any unit or topic afterwards.
        </T>
      </Stack>
    </Screen>
  );
}
