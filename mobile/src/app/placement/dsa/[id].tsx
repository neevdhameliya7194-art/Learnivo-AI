import { router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, Code2, Lightbulb, RotateCcw } from 'lucide-react-native';
import { View } from 'react-native';
import { dsaProblem } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { toast, xpToast } from '@/components/ui/feedback';
import { CodeCheck } from '@/components/judge/CodeCheck';
import { useCollection } from '@/hooks/useCollection';
import { markDsaSolved, mentorQuestion, reopenDsa, showNextHint } from '@/services/placement';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, space } from '@/theme/tokens';

export default function DsaProblemScreen() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = dsaProblem(String(id));
  const progress = useCollection('dsa').find((d) => d.problemId === id);
  if (!p) {
    return (
      <Screen title="DSA practice" back>
        <EmptyState icon={Code2} title="Problem not found" body="It may have been removed in an update. Go back to the list." />
      </Screen>
    );
  }
  const shown = progress?.hintsShown ?? 0;
  const solved = progress?.status === 'solved';
  const mono = { fontFamily: fonts.mono, fontSize: 14, lineHeight: 20, color: c.text };

  return (
    <Screen title={p.title} subtitle={`${p.pattern} · ${p.difficulty}`} back>
      <Card>
        <Stack gap={space.sm}>
          <T selectable>{p.statement}</T>
          {p.examples.map((e, i) => (
            <View key={i} style={{ backgroundColor: c.codeBg, borderRadius: radius.md, padding: space.sm, gap: 2 }}>
              <T style={mono} selectable>
                Input: {e.input}
              </T>
              <T style={mono} selectable>
                Output: {e.output}
              </T>
              {e.why ? (
                <T variant="caption" tone="muted">
                  {e.why}
                </T>
              ) : null}
            </View>
          ))}
          <Row gap={space.xs} wrap>
            <Badge label={`Aim for ${p.target}`} tone="secondary" />
            {solved ? <Badge label={progress?.verifiedAt ? 'Solved · tests passed' : 'Solved'} tone="accent" /> : null}
          </Row>
        </Stack>
      </Card>

      <SectionHeader title={`Hints (${shown} of ${p.hints.length})`} />
      <Stack gap={space.sm}>
        {p.hints.slice(0, shown).map((h, i) => (
          <Card key={i} testID="dsa-hint">
            <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
              <Lightbulb size={18} color={c.warning} />
              <T style={{ flex: 1 }}>
                <T variant="bodyStrong">Hint {i + 1}. </T>
                {h}
              </T>
            </Row>
          </Card>
        ))}
        {shown < p.hints.length ? (
          <Button title={shown ? 'Show the next hint' : 'Stuck? Show a hint'} icon={Lightbulb} variant="secondary" onPress={() => showNextHint(p.id)} testID="dsa-next-hint" />
        ) : (
          <T variant="caption" tone="faint">
            That was the last hint. Try writing the solution yourself before asking for more help.
          </T>
        )}
      </Stack>

      <SectionHeader title="Test your solution on" />
      <Card>
        {p.edgeCases.map((e, i) => (
          <T key={i} variant="small">
            • {e}
          </T>
        ))}
      </Card>

      <SectionHeader title="Check my JavaScript solution" />
      <CodeCheck problemId={p.id} savedCode={progress?.code} verified={!!progress?.verifiedAt} />

      <Stack gap={space.sm} style={{ marginTop: space.md }}>
        <Button
          title="Ask the code mentor to review my solution"
          icon={Code2}
          variant="secondary"
          onPress={() => router.push({ pathname: '/code', params: { question: mentorQuestion(p), action: 'hint' } })}
          testID="dsa-mentor"
        />
        {solved ? (
          <Button title="Practise it again" icon={RotateCcw} variant="ghost" onPress={() => reopenDsa(p.id)} testID="dsa-reopen" />
        ) : (
          <Button
            title="I solved it"
            icon={CircleCheck}
            onPress={() => {
              const r = markDsaSolved(p.id);
              if (r.xp) xpToast(r.xp, 'DSA problem');
              else toast('Marked as solved');
            }}
            testID="dsa-solved"
          />
        )}
        <T variant="caption" tone="faint">
          Writing in another language? Check it in your own editor or compiler, then mark it solved yourself; that earns learning XP once. Only JavaScript that passes the tests above earns the verified coding challenge reward.
        </T>
      </Stack>
    </Screen>
  );
}
