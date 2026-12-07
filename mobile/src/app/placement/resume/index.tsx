/** Resume review: paste or import a resume, then see the checklist; plus saved resumes. */
import { router } from 'expo-router';
import { FileText, FileUp, ListChecks } from 'lucide-react-native';
import { useState } from 'react';
import { checkResume, RESUME_LIMITS, resumeOverall } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { pickFileText } from '@/services/documents';
import { createResume } from '@/services/resume';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

export default function ResumeHome() {
  const resumes = useCollection('resumes', { sort: byUpdatedDesc });
  const [text, setText] = useState('');
  const [role, setRole] = useState('');
  const [busy, setBusy] = useState(false);

  const pick = async () => {
    setBusy(true);
    try {
      const file = await pickFileText();
      if (file) {
        setText(file.text.slice(0, RESUME_LIMITS.textChars));
        toast('Text read from the file. Check it below, then tap Check my resume.', 'success');
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not read that file', 'error');
    } finally {
      setBusy(false);
    }
  };

  const start = () => {
    try {
      const rec = createResume({ text, role });
      setText('');
      setRole('');
      router.push(`/placement/resume/${rec.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save the resume', 'error');
    }
  };

  return (
    <Screen title="Resume review" subtitle="A 12-point check on your device, then an optional AI review with rewrites" back>
      <Card>
        <Stack gap={space.md}>
          <Input
            label="Your resume text"
            value={text}
            onChangeText={setText}
            multiline
            maxLength={RESUME_LIMITS.textChars}
            placeholder="Paste the text of your resume here, or choose the file below."
            style={{ minHeight: 160 }}
            hint={text ? `${text.trim().length.toLocaleString('en-IN')} characters` : undefined}
            testID="cv-text"
          />
          <Input label="Role you are applying for (optional)" value={role} onChangeText={setRole} placeholder="e.g. SDE intern, data analyst, graduate engineer trainee" maxLength={RESUME_LIMITS.roleChars} testID="cv-role" />
          <Row wrap gap={space.sm}>
            <Button title="Choose PDF or text file" icon={FileUp} variant="secondary" loading={busy} onPress={() => void pick()} testID="cv-pick" />
            <Button title="Check my resume" icon={ListChecks} onPress={start} disabled={!text.trim() || busy} testID="cv-start" />
          </Row>
          <T variant="caption" tone="faint">
            The checklist runs on your device: no AI, no internet, nothing sent. Reading a PDF needs internet (the file goes to the Learnivo server to extract its text and is not kept). Your resume is saved on your device and, when signed in, in your own synced records.
          </T>
        </Stack>
      </Card>

      <SectionHeader title="Your resumes" />
      {resumes.length ? (
        <Stack gap={space.sm}>
          {resumes.map((r) => {
            const check = checkResume(r.text);
            return (
              <Card key={r.id} onPress={() => router.push(`/placement/resume/${r.id}`)} testID="cv-item">
                <Row wrap>
                  <T variant="bodyStrong" style={{ flex: 1 }}>
                    {r.title}
                  </T>
                  <Badge label={`${check.passed}/${check.total} checks`} tone={check.passed >= check.total - 2 ? 'accent' : 'warning'} />
                  {r.review ? <Badge label={`AI ${resumeOverall(r.review).score}/5`} tone="secondary" /> : null}
                </Row>
                <T variant="caption" tone="faint">
                  {[`${check.words} words`, relativeTime(r.updatedAt)].join(' · ')}
                </T>
              </Card>
            );
          })}
        </Stack>
      ) : (
        <EmptyState icon={FileText} title="No resume checked yet" body="Paste your resume above. You will see what to fix first, with the exact lines, in a few seconds." />
      )}
    </Screen>
  );
}
