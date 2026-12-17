/**
 * CBSE board exam prep, Class 8–12: chapter practice from the offline bank, a timed board-style
 * practice paper, videos and NCERT books per chapter, and links to CBSE's official sample papers.
 * Works with no AI and no internet (only the links need a connection).
 */
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { BookOpen, CirclePlay, ExternalLink, FileText, ListChecks, Play, Star, Timer } from 'lucide-react-native';
import { useState } from 'react';
import { BOARD_CLASSES, BOARD_SUBJECT_NAMES, boardChapters, boardClassOf, boardSubjects, type BoardClass, type BoardSubject } from '@learnivo/shared/src/board';
import { boardChapterStock, boardHighWeight, boardPaper } from '@learnivo/shared/src/boardPractice';
import { Badge, Button, Card, Chip, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { boardTopic, NCERT_TEXTBOOKS, officialPapers, paperOf, startBoardMock, startBoardPaper, startBoardPractice, useBoardPaper, videoSearchUrl } from '@/services/boardPractice';
import { recordTool } from '@/services/toolUsage';
import { useDb } from '@/stores/db';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const COUNTS = [10, 20, 30];
const open = (url: string) => void WebBrowser.openBrowserAsync(url);

export default function BoardScreen() {
  const grade = useDb((s) => s.profile.grade);
  const [cls, setCls] = useState<BoardClass>(() => boardClassOf(grade, grade === 'Dropper' ? 12 : 10));
  const [subject, setSubject] = useState<BoardSubject>(() => boardSubjects(cls)[0]!);
  const [chosen, setChosen] = useState<string[]>([]);
  const [count, setCount] = useState(10);
  const { state: paperState } = useBoardPaper();
  const quizzes = useCollection('quizzes', { sort: byUpdatedDesc }).filter((q) => q.topicName === boardTopic(cls));
  const attempts = useCollection('attempts');

  const subjects = boardSubjects(cls);
  const subj: BoardSubject = subjects.includes(subject) ? subject : subjects[0]!;
  const chapters = boardChapters(cls, subj).filter((c) => {
    const s = boardChapterStock(c.id);
    return s.written > 0 || s.generated;
  });
  const anyWeight = chapters.some((c) => c.boardWeight);
  const picked = chosen.filter((id) => chapters.some((c) => c.id === id));
  const watchList = picked.length ? chapters.filter((c) => picked.includes(c.id)) : anyWeight ? chapters.filter((c) => c.boardWeight) : chapters;
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const switchClass = (c: BoardClass) => {
    setCls(c);
    setChosen([]);
    if (!boardSubjects(c).includes(subject)) setSubject(boardSubjects(c)[0]!);
  };
  const switchSubject = (s: BoardSubject) => {
    setSubject(s);
    setChosen([]);
  };

  const start = () => {
    try {
      recordTool('board');
      const ids = picked.length ? picked : boardHighWeight(cls, subj);
      router.push(`/quiz/${startBoardPractice({ cls, subject: subj, chapters: ids, count })}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start', 'error');
    }
  };

  // The paper for this class and subject: its shape (sections, marks, time) does not depend on the seed.
  const shape = boardPaper(cls, subj, 1);
  const hasShorts = shape.shorts.length > 0;
  const inProgress = paperState && !paperState.finishedAt ? paperState : null;
  const startPaper = async () => {
    if (inProgress && !(await confirm('Start a new paper?', 'Your unfinished paper will be replaced. A Section A you already submitted stays in your mock history.', 'Start new'))) return;
    recordTool('board');
    const st = startBoardPaper(cls, subj);
    if (hasShorts) {
      router.push('/board-paper');
      return;
    }
    // MCQ-only paper: straight into the timed player.
    try {
      router.push(`/mock/${startBoardMock(st).id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start', 'error');
    }
  };
  const resume = () => {
    if (!inProgress) return;
    if (paperOf(inProgress).shorts.length) router.push('/board-paper');
    else if (inProgress.mockId) router.push(`/mock/${inProgress.mockId}`);
    else router.push('/board-paper');
  };

  return (
    <Screen title="Board exam prep" subtitle="CBSE Class 8–12 · NCERT chapters · works offline" back>
      <Stack gap={space.xs}>
        <T variant="smallStrong">Class</T>
        <Row wrap gap={space.xs}>
          {BOARD_CLASSES.map((c) => (
            <Chip key={c} label={`Class ${c}`} selected={cls === c} onPress={() => switchClass(c)} testID={`board-class-${c}`} />
          ))}
        </Row>
      </Stack>

      <Card testID="board-chapters">
        <Stack gap={space.md}>
          <Segmented options={subjects.map((s) => ({ value: s, label: BOARD_SUBJECT_NAMES[s] }))} value={subj} onChange={switchSubject} />
          <Row wrap gap={space.xs}>
            {chapters.map((c) => (
              <Chip key={c.id} label={c.boardWeight ? `${c.name} ⭐` : c.name} selected={picked.includes(c.id)} onPress={() => toggle(c.id)} testID={`board-chapter-${c.id}`} />
            ))}
          </Row>
          {anyWeight ? (
            <Row gap={space.xs}>
              <Star size={14} color="#F59E0B" />
              <T variant="caption" tone="faint" style={{ flex: 1 }}>
                ⭐ Often has high marks: a hint from recent papers, not CBSE’s official weightage. Check the latest syllabus and sample paper, and don’t skip the rest.
              </T>
            </Row>
          ) : null}
          <T variant="caption" tone="muted">
            {picked.length
              ? `${picked.length} chapter${picked.length === 1 ? '' : 's'} chosen.`
              : anyWeight
                ? `None chosen: you get the ⭐ ${BOARD_SUBJECT_NAMES[subj]} chapters.`
                : `None chosen: you get every ${BOARD_SUBJECT_NAMES[subj]} chapter.`}
          </T>
          <Row wrap gap={space.xs}>
            {COUNTS.map((n) => (
              <Chip key={n} label={`${n} questions`} selected={count === n} onPress={() => setCount(n)} testID={`board-count-${n}`} />
            ))}
          </Row>
          <Button title={`Start practice: ${count} questions`} icon={ListChecks} onPress={start} testID="board-start" />
        </Stack>
      </Card>

      <Card testID="board-paper">
        <Stack gap={space.md}>
          <Row gap={space.sm}>
            <Timer size={20} color="#F59E0B" />
            <T variant="h3">Board-style paper</T>
          </Row>
          <T variant="caption" tone="muted">
            {hasShorts
              ? `${shape.totalMarks} marks, ${shape.minutes} minutes (a half-length paper). Section A: ${shape.mcq.length} MCQs of 1 mark, timed. Section B: ${shape.shorts.length} short answers of 2 and 3 marks; you write each answer, then compare it with a model answer and tick the marking points you covered.`
              : `${shape.mcq.length} MCQs of 1 mark in ${shape.minutes} minutes, no negative marking. ${cls === 8 ? 'Class 8 has no board exam; this is a chapter-mix check.' : 'Short answers for this class are not written yet, so this paper is MCQs only.'}`}
          </T>
          {inProgress ? (
            <Button title={`Resume: Class ${inProgress.cls} ${BOARD_SUBJECT_NAMES[inProgress.subject]} paper`} icon={Play} onPress={resume} testID="board-paper-resume" />
          ) : null}
          <Button title={inProgress ? 'Start a new paper' : 'Start paper'} icon={FileText} variant={inProgress ? 'secondary' : 'primary'} onPress={() => void startPaper()} testID="board-paper-start" />
        </Stack>
      </Card>

      <SectionHeader title="Watch & read" />
      <Card>
        <Stack gap={space.md}>
          <T variant="caption" tone="muted">
            {`${picked.length ? 'Your chosen chapters.' : anyWeight ? 'The ⭐ chapters; choose chapters above to see others.' : 'Every chapter of this subject.'} Watch opens a YouTube search, so you can pick a teacher you like. NCERT books are free on NCERT’s own site.`}
          </T>
          {watchList.map((c) => (
            <Stack key={c.id} gap={space.xs}>
              <T variant="smallStrong">{c.name}</T>
              <Row wrap gap={space.xs}>
                <Button title="Watch" icon={CirclePlay} size="sm" variant="secondary" accessibilityLabel={`Watch videos on ${c.name}`} onPress={() => open(videoSearchUrl(cls, c.name))} />
                <Button title="Read NCERT" icon={BookOpen} size="sm" variant="secondary" accessibilityLabel={`Read NCERT textbook for ${c.name}`} onPress={() => open(NCERT_TEXTBOOKS)} />
              </Row>
            </Stack>
          ))}
        </Stack>
      </Card>

      <Card testID="board-official">
        <Stack gap={space.sm}>
          <Row gap={space.sm}>
            <Badge label="Honest note" tone="secondary" />
          </Row>
          <T variant="small" tone="muted">
            These are original practice questions in NCERT style, not CBSE’s own papers. Numericals are made on your device with worked answers. For CBSE’s official sample papers and marking schemes, use CBSE’s site:
          </T>
          {officialPapers(cls).map((o) => (
            <Button key={o.url} title={o.label} icon={ExternalLink} variant="secondary" onPress={() => open(o.url)} />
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
