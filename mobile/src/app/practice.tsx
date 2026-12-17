/**
 * JEE Main and NEET practice (ADR-273): chapter-wise sets from the offline bank, timed mocks with
 * +4 / −1 marking, and links to the official NTA papers. Works with no AI and no internet.
 */
import { compChapterStock, compChapters, COMP_EXAMS, COMP_MOCK_PRESETS, COMP_SUBJECT_NAMES, oftenAsked, stageOf, type CompExam, type CompMockPreset, type CompSubject } from '@learnivo/shared';
import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { ExternalLink, Flame, ListChecks, Play, Timer } from 'lucide-react-native';
import { useState } from 'react';
import { Badge, Button, Card, Chip, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { practiceTopic, startCompMock, startCompPractice } from '@/services/compPractice';
import { recordTool } from '@/services/toolUsage';
import { useDb } from '@/stores/db';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const COUNTS = [10, 20, 30];
const OFFICIAL: Record<CompExam, { label: string; url: string }[]> = {
  jee: [{ label: 'JEE Main question papers and answer keys (NTA)', url: 'https://jeemain.nta.nic.in/question-papers/' }],
  neet: [{ label: 'NEET (UG) archive: papers and answer keys (NTA)', url: 'https://neet.nta.nic.in/archive/' }],
};

export default function PracticeScreen() {
  const params = useLocalSearchParams<{ mock?: string; exam?: string }>();
  const stage = useDb((s) => stageOf(s.profile));
  const [exam, setExam] = useState<CompExam>(params.exam === 'neet' || params.exam === 'jee' ? params.exam : stage === 'neet' ? 'neet' : 'jee');
  const subjects = COMP_EXAMS.find((e) => e.id === exam)!.subjects;
  const [subject, setSubject] = useState<CompSubject>('physics');
  const [chosen, setChosen] = useState<string[]>([]);
  const [count, setCount] = useState(10);
  const [preset, setPreset] = useState<CompMockPreset>('quick');
  const quizzes = useCollection('quizzes', { sort: byUpdatedDesc }).filter((q) => q.topicName === practiceTopic(exam));
  const mocks = useCollection('mocks', { sort: byUpdatedDesc });
  const active = mocks.find((m) => m.status === 'active');
  const attempts = useCollection('attempts');

  const subj: CompSubject = subjects.includes(subject) ? subject : 'physics';
  const chapters = compChapters(exam, subj);
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const switchExam = (e: CompExam) => {
    setExam(e);
    setChosen([]);
    if (!COMP_EXAMS.find((x) => x.id === e)!.subjects.includes(subject)) setSubject('physics');
  };

  const start = () => {
    try {
      const picked = chosen.length ? chosen : oftenAsked(exam, subj);
      recordTool('practice');
      router.push(`/quiz/${startCompPractice({ exam, chapters: picked, count })}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start', 'error');
    }
  };
  const startMock = () => {
    recordTool('mock');
    router.push(`/mock/${startCompMock({ exam, preset }).id}`);
  };
  const p = COMP_MOCK_PRESETS.find((x) => x.id === preset)!;
  const mockCount = subjects.reduce((n, s) => n + p.perSubject[s], 0);

  const mockCard = (
    <Card testID="practice-mock">
      <Stack gap={space.md}>
        <Row gap={space.sm}>
          <Timer size={20} color="#F59E0B" />
          <T variant="h3">Timed mock test</T>
        </Row>
        {active ? (
          <Button title={`Resume: ${active.title}`} icon={Play} onPress={() => router.push(`/mock/${active.id}`)} testID="practice-mock-resume" />
        ) : (
          <>
            <Row wrap gap={space.xs}>
              {COMP_MOCK_PRESETS.map((x) => (
                <Chip key={x.id} label={`${x.label} · ${x.minutes} min`} selected={preset === x.id} onPress={() => setPreset(x.id)} testID={`practice-preset-${x.id}`} />
              ))}
            </Row>
            <T variant="caption" tone="muted">
              {`${mockCount} questions in exam order (${subjects.map((s) => `${COMP_SUBJECT_NAMES[s]} ${p.perSubject[s]}`).join(', ')}). Marking +4 for right, −1 for wrong, 0 if left, as in ${exam === 'jee' ? 'JEE Main' : 'NEET'}. All single-answer MCQs.`}
            </T>
            <Button title={`Start ${p.label.toLowerCase()}`} icon={Timer} onPress={startMock} testID="practice-mock-start" />
          </>
        )}
      </Stack>
    </Card>
  );

  return (
    <Screen title="PYQ practice" subtitle="Most-asked chapters, past-paper style, works offline" back>
      <Segmented options={COMP_EXAMS.map((e) => ({ value: e.id, label: e.name }))} value={exam} onChange={switchExam} />

      {params.mock ? mockCard : null}

      <Card testID="practice-chapters">
        <Stack gap={space.md}>
          <Segmented options={subjects.map((s) => ({ value: s, label: COMP_SUBJECT_NAMES[s] }))} value={subj} onChange={(s) => setSubject(s)} />
          <Row wrap gap={space.xs}>
            {chapters.map((c) => {
              const stock = compChapterStock(c.id);
              if (!stock.written && !stock.generated) return null;
              return <Chip key={c.id} label={c.often ? `${c.name} 🔥` : c.name} selected={chosen.includes(c.id)} onPress={() => toggle(c.id)} testID={`chapter-${c.id}`} />;
            })}
          </Row>
          <Row gap={space.xs}>
            <Flame size={14} color="#F59E0B" />
            <T variant="caption" tone="faint" style={{ flex: 1 }}>
              🔥 Often asked: chapters that common analyses of recent papers list among the most repeated. It changes every year, so don’t skip the rest.
            </T>
          </Row>
          <T variant="caption" tone="muted">
            {chosen.length ? `${chosen.length} chapter${chosen.length === 1 ? '' : 's'} chosen.` : `None chosen: you get the often-asked ${COMP_SUBJECT_NAMES[subj]} chapters.`}
          </T>
          <Row wrap gap={space.xs}>
            {COUNTS.map((n) => (
              <Chip key={n} label={`${n} questions`} selected={count === n} onPress={() => setCount(n)} />
            ))}
          </Row>
          <Button title={`Practise ${count} questions`} icon={ListChecks} onPress={start} testID="practice-start" />
        </Stack>
      </Card>

      {params.mock ? null : mockCard}

      <Card>
        <Stack gap={space.sm}>
          <Row gap={space.sm}>
            <Badge label="Honest note" tone="secondary" />
          </Row>
          <T variant="small" tone="muted">
            These are original questions written in the pattern of past JEE Main and NEET papers (“PYQ-pattern”) and numericals made on your device, with worked answers. They are not the official question papers. For the real papers and answer keys, use NTA’s own pages:
          </T>
          {OFFICIAL[exam].map((o) => (
            <Button key={o.url} title={o.label} icon={ExternalLink} variant="secondary" onPress={() => void WebBrowser.openBrowserAsync(o.url)} />
          ))}
        </Stack>
      </Card>

      {quizzes.length ? (
        <>
          <SectionHeader title="Your practice sets" />
          {quizzes.slice(0, 8).map((q) => {
            const best = attempts.filter((a) => a.quizId === q.id).reduce((m, a) => Math.max(m, a.percent), -1);
            return (
              <Card key={q.id} onPress={() => router.push(`/quiz/${q.id}`)} label={`Open ${q.title}`}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Stack gap={2} style={{ flex: 1 }}>
                    <T variant="bodyStrong" numberOfLines={1}>
                      {q.title}
                    </T>
                    <T variant="caption" tone="faint">
                      {`${q.questions.length} questions · ${relativeTime(q.updatedAt)}`}
                    </T>
                  </Stack>
                  {best >= 0 ? <Badge label={`Best ${best}%`} tone={best >= 70 ? 'accent' : 'warning'} /> : null}
                </Row>
              </Card>
            );
          })}
        </>
      ) : null}
    </Screen>
  );
}
