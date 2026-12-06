import { router } from 'expo-router';
import { Save } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { isValidDateKey, parseRubric, rubricTotal } from '@learnivo/shared';
import { Button, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { createAssignment } from '@/services/assignment';
import { space } from '@/theme/tokens';

export default function NewAssignment() {
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState('');
  const [rubricText, setRubricText] = useState('');
  const [words, setWords] = useState('');
  const [due, setDue] = useState('');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rubric = useMemo(() => parseRubric(rubricText), [rubricText]);

  const save = () => {
    if (title.trim().length < 2) return setError('Give the assignment a short title.');
    if (brief.trim().length < 10) return setError('Paste or type the assignment brief (at least a sentence).');
    const wordTarget = words.trim() ? Number.parseInt(words, 10) : null;
    if (wordTarget !== null && (!Number.isFinite(wordTarget) || wordTarget < 100 || wordTarget > 20000)) return setError('Word limit should be between 100 and 20,000.');
    if (due && !isValidDateKey(due)) return setError('Use the date format YYYY-MM-DD.');
    const a = createAssignment({ title, brief, rubricText, wordTarget, due: due || null, subjectId });
    router.replace(`/assignment/${a.id}`);
  };

  return (
    <Screen title="New assignment" back>
      <Input label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Compare paging and segmentation" testID="assignment-title" />
      <Input label="Brief" value={brief} onChangeText={setBrief} multiline placeholder="Paste the task exactly as your teacher gave it" hint="Stays on your device and in your private cloud copy. Sent to the AI only when you ask for a plan or feedback." testID="assignment-brief" />
      <Input
        label="Marking scheme (optional)"
        value={rubricText}
        onChangeText={setRubricText}
        multiline
        placeholder={'One criterion per line, e.g.\nIntroduction - 5 marks\nAnalysis of algorithms (15)\nReferences: 5'}
        testID="assignment-rubric"
      />
      <Card>
        {rubric.length ? (
          <Stack gap={4}>
            <T variant="smallStrong">
              Found {rubric.length} criteria · {rubricTotal(rubric)} marks
            </T>
            {rubric.map((r) => (
              <T key={r.id} variant="small" tone="muted">
                • {r.name} — {r.maxMarks}
              </T>
            ))}
          </Stack>
        ) : (
          <T variant="small" tone="muted">
            {rubricText.trim() ? 'No marks found yet. Put the marks on each line, like “Design - 10 marks”.' : 'No marking scheme? A general one is used (understanding, analysis, structure, evidence, presentation) and labelled as such.'}
          </T>
        )}
      </Card>
      <Row wrap style={{ alignItems: 'flex-start' }}>
        <Stack style={{ flex: 1, minWidth: 140 }} gap={space.xs}>
          <Input label="Word limit (optional)" value={words} onChangeText={setWords} keyboardType="number-pad" placeholder="1500" testID="assignment-words" />
        </Stack>
        <Stack style={{ flex: 1, minWidth: 140 }} gap={space.xs}>
          <Input label="Due date (optional)" value={due} onChangeText={setDue} placeholder="YYYY-MM-DD" autoCapitalize="none" testID="assignment-due" />
        </Stack>
      </Row>
      {subjects.length ? (
        <Stack gap={space.xs}>
          <T variant="smallStrong">Subject</T>
          <Row wrap>
            {subjects.map((s) => (
              <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(subjectId === s.id ? null : s.id)} />
            ))}
          </Row>
        </Stack>
      ) : null}
      {error ? (
        <T variant="small" tone="danger" accessibilityRole="alert">
          {error}
        </T>
      ) : null}
      <Button title="Save and continue" icon={Save} onPress={save} testID="assignment-save" />
    </Screen>
  );
}
