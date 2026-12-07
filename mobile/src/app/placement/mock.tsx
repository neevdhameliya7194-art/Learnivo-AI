import { router } from 'expo-router';
import { Play, Timer } from 'lucide-react-native';
import { useState } from 'react';
import { APTITUDE_MOCK_PRESETS, APTITUDE_SECTIONS, CUTOFF_OPTIONS, DEFAULT_CUTOFF, NEGATIVE_MARKING, sectionResults, type AptitudeMockPreset } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { startAptitudeMock } from '@/services/placement';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

export default function AptitudeMockScreen() {
  const mocks = useCollection('mocks', { sort: (a, b) => b.startedAt.localeCompare(a.startedAt) });
  const active = mocks.find((m) => m.status === 'active');
  const past = mocks.filter((m) => m.kind === 'aptitude' && m.status === 'submitted');
  const [preset, setPreset] = useState<AptitudeMockPreset>('standard');
  const [negative, setNegative] = useState(0);
  const [cutoff, setCutoff] = useState<number>(DEFAULT_CUTOFF);
  const chosen = APTITUDE_MOCK_PRESETS.find((p) => p.id === preset)!;

  const start = () => {
    const mock = startAptitudeMock({ preset, negative, cutoff });
    router.push(`/mock/${mock.id}`);
  };

  return (
    <Screen title="Aptitude mock test" subtitle="Timed, in sections, with a cut-off in each section like a campus test" back>
      {active ? (
        <Card accent>
          <Row>
            <Timer size={20} />
            <T variant="bodyStrong" style={{ flex: 1 }}>
              A mock exam is in progress
            </T>
          </Row>
          <T variant="small" tone="muted">
            {active.title}. Finish or submit it before starting another.
          </T>
          <Button title="Resume" icon={Play} onPress={() => router.push(`/mock/${active.id}`)} testID="aptmock-resume" />
        </Card>
      ) : (
        <Card>
          <Stack gap={space.md}>
            <Stack gap={space.xs}>
              <T variant="smallStrong">Length</T>
              <Row wrap gap={space.xs}>
                {APTITUDE_MOCK_PRESETS.map((p) => (
                  <Chip key={p.id} label={`${p.label}: ${p.perSection * 3} questions, ${p.minutes} min`} selected={preset === p.id} onPress={() => setPreset(p.id)} testID={`aptmock-${p.id}`} />
                ))}
              </Row>
            </Stack>
            <Stack gap={space.xs}>
              <T variant="smallStrong">Negative marking</T>
              <Row wrap gap={space.xs}>
                {NEGATIVE_MARKING.map((n) => (
                  <Chip key={n.label} label={n.label} selected={negative === n.value} onPress={() => setNegative(n.value)} testID={`aptmock-neg-${n.value}`} />
                ))}
              </Row>
            </Stack>
            <Stack gap={space.xs}>
              <T variant="smallStrong">Cut-off in every section</T>
              <Row wrap gap={space.xs}>
                {CUTOFF_OPTIONS.map((x) => (
                  <Chip key={x} label={`${x}%`} selected={cutoff === x} onPress={() => setCutoff(x)} testID={`aptmock-cutoff-${x}`} />
                ))}
              </Row>
            </Stack>
            <T variant="small" tone="muted">
              {`${chosen.perSection} questions each in ${APTITUDE_SECTIONS.join(', ')}, one timer of ${chosen.minutes} minutes for the whole paper. You clear it only by reaching ${cutoff}% of the marks in every section.`}
            </T>
            <Button title="Start the test" icon={Play} onPress={start} testID="aptmock-start" />
            <T variant="caption" tone="faint">
              Questions are made on your device from number patterns (not AI), so the test works offline and every answer is exact. The cut-off is a practice setting you choose; companies set their own and rarely publish them.
            </T>
          </Stack>
        </Card>
      )}

      <SectionHeader title="Your aptitude tests" />
      {past.length ? (
        <Stack gap={space.sm}>
          {past.map((m) => {
            const r = sectionResults(m.questions, m.answers, m.negative, m.cutoff ?? DEFAULT_CUTOFF);
            return (
              <Card key={m.id} onPress={() => router.push(`/mock/${m.id}`)} testID="aptmock-past">
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                    {m.title}
                  </T>
                  <Badge label={r.cleared ? 'Cleared' : 'Not cleared'} tone={r.cleared ? 'accent' : 'warning'} />
                </Row>
                <T variant="caption" tone="faint">
                  {[...r.sections.map((s) => `${s.section} ${s.percent}%`), `cut-off ${r.cutoff}%`, relativeTime(m.startedAt)].join(' · ')}
                </T>
              </Card>
            );
          })}
        </Stack>
      ) : (
        <EmptyState icon={Timer} title="No tests yet" body="Take one when you have 20 to 60 minutes free. Your answers also count towards Knowledge DNA." />
      )}
    </Screen>
  );
}
