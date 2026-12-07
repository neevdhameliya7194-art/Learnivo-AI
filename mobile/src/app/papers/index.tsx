/** Past-paper analyser: choose question papers from the library; plus saved analyses. */
import { router } from 'expo-router';
import { FileStack, FileUp, Play, ScanText } from 'lucide-react-native';
import { useState } from 'react';
import { PAPER_LIMITS } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { analysisFor, createPaperSet } from '@/services/pastPapers';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

export default function PapersHome() {
  const sets = useCollection('papers', { sort: byUpdatedDesc });
  const docs = useCollection('documents', { sort: byUpdatedDesc });
  const [title, setTitle] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);

  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= PAPER_LIMITS.papers ? c : [...c, id]));

  const start = () => {
    try {
      const rec = createPaperSet({ title, documentIds: chosen });
      setTitle('');
      setChosen([]);
      router.push(`/papers/${rec.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start the analysis', 'error');
    }
  };

  return (
    <Screen title="Past-paper analyser" subtitle="See which topics your exams ask most, and which questions repeat" back>
      <Card>
        <Stack gap={space.md}>
          <Input label="Subject or exam" value={title} onChangeText={setTitle} placeholder="e.g. Operating Systems end-sem" maxLength={80} testID="pp-title" />
          <Stack gap={space.xs}>
            <T variant="smallStrong">Question papers from your library (up to {PAPER_LIMITS.papers})</T>
            {docs.length ? (
              <Row wrap gap={space.xs}>
                {docs.map((d) => (
                  <Chip key={d.id} label={d.title} selected={chosen.includes(d.id)} onPress={() => toggle(d.id)} testID="pp-doc" />
                ))}
              </Row>
            ) : (
              <T variant="small" tone="muted" testID="pp-no-docs">
                Your library has no documents yet. Add each question paper first: a PDF or pasted text, or photos of a printed paper.
              </T>
            )}
          </Stack>
          <Row wrap gap={space.sm}>
            <Button title="Add a PDF or text" icon={FileUp} variant="secondary" onPress={() => router.push('/import')} testID="pp-import" />
            <Button title="Scan a printed paper" icon={ScanText} variant="secondary" onPress={() => router.push('/scan-pages')} />
          </Row>
          <T variant="caption" tone="faint" testID="pp-budget">
            Uses 1 AI request per paper{chosen.length ? ` (${chosen.length} chosen)` : ''}. The AI only lists the questions; each one is checked against the paper’s text and the counting is done on your device. Papers are sent to Groq, the AI service approved for private material. Use papers you are allowed to keep, such as your university’s published past papers.
          </T>
          <Button title="Analyse papers" icon={Play} onPress={start} disabled={!chosen.length || title.trim().length < 2} testID="pp-start" />
        </Stack>
      </Card>

      <SectionHeader title="Your analyses" />
      {sets.length ? (
        <Stack gap={space.sm}>
          {sets.map((s) => {
            const a = analysisFor(s);
            const waiting = s.papers.filter((p) => p.status === 'pending').length;
            return (
              <Card key={s.id} onPress={() => router.push(`/papers/${s.id}`)} testID="pp-item">
                <Row wrap>
                  <T variant="bodyStrong" style={{ flex: 1 }}>
                    {s.title}
                  </T>
                  {waiting ? <Badge label={`${waiting} to read`} tone="warning" /> : <Badge label={`${a.topics.length} topics`} tone="accent" />}
                </Row>
                <T variant="caption" tone="faint">
                  {[`${s.papers.length} paper${s.papers.length === 1 ? '' : 's'}`, `${a.questionCount} questions`, a.topics[0] ? `most asked: ${a.topics[0].name}` : null, relativeTime(s.updatedAt)].filter(Boolean).join(' · ')}
                </T>
              </Card>
            );
          })}
        </Stack>
      ) : (
        <EmptyState icon={FileStack} title="No analysis yet" body="Add two or more past papers of one subject. You will see the topics ranked by how often they were asked, with the actual questions." />
      )}
    </Screen>
  );
}
