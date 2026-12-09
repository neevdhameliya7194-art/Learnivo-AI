// Web: the student's code runs in a dedicated worker made from a blob. The worker script removes
// network, storage, timers and messaging before the code runs (see buildJudgeSource), the site's
// CSP stops it reaching other hosts or using eval, and it is terminated after the time limit.
import { useEffect } from 'react';
import { JUDGE_LIMITS, type JudgeMessage } from '@learnivo/shared';
import type { JudgeRunnerProps } from './JudgeRunner';

export type { JudgeRunnerProps };

export function JudgeRunner({ source, runId, onDone }: JudgeRunnerProps) {
  useEffect(() => {
    if (!source) return;
    const messages: JudgeMessage[] = [];
    let finished = false;
    let worker: Worker | null = null;
    let url: string | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const finish = (last?: JudgeMessage) => {
      if (finished) return;
      finished = true;
      if (last) messages.push(last);
      if (timer) clearTimeout(timer);
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
      onDone(messages);
    };
    try {
      url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      worker = new Worker(url);
      worker.onmessage = (e: MessageEvent) => {
        const m = e.data as JudgeMessage;
        if (!m || typeof m !== 'object' || finished) return;
        if (messages.length < 500) messages.push(m);
        if (m.t === 'done') finish();
      };
      worker.onerror = (e: ErrorEvent) => {
        e.preventDefault();
        messages.push({ t: 'fatal', error: (e.message || 'The code could not be read').replace(/^Uncaught /, ''), line: e.lineno || 0 });
        finish({ t: 'done' });
      };
      timer = setTimeout(() => finish({ t: 'timeout' }), JUDGE_LIMITS.timeoutMs);
    } catch {
      finish({ t: 'unsupported' });
    }
    return () => {
      finished = true;
      if (timer) clearTimeout(timer);
      worker?.terminate();
      if (url) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run per runId
  }, [runId]);
  return null;
}
