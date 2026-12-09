// Fallback for environments without a platform-specific runner (unit tests): code cannot be run.
import { useEffect } from 'react';
import type { JudgeMessage } from '@learnivo/shared';

export interface JudgeRunnerProps {
  /** The worker script from buildJudgeSource; null when nothing is running. */
  source: string | null;
  /** Changes for every run, so the same code can be run twice. */
  runId: number;
  onDone: (messages: JudgeMessage[]) => void;
}

export function JudgeRunner({ source, runId, onDone }: JudgeRunnerProps) {
  useEffect(() => {
    if (source) onDone([{ t: 'unsupported' }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one report per run
  }, [runId]);
  return null;
}
