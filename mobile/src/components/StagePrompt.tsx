import { UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { gradesFor, STAGES, type Stage } from '@learnivo/shared';
import { Button, Card, Chip, Row, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { IconBubble } from '@/components/ui/IconBubble';
import { closeStagePrompt } from '@/services/guide';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SHORT: Record<Stage, string> = { school: 'School', jee: 'JEE', neet: 'NEET', college: 'College' };

/**
 * One-time card for students who joined before student types existed: saves `stage` and `grade`
 * to the profile exactly like Profile → Edit does. "Not now" hides it for good (Profile still has it).
 */
export function StagePrompt() {
  const { c } = useTheme();
  const [stage, setStage] = useState<Stage | null>(null);
  const [grade, setGrade] = useState('');
  const grades = stage ? gradesFor(stage) : [];

  const save = () => {
    if (!stage) return;
    getState().setProfile({ stage, grade: grades.includes(grade) ? grade : '' });
    closeStagePrompt();
    toast(`Saved. Home now fits ${stage === 'college' ? 'college students' : STAGES.find((s) => s.id === stage)?.label ?? 'you'}. Change it anytime in Profile.`, 'success');
  };

  return (
    <Card testID="stage-prompt">
      <Row style={{ alignItems: 'flex-start' }}>
        <IconBubble icon={UserRound} tint={c.secondary} />
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="h3" accessibilityRole="header">
            Which describes you?
          </T>
          <T variant="small" tone="muted">
            Learnivo now shapes Home, tools and tutor answers for school, JEE, NEET and college students.
          </T>
        </View>
      </Row>
      <Row wrap gap={space.xs}>
        {(Object.keys(SHORT) as Stage[]).map((id) => (
          <Chip
            key={id}
            label={SHORT[id]}
            selected={stage === id}
            onPress={() => {
              setStage(id);
              if (!gradesFor(id).includes(grade)) setGrade('');
            }}
            testID={`stage-prompt-${id}`}
          />
        ))}
      </Row>
      {grades.length ? (
        <>
          <T variant="smallStrong">Which class? (optional)</T>
          <Row wrap gap={space.xs}>
            {grades.map((g) => (
              <Chip key={g} label={g === 'Dropper' ? 'Dropper' : `Class ${g}`} selected={grade === g} onPress={() => setGrade(grade === g ? '' : g)} testID={`stage-prompt-grade-${g}`} />
            ))}
          </Row>
        </>
      ) : null}
      <Row wrap gap={space.xs}>
        <Button title="Save" size="sm" disabled={!stage} onPress={save} testID="stage-prompt-save" />
        <Button title="Not now" size="sm" variant="ghost" onPress={closeStagePrompt} testID="stage-prompt-later" />
      </Row>
    </Card>
  );
}
