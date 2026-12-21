import { solutionKeyOf, type OfficialRef } from '@learnivo/shared';
import { router } from 'expo-router';
import { MessagesSquare } from 'lucide-react-native';
import { useEffect } from 'react';
import { Button } from '@/components/ui/core';
import { refreshSolutionCounts, useSolutionCounts } from '@/services/community';
import { cloudConfigured } from '@/services/config';

/**
 * Opens other students' worked solutions to an official question (ADR-277). Shown only after the
 * student has answered or checked the question, never during a running exam. In long lists, pass
 * fetchCount={false} and call refreshSolutionCounts once for all of them.
 */
export function SolutionsLink({ official, fetchCount = true }: { official: OfficialRef; fetchCount?: boolean }) {
  const key = solutionKeyOf(official.qid);
  const count = useSolutionCounts((s) => s.counts[key]);
  useEffect(() => {
    if (fetchCount && count === undefined) void refreshSolutionCounts([key]);
  }, [fetchCount, key, count]);
  if (!cloudConfigured()) return null;
  return (
    <Button
      title={count ? `Students’ solutions (${count})` : 'Students’ solutions'}
      icon={MessagesSquare}
      size="sm"
      variant="secondary"
      testID={`solutions-${official.qid}`}
      accessibilityHint="Opens other students’ worked solutions to this question, and lets you share yours"
      onPress={() => router.push({ pathname: '/solutions/[qid]', params: { qid: official.qid, paper: official.paper } })}
    />
  );
}
