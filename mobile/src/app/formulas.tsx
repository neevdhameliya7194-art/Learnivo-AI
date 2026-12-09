import { formulaSheet, formulaSheetMarkdown } from '@learnivo/shared';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { Copy, Download, NotebookPen, Sigma } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Badge, Button, Card, Chip, EmptyState, Row, Screen, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { Markdown } from '@/components/ui/Markdown';
import { useCollection } from '@/hooks/useCollection';
import { getState, live } from '@/stores/db';
import { space } from '@/theme/tokens';
import { exportTextFile, safeFileName } from '@/utils/exportFile';

/** Formula sheet (ADR-149): every formula from a subject's notes on one page. Offline, not AI. */
export default function FormulaSheetScreen() {
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const notes = useCollection('notes', { sort: (a, b) => a.title.localeCompare(b.title) });
  const [subjectId, setSubjectId] = useState<string | null>(null);

  const subjectName = subjectId ? (subjects.find((s) => s.id === subjectId)?.name ?? 'Subject') : 'All subjects';
  const title = `${subjectName} — formula sheet`;
  const sections = useMemo(
    () =>
      formulaSheet(
        notes
          // Earlier formula sheets saved as notes are not read back in.
          .filter((n) => (!subjectId || n.subjectId === subjectId) && !n.title.endsWith('— formula sheet'))
          .map((n) => ({ id: n.id, title: n.title || 'Untitled note', text: n.body })),
      ),
    [notes, subjectId],
  );
  const total = sections.reduce((n, s) => n + s.formulas.length, 0);
  const markdown = formulaSheetMarkdown(title, sections);

  const saveAsNote = () => {
    const s = getState();
    const existing = live(s.data.notes).find((n) => n.title === title);
    const body = markdown.replace(/^# .*\n\n/, '');
    if (existing) {
      s.update('notes', existing.id, { body });
      toast('Formula sheet note updated', 'success');
      router.push(`/note/${existing.id}`);
    } else {
      const note = s.create('notes', { title, body, subjectId, topicName: null, origin: 'offline' });
      toast('Saved as a note: it works offline and syncs like your other notes', 'success');
      router.push(`/note/${note.id}`);
    }
  };

  return (
    <Screen title="Formula sheet" subtitle="Every formula from your notes on one page" back>
      <Row wrap>
        <Chip label="All subjects" selected={!subjectId} onPress={() => setSubjectId(null)} />
        {subjects.map((s) => (
          <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(s.id)} />
        ))}
      </Row>

      {!sections.length ? (
        <EmptyState
          icon={Sigma}
          title="No formulas found yet"
          body={`None of the notes${subjectId ? ` in ${subjectName}` : ''} has a formula line yet. Lines like “v = u + a t”, maths in $…$, or complexities like O(n log n) are collected here.`}
          action="Open Study"
          onAction={() => router.push('/study')}
        />
      ) : (
        <Stack gap={space.md} testID="formula-sheet">
          <Row wrap>
            <Badge label="Offline extract (not AI)" tone="muted" />
            <T variant="small" tone="muted">
              {total} formula{total === 1 ? '' : 's'} from {sections.length} note{sections.length === 1 ? '' : 's'}, repeats removed
            </T>
          </Row>
          {sections.map((s) => (
            <Card key={s.sourceId} testID="formula-section">
              <Button title={s.title} variant="ghost" size="sm" onPress={() => router.push(`/note/${s.sourceId}`)} style={{ alignSelf: 'flex-start', marginLeft: -space.sm }} />
              <Markdown source={s.formulas.map((f) => `- ${f}`).join('\n')} />
            </Card>
          ))}
          <Row wrap>
            <Button title="Save as note" icon={NotebookPen} onPress={saveAsNote} testID="formula-save" />
            <Button
              title="Copy"
              icon={Copy}
              variant="secondary"
              onPress={async () => {
                await Clipboard.setStringAsync(markdown);
                toast('Copied');
              }}
            />
            <Button
              title="Export .md"
              icon={Download}
              variant="secondary"
              onPress={async () => {
                try {
                  await exportTextFile(safeFileName(title, 'md'), markdown, 'text/markdown');
                } catch (e) {
                  toast(e instanceof Error ? e.message : 'Export failed', 'error');
                }
              }}
            />
          </Row>
          <T variant="caption" tone="faint">
            Collected by simple rules from your own notes. Check each formula against your textbook before an exam.
          </T>
        </Stack>
      )}
    </Screen>
  );
}
