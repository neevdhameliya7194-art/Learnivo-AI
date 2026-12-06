import { router } from 'expo-router';
import { useState } from 'react';
import { DSA_PATTERNS, DSA_PROBLEMS } from '@learnivo/shared';
import { Badge, Card, Chip, ProgressBar, Row, Screen, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { space } from '@/theme/tokens';

type Filter = 'all' | 'todo' | 'solved';

export default function DsaList() {
  const progress = useCollection('dsa');
  const [filter, setFilter] = useState<Filter>('all');
  const byId = new Map(progress.map((p) => [p.problemId, p]));
  const solved = DSA_PROBLEMS.filter((p) => byId.get(p.id)?.status === 'solved').length;

  return (
    <Screen title="DSA practice" subtitle="The patterns interviews ask most, with hints one at a time" back>
      <Stack gap={space.xs}>
        <T variant="smallStrong" testID="dsa-count">
          {solved} of {DSA_PROBLEMS.length} solved
        </T>
        <ProgressBar value={solved / DSA_PROBLEMS.length} label={`${solved} of ${DSA_PROBLEMS.length} problems solved`} />
      </Stack>
      <Row wrap gap={space.xs} style={{ marginTop: space.md }}>
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="To do" selected={filter === 'todo'} onPress={() => setFilter('todo')} />
        <Chip label="Solved" selected={filter === 'solved'} onPress={() => setFilter('solved')} />
      </Row>
      <Stack gap={space.lg} style={{ marginTop: space.md }}>
        {DSA_PATTERNS.map((pattern) => {
          const list = DSA_PROBLEMS.filter((p) => p.pattern === pattern).filter((p) => {
            const s = byId.get(p.id)?.status;
            return filter === 'all' || (filter === 'solved' ? s === 'solved' : s !== 'solved');
          });
          if (!list.length) return null;
          return (
            <Stack key={pattern} gap={space.sm}>
              <T variant="h3">{pattern}</T>
              {list.map((p) => {
                const s = byId.get(p.id);
                return (
                  <Card key={p.id} onPress={() => router.push(`/placement/dsa/${p.id}`)} testID="dsa-problem">
                    <Row gap={space.sm} style={{ justifyContent: 'space-between' }}>
                      <T variant="bodyStrong" style={{ flex: 1 }}>
                        {p.title}
                      </T>
                      <Badge label={p.difficulty} tone={p.difficulty === 'easy' ? 'accent' : p.difficulty === 'medium' ? 'secondary' : 'warning'} />
                    </Row>
                    <T variant="caption" tone="faint">
                      {s?.status === 'solved' ? `Solved${s.hintsShown ? ` with ${s.hintsShown} hint${s.hintsShown === 1 ? '' : 's'}` : ' without hints'}` : s ? `Trying · ${s.hintsShown} hint${s.hintsShown === 1 ? '' : 's'} opened` : 'Not started'} · target {p.target}
                    </T>
                  </Card>
                );
              })}
            </Stack>
          );
        })}
      </Stack>
    </Screen>
  );
}
