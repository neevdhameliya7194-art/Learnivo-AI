import { useEffect } from 'react';
import { create } from 'zustand';
import { getHealth } from '@/services/api';
import { useAuth } from '@/services/auth';

/**
 * `sign_in`: the server has AI, but it only serves signed-in students (production) and
 * this device has no session. Shown instead of "AI online", so guests aren't misled.
 */
export type AiStatus = 'checking' | 'online' | 'sign_in' | 'not_configured' | 'offline';

type ServerStatus = Exclude<AiStatus, 'sign_in'>;
const useStatus = create<{ status: ServerStatus; guestsAllowed: boolean | null; meaningSearch: boolean; checkedAt: number }>(() => ({ status: 'checking', guestsAllowed: null, meaningSearch: false, checkedAt: 0 }));

let inFlight: Promise<ServerStatus> | null = null;

/** Re-check the API. Concurrent callers share one request. */
export function refreshAiStatus(): Promise<ServerStatus> {
  inFlight ??= (async (): Promise<ServerStatus> => {
    try {
      const h = await getHealth();
      const status: ServerStatus = h.aiConfigured ? 'online' : 'not_configured';
      // Older servers don't report this; then nothing changes for guests.
      useStatus.setState({ status, guestsAllowed: typeof h.guestsAllowed === 'boolean' ? h.guestsAllowed : null, meaningSearch: h.meaningSearch === true, checkedAt: Date.now() });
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

/** Combines server reachability with whether this device may use it. */
export function effectiveAiStatus(status: ServerStatus, guestsAllowed: boolean | null, signedIn: boolean): AiStatus {
  return status === 'online' && guestsAllowed === false && !signedIn ? 'sign_in' : status;
}

/** Shared, cached server/AI reachability (re-checked at most every 30s). */
export function useAiStatus(): AiStatus {
  const { status, guestsAllowed, checkedAt } = useStatus();
  const signedIn = useAuth((s) => !!s.session);
  useEffect(() => {
    if (Date.now() - checkedAt > 30_000) void refreshAiStatus();
  }, [checkedAt]);
  return effectiveAiStatus(status, guestsAllowed, signedIn);
}

/** True when the server offers search by meaning and this device may use it. */
export function useMeaningAvailable(): boolean {
  const { status, guestsAllowed, meaningSearch, checkedAt } = useStatus();
  const signedIn = useAuth((s) => !!s.session);
  useEffect(() => {
    if (Date.now() - checkedAt > 30_000) void refreshAiStatus();
  }, [checkedAt]);
  return status !== 'offline' && status !== 'checking' && meaningSearch && (signedIn || guestsAllowed !== false);
}

export const AI_STATUS_LABEL: Record<AiStatus, string> = {
  checking: 'Checking AI…',
  online: 'AI online',
  sign_in: 'Sign in to use AI · offline tools active',
  not_configured: 'AI not configured · offline tools active',
  offline: 'Offline · local tools active',
};

/** Short badge text for the Home header. */
export const AI_STATUS_SHORT: Record<AiStatus, string> = {
  checking: '…',
  online: 'AI online',
  sign_in: 'Sign in for AI',
  not_configured: 'Offline mode',
  offline: 'Offline mode',
};
