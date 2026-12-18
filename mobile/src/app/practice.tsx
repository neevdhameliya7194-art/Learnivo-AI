/**
 * JEE Main and NEET practice (ADR-273): chapter-wise sets from the offline bank, timed mocks with
 * +4 / −1 marking, and the official NTA JEE Main papers (ADR-276). Works with no AI and no internet.
 */
import { OFFICIAL_PAPERS, compChapter, compChapterStock, compChapters, COMP_EXAMS, COMP_MOCK_PRESETS, COMP_SUBJECT_NAMES, compNumericChapters, oftenAsked, stageOf, type CompExam, type CompMockPreset, type CompSubject } from '@learnivo/shared';
import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, ExternalLink, FileCheck2, Flame, Library, ListChecks, Play, Timer } from 'lucide-react-native';
import { useState } from 'react';
import { Badge, Button, Card, Chip, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { practiceTopic, startCompMock, startCompPractice, type CompQuestionType } from '@/services/compPractice';
import { markTried, recordTool } from '@/services/toolUsage';
import { useDb } from '@/stores/db';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const COUNTS = [10, 20, 30];
const QUESTION_TYPES: { value: CompQuestionType; label: string }[] = [
  { value: 'mcq', label: 'Multiple choice' },
  { value: 'numeric', label: 'Numerical' },
  { value: 'mixed', label: 'Mixed' },
];
const OFFICIAL: Record<CompExam, { label: string; url: string }[]> = {
  jee: [{ label: 'JEE Main question papers and answer keys (NTA)', url: 'https://jeemain.nta.nic.in/question-papers/' }],
  neet: [{ label: 'NEET (UG) archive: papers and answer keys (NTA)', url: 'https://neet.nta.nic.in/archive/' }],
};

export default function PracticeScreen() {
  const params = useLocalSearchParams<{ mock?: string; exam?: string; chapter?: string }>();
  const stage = useDb((s) => stageOf(s.profile));
  // `chapter` (from a mock's "Practise this chapter") preselects that chapter in its exam and subject.
  const linked = typeof params.chapter === 'string' ? compChapter(params.chapter) : undefined;
  const [exam, setExam] = useState<CompExam>(() => {
    const wanted: CompExam | null = params.exam === 'neet' || params.exam === 'jee' ? params.exam : null;
    const preferred: CompExam = wanted ?? (stage === 'neet' ? 'neet' : 'jee');
    if (linked && !linked.exams.includes(preferred)) return linked.exams[0] ?? preferred;
    return preferred;
  });
  const subjects = COMP_EXAMS.find((e) => e.id === exam)!.subjects;
  const [subject, setSubject] = useState<CompSubject>(linked?.subject ?? 'physics');
  const [chosen, setChosen] = useState<string[]>(linked ? [linked.id] : []);
  const [qtype, setQtype] = useState<CompQuestionType>('mcq');
  const [count, setCount] = useState(10);
  const [preset, setPreset] = useState<CompMockPreset>('quick');
  const quizzes = useCollection('quizzes', { sort: byUpdatedDesc }).filter((q) => q.topicName === practiceTopic(exam));
  const mocks = useCollection('mocks', { sort: byUpdatedDesc });
  const active = mocks.find((m) => m.status === 'active');
  const attempts = useCollection('attempts');

  const subj: CompSubject = subjects.includes(subject) ? subject : 'physics';
  // Numerical-value questions are a JEE Main format; NEET is multiple-choice only.
  const type: CompQuestionType = exam === 'jee' ? qtype : 'mcq';
  const numericIds = compNumericChapters();
  const chapters = compChapters(exam, subj).filter((c) => type !== 'numeric' || numericIds.includes(c.id));
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const switchExam = (e: CompExam) => {
    setExam(e);
    setChosen([]);
    if (!COMP_EXAMS.find((x) => x.id === e)!.subjects.includes(subject)) setSubject('physics');
  };
  const switchType = (t: CompQuestionType) => {
    setQtype(t);
    if (t === 'numeric') setChosen((c) => c.filter((id) => numericIds.includes(id)));
  };
  /** Often-asked chapters of the subject (those with numerical questions, in Numerical mode). */
  const defaults = () => {
    const often = oftenAsked(exam, subj);
    if (type !== 'numeric') return often;
    const withNumeric = often.filter((id) => numericIds.includes(id));
    return withNumeric.length ? withNumeric : chapters.map((c) => c.id);
  };

  const start = () => {
    try {
      const picked = chosen.length ? chosen : defaults();
      recordTool('practice');
      markTried('practice');
      router.push(`/quiz/${startCompPractice({ exam, chapters: picked, count, type })}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start', 'error');
    }
  };
  const startMock = () => {
    recordTool('mock');
    markTried('mock');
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
              {`${mockCount} questions in exam order (${subjects.map((s) => `${COMP_SUBJECT_NAMES[s]} ${p.perSubject[s]}`).join(', ')}). Marking +4 for right, −1 for wrong, 0 if left, as in ${exam === 'jee' ? 'JEE Main' : 'NEET'}. ${
                exam === 'jee'
                  ? `Each subject has ${p.perSubject.physics - p.jeeNumeric} single-answer MCQs, then ${p.jeeNumeric} numerical-value questions where you type the number (like Sections A and B).`
                  : 'All single-answer MCQs.'
              } After you submit, you get a mistake analysis.`}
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

      {exam ? (
        <Card onPress={() => router.push(exam === 'jee' ? '/pyq/jee-main' : '/pyq/neet')} label="Open chapter-wise PYQs" testID="practice-pyq">
          <Row gap={space.sm}>
            <Library size={22} color="#818CF8" />
            <Stack gap={2} style={{ flex: 1 }}>
              <T variant="bodyStrong">Chapter-wise PYQs</T>
              <T variant="caption" tone="muted">{exam === 'jee' ? `Every real JEE Main question from ${OFFICIAL_PAPERS.length} NTA papers, by chapter and topic, with worked solutions and your own tests.` : 'NEET chapters and topics from NCERT, with Learnivo’s past-paper-pattern questions, filters and your own tests.'}</T>
            </Stack>
            <ChevronRight size={18} color="#94A3B8" />
          </Row>
        </Card>
      ) : null}
      {exam === 'jee' ? (
        <Card onPress={() => router.push('/official-papers')} label="Open the official JEE Main papers" testID="practice-official">
          <Row gap={space.sm}>
            <FileCheck2 size={22} color="#22C55E" />
            <Stack gap={2} style={{ flex: 1 }}>
              <T variant="bodyStrong">Official JEE Main papers</T>
              <T variant="caption" tone="muted">{`${OFFICIAL_PAPERS.length} real NTA papers from 2025 and 2026, with NTA’s final answer keys. Take one as a 3-hour exam or practise by subject.`}</T>
            </Stack>
            <ChevronRight size={18} color="#94A3B8" />
          </Row>
        </Card>
      ) : null}

      {params.mock ? mockCard : null}

      <Card testID="practice-chapters">
        <Stack gap={space.md}>
          {linked && chosen.includes(linked.id) ? (
            <T variant="small" testID="practice-linked-chapter">
              {`From your mock analysis: ${linked.name} is selected. Choose how many questions, then tap Practise.`}
            </T>
          ) : null}
          <Segmented options={subjects.map((s) => ({ value: s, label: COMP_SUBJECT_NAMES[s] }))} value={subj} onChange={(s) => setSubject(s)} />
          {exam === 'jee' ? (
            <Stack gap={space.xs} testID="practice-question-type">
              <T variant="smallStrong">Question type</T>
              <Row wrap gap={space.xs}>
                {QUESTION_TYPES.map((t) => (
                  <Chip key={t.value} label={t.label} selected={qtype === t.value} onPress={() => switchType(t.value)} testID={`practice-type-${t.value}`} />
                ))}
              </Row>
              {qtype !== 'mcq' ? (
                <T variant="caption" tone="muted">
                  {qtype === 'numeric'
                    ? 'You type the answer as a number. Whole-number answers must be exact; decimals count when correct to two decimal places or within 1%. Only chapters with numerical questions are listed.'
                    : 'About one question in five is numerical (type the number), as in JEE Main; the rest are single-answer MCQs.'}
                </T>
              ) : null}
            </Stack>
          ) : null}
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
            These are original questions written in the pattern of past JEE Main and NEET papers (“PYQ-pattern”) and numericals made on your device, with worked answers. They are not the official question papers. {exam === 'jee' ? 'The real JEE Main papers are under Official JEE Main papers above. NTA’s own pages:' : 'NTA publishes NEET (UG) answer keys but not the question booklets, so Learnivo can’t offer official NEET papers. NTA’s own pages:'}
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
