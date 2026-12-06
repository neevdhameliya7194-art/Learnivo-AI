import { useEffect } from 'react';
import { create } from 'zustand';
import { getHealth } from '@/services/api';

export type AiStatus = 'checking' | 'online' | 'not_configured' | 'offline';

const useStatus = create<{ status: AiStatus; checkedAt: number }>(() => ({ status: 'checking', checkedAt: 0 }));

let inFlight: Promise<AiStatus> | null = null;

/** Re-check the API. Concurrent callers share one request. */
export function refreshAiStatus(): Promise<AiStatus> {
  inFlight ??= (async (): Promise<AiStatus> => {
    try {
      const h = await getHealth();
      const status: AiStatus = h.aiConfigured ? 'online' : 'not_configured';
      useStatus.setState({ status, checkedAt: Date.now() });
      return status;
    } catch {
      useStatus.setState({ status: 'offline', checkedAt: Date.now() });
      return 'offline';
    }
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

/** Shared, cached server/AI reachability (re-checked at most every 30s). */
export function useAiStatus(): AiStatus {
  const { status, checkedAt } = useStatus();
  useEffect(() => {
    if (Date.now() - checkedAt > 30_000) void refreshAiStatus();
  }, [checkedAt]);
  return status;
}

export const AI_STATUS_LABEL: Record<AiStatus, string> = {
  checking: 'Checking AI…',
  online: 'AI online',
  not_configured: 'AI not configured · offline tools active',
  offline: 'Offline · local tools active',
};
