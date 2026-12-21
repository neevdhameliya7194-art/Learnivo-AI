/**
 * Official NTA JEE (Main) papers (ADR-276): the real question papers with NTA's final answer keys,
 * taken as a 3-hour exam or practised by subject. The paper is downloaded from NTA's own website
 * onto the device; Learnivo only holds an index of where each question sits in it.
 */
import { isCompletePaper, OFFICIAL_JEE_RULES, OFFICIAL_PAPERS, OFFICIAL_SUBJECTS, officialPaperTitle, type OfficialPaperMeta, type OfficialSubject } from '@learnivo/shared';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import { CheckCircle2, Download, ExternalLink, FileCheck2, ListChecks, Play, Timer, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Badge, Button, Card, Chip, ProgressBar, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { deletePaper, loadPaper, OFFICIAL_TOPIC, refreshSaved, startOfficialMock, startOfficialPractice, useOfficialPapers } from '@/services/officialPapers';
import { markTried, recordTool } from '@/services/toolUsage';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const YEARS = [...new Set(OFFICIAL_PAPERS.map((p) => p.date.slice(0, 4)))].sort().reverse();
const SHORT: Record<OfficialSubject, string> = { Mathematics: 'Maths', Physics: 'Physics', Chemistry: 'Chemistry' };

export default function OfficialPapersScreen() {
  const [year, setYear] = useState(YEARS[0] ?? '2026');
  const mocks = useCollection('mocks', { sort: byUpdatedDesc });
  const active = mocks.find((m) => m.status === 'active');
  const papers = OFFICIAL_PAPERS.filter((p) => p.date.startsWith(year));

  useEffect(() => {
    for (const p of OFFICIAL_PAPERS) void refreshSaved(p.id);
  }, []);

  return (
    <Screen title="Official JEE Main papers" subtitle="NTA question papers with final answer keys" back>
      <Card>
        <Stack gap={space.sm}>
          <Row gap={space.sm}>
            <FileCheck2 size={20} color="#22C55E" />
            <T variant="bodyStrong">Real papers, official answers</T>
          </Row>
          <T variant="small" tone="muted">
            Questions appear exactly as NTA printed them. Each paper (2–4 MB) downloads from NTA’s own website straight to this device, then works offline. Answers come from NTA’s final answer key, including dropped questions (full marks to everyone) and questions with more than one accepted answer. NTA doesn’t publish worked solutions.
          </T>
          <T variant="caption" tone="faint">
            Source: National Testing Agency (NTA), JEE (Main) Paper 1 (B.E./B.Tech.). Learnivo isn’t connected with NTA. NTA has published papers only for 2025 and 2026 on its website; older papers aren’t there.
          </T>
        </Stack>
      </Card>

      {active ? <Button title={`Resume: ${active.title}`} icon={Play} onPress={() => router.push(`/mock/${active.id}`)} testID="official-resume" /> : null}

      <Segmented options={YEARS.map((y) => ({ value: y, label: y }))} value={year} onChange={setYear} />
      {papers.map((p) => (
        <PaperCard key={p.id} paper={p} busy={!!active} />
      ))}
    </Screen>
  );
}

function PaperCard({ paper, busy }: { paper: OfficialPaperMeta; busy: boolean }) {
  const { c } = useTheme();
  const status = useOfficialPapers((s) => s.status[paper.id]);
  const quizzes = useCollection('quizzes').filter((q) => q.topicName === OFFICIAL_TOPIC);
  const complete = isCompletePaper(paper);
  const [starting, setStarting] = useState(false);
  const downloading = status?.phase === 'downloading';
  const saved = status?.phase === 'ready';

  /** Makes sure the paper is on the device before a timer starts. */
  const withPaper = async (go: () => void) => {
    setStarting(true);
    try {
      await loadPaper(paper.id);
      go();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t download the paper from NTA.', 'error');
    } finally {
      setStarting(false);
    }
  };

  const exam = () =>
    void withPaper(() => {
      recordTool('mock');
      markTried('mock');
      router.push(`/mock/${startOfficialMock(paper.id).id}`);
    });

  const practise = (subject: OfficialSubject) =>
    void withPaper(() => {
      recordTool('practice');
      markTried('practice');
      const title = `JEE Main ${officialPaperTitle(paper)} · ${subject} (official)`;
      const existing = quizzes.find((q) => q.title === title);
      router.push(`/quiz/${existing ? existing.id : startOfficialPractice(paper.id, subject)}`);
    });

  const remove = async () => {
    if (await confirm('Remove this download?', 'Your answers and results stay. You can download the paper from NTA again any time.', 'Remove', true)) {
      await deletePaper(paper.id);
    }
  };

  return (
    <Card testID={`official-paper-${paper.id}`}>
      <Stack gap={space.sm}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Stack gap={2} style={{ flex: 1 }}>
            <T variant="bodyStrong">{officialPaperTitle(paper)}</T>
            <T variant="caption" tone="muted">
              {complete ? `${paper.total} questions${paper.hindi ? ' · English and Hindi' : ''}` : `${paper.usable} of ${paper.total} questions${paper.hindi ? ' · English and Hindi' : ''}`}
            </T>
          </Stack>
          {saved ? <Badge label="On this device" tone="accent" /> : null}
        </Row>
        {complete ? null : (
          <T variant="caption" tone="warning">
            {`${paper.total - paper.usable} questions in NTA’s file are printed in a way Learnivo can’t show reliably, so this paper is for subject practice only, not a full timed exam.`}
          </T>
        )}
        {downloading ? <ProgressBar value={status.progress} label={`Downloading from NTA · ${Math.round(status.progress * 100)}%`} /> : null}
        {status?.phase === 'failed' ? (
          <T variant="small" tone="danger">
            {status.error}
          </T>
        ) : null}
        {complete ? (
          <Button
            title={busy ? 'Finish your running exam first' : `Take as ${OFFICIAL_JEE_RULES.minutes / 60}-hour exam`}
            icon={Timer}
            onPress={exam}
            disabled={busy || starting || downloading}
            loading={starting}
            testID={`official-exam-${paper.id}`}
          />
        ) : null}
        <Row wrap gap={space.xs}>
          <T variant="caption" tone="muted" style={{ alignSelf: 'center' }}>
            Practise:
          </T>
          {OFFICIAL_SUBJECTS.filter((s) => paper.bySubject[s] > 0).map((s) => (
            <Chip key={s} label={`${SHORT[s]} (${paper.bySubject[s]})`} icon={ListChecks} onPress={() => practise(s)} testID={`official-practise-${paper.id}-${s}`} />
          ))}
        </Row>
        <Row wrap gap={space.xs}>
          {!saved && !downloading ? <Button title="Download" icon={Download} size="sm" variant="ghost" onPress={() => void loadPaper(paper.id).catch(() => undefined)} testID={`official-download-${paper.id}`} /> : null}
          {saved ? <Button title="Remove download" icon={Trash2} size="sm" variant="ghost" onPress={() => void remove()} /> : null}
          <Button title="Paper (NTA)" icon={ExternalLink} size="sm" variant="ghost" onPress={() => void WebBrowser.openBrowserAsync(paper.url)} />
          <Button title="Answer key (NTA)" icon={ExternalLink} size="sm" variant="ghost" onPress={() => void WebBrowser.openBrowserAsync(paper.key.url)} />
        </Row>
        {saved ? (
          <Row gap={space.xs}>
            <CheckCircle2 size={14} color={c.success} />
            <T variant="caption" tone="faint">
              Checked: identical to NTA’s published file.
            </T>
          </Row>
        ) : null}
      </Stack>
    </Card>
  );
}
