import { localDateKey } from '@learnivo/shared';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ErrorScreen } from '@/components/ErrorScreen';
import { useAuth } from '@/services/auth';
import { buildContext, checkFeedback, feedbackErrorMessage, feedbackState, FEEDBACK_LIMITS, share } from '@/services/feedback';
import { logSession } from '@/services/learning';
import { measureOn, noteError, pushUsage, setMeasure, startMeasure, usageRow, usageSentence } from '@/services/measure';
import { getState } from '@/stores/db';
import type { StudySession } from '@/types/models';
import { freshStore } from './helpers';

interface Call {
  op: 'upsert' | 'delete';
  table: string;
  row?: Record<string, unknown>;
}
const mockServer = { cloud: true, offline: false, calls: [] as Call[] };

jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));
jest.mock('@/services/config', () => ({ ...jest.requireActual('@/services/config'), cloudConfigured: () => mockServer.cloud }));
jest.mock('@/services/supabase', () => ({
  supabase: () =>
    mockServer.cloud
      ? {
          from: (table: string) => ({
            upsert: async (row: Record<string, unknown>) => {
              if (mockServer.offline) throw new TypeError('Failed to fetch');
              mockServer.calls.push({ op: 'upsert', table, row });
              return { error: null };
            },
            delete: () => ({
              eq: async () => {
                if (mockServer.offline) return { error: { message: 'Failed to fetch' } };
                mockServer.calls.push({ op: 'delete', table });
                return { error: null };
              },
            }),
          }),
        }
      : null,
}));

const signIn = (id: string | null) => useAuth.setState({ session: id ? ({ user: { id } } as never) : null });
const today = () => localDateKey(new Date(), 'Asia/Kolkata');
const upserts = () => mockServer.calls.filter((c) => c.op === 'upsert');
/** Lets the 4-second send delay pass. */
const settle = async () => {
  await jest.advanceTimersByTimeAsync(4500);
};

beforeEach(async () => {
  await freshStore();
  mockServer.cloud = true;
  mockServer.offline = false;
  mockServer.calls = [];
  signIn('user-a');
  jest.useFakeTimers();
});
afterEach(async () => {
  // Leave nothing switched on for the next test (the send-once memory lives in the module).
  mockServer.offline = false;
  if (measureOn()) await setMeasure(false);
  jest.useRealTimers();
});

describe('opt-in usage numbers', () => {
  it('is off by default and then sends nothing at all', async () => {
    expect(measureOn()).toBe(false);
    logSession('quiz', 5);
    noteError();
    await settle();
    await startMeasure();
    expect(mockServer.calls).toEqual([]);
  });

  it('when switched on, keeps one line per day with counts only', async () => {
    await setMeasure(true);
    expect(measureOn()).toBe(true);
    expect(upserts()).toHaveLength(1);
    expect(upserts()[0]).toMatchObject({ table: 'usage_days', row: { user_id: 'user-a', day: today(), activities: 0, minutes: 0, kinds: [], errors: 0 } });

    logSession('quiz', 5.4);
    logSession('tutor', 10);
    logSession('quiz', 3);
    await settle();
    expect(upserts()).toHaveLength(2); // three activities, one send
    const row = upserts()[1]!.row!;
    expect(row).toMatchObject({ day: today(), activities: 3, minutes: 18, kinds: ['quiz', 'tutor'], errors: 0 });
    // Nothing but counts: no titles, topics, scores or text of any kind.
    expect(Object.keys(row).sort()).toEqual(['activities', 'day', 'errors', 'kinds', 'minutes', 'platform', 'user_id']);
    expect(await pushUsage()).toBe(false); // unchanged, so not sent again
    expect(upserts()).toHaveLength(2);
  });

  it('counts error screens for the day', async () => {
    await setMeasure(true);
    noteError();
    noteError();
    expect(getState().settings.errorsToday).toEqual({ day: today(), count: 2 });
    await settle();
    expect(upserts().at(-1)!.row).toMatchObject({ errors: 2 });
  });

  it('belongs to the account that switched it on', async () => {
    await setMeasure(true);
    mockServer.calls = [];
    signIn('user-b');
    expect(measureOn()).toBe(false);
    logSession('review', 4);
    await settle();
    await startMeasure();
    expect(mockServer.calls).toEqual([]);
    signIn('user-a');
    expect(measureOn()).toBe(true);
  });

  it('switching off deletes what was shared and stops sending', async () => {
    await setMeasure(true);
    mockServer.calls = [];
    await setMeasure(false);
    expect(mockServer.calls).toEqual([{ op: 'delete', table: 'usage_days' }]);
    expect(getState().settings).toMatchObject({ measureFor: null, measurePurgeFor: null });
    logSession('quiz', 5);
    await settle();
    expect(upserts()).toHaveLength(0);
  });

  it('when offline at switch-off, stops at once and deletes at the next start', async () => {
    await setMeasure(true);
    mockServer.calls = [];
    mockServer.offline = true;
    await expect(setMeasure(false)).rejects.toThrow(/as soon as you are online/);
    expect(measureOn()).toBe(false);
    expect(getState().settings.measurePurgeFor).toBe('user-a');
    await startMeasure(); // still offline: nothing happens, and nothing is shared meanwhile
    expect(mockServer.calls).toEqual([]);
    mockServer.offline = false;
    await startMeasure();
    expect(mockServer.calls).toEqual([{ op: 'delete', table: 'usage_days' }]);
    expect(getState().settings.measurePurgeFor).toBeNull();
  });

  it('cannot be switched on without an account or in a copy with no online service', async () => {
    signIn(null);
    await expect(setMeasure(true)).rejects.toThrow(/Sign in first/);
    signIn('user-a');
    mockServer.cloud = false;
    await expect(setMeasure(true)).rejects.toThrow(/Sign in first/);
    expect(measureOn()).toBe(false);
  });

  it('builds the day from study sessions and caps impossible values', () => {
    const s = (kind: StudySession['kind'], minutes: number, day: string) => ({ kind, minutes, day }) as StudySession;
    const row = usageRow([s('quiz', 20, '2026-12-09'), s('review', 15, '2026-12-09'), s('quiz', 9999, '2026-12-09'), s('tutor', 30, '2026-12-08')], '2026-12-09', 700);
    expect(row).toMatchObject({ day: '2026-12-09', activities: 3, minutes: 1440, kinds: ['quiz', 'review'], errors: 500 });
    expect(usageSentence({ day: '2026-12-09', activities: 1, minutes: 12, kinds: ['quiz'], errors: 1, platform: 'web' })).toBe('1 activity, 12 min (quiz), 1 error screen · web');
  });
});

describe('error screen', () => {
  it('says the work is safe, offers a way on, and counts itself', async () => {
    const retry = jest.fn(async () => undefined);
    await render(<ErrorScreen error={new Error('Cannot read properties of undefined')} retry={retry} />);
    expect(screen.getByText('Something went wrong on this screen')).toBeTruthy();
    expect(screen.getByText(/safe on this device/)).toBeTruthy();
    expect(screen.getByTestId('error-detail').props.children).toContain('Cannot read properties');
    fireEvent.press(screen.getByTestId('error-retry'));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(getState().settings.errorsToday).toEqual({ day: today(), count: 1 });
  });
});

describe('feedback', () => {
  it('checks a message before sending it', () => {
    expect(checkFeedback('too short')).toMatch(/at least 10 characters/);
    expect(checkFeedback('The answer mixes up paging and segmentation.')).toBeNull();
    expect(checkFeedback('x'.repeat(FEEDBACK_LIMITS.max + 1))).toMatch(/1,000 characters/);
    expect(checkFeedback('A long enough message', 'c'.repeat(FEEDBACK_LIMITS.context + 1))).toMatch(/too long/);
  });

  it('attaches the question and answer, cut to fit', () => {
    const c = buildContext('What is paging?', 'Paging splits memory into fixed-size frames.');
    expect(c).toBe('Question:\nWhat is paging?\n\nAnswer:\nPaging splits memory into fixed-size frames.');
    const long = buildContext('q'.repeat(900), 'a'.repeat(5000));
    expect(long.length).toBe(FEEDBACK_LIMITS.context);
    expect(long.endsWith('…')).toBe(true);
    expect(long).toContain('q'.repeat(500));
    expect(long).not.toContain('q'.repeat(501));
    expect(buildContext(null, 'Only an answer')).toBe('Answer:\nOnly an answer');
  });

  it('explains database refusals in plain words and never shows raw database text', () => {
    expect(feedbackErrorMessage({ message: 'feedback_daily_limit' })).toMatch(/10 messages in the last day/);
    expect(feedbackErrorMessage(new Error('rating_recent'))).toMatch(/again next week/);
    expect(feedbackErrorMessage({ message: 'feedback_duplicate' })).toMatch(/same message/);
    expect(feedbackErrorMessage({ message: 'TypeError: Failed to fetch' })).toMatch(/internet connection/);
    const unknown = feedbackErrorMessage({ message: 'relation "feedback_reports" does not exist' });
    expect(unknown).toBe('The message could not be sent. Please try again.');
  });

  it('knows when feedback can be sent', () => {
    expect(feedbackState(true)).toBe('ready');
    expect(feedbackState(false)).toBe('signed_out');
    mockServer.cloud = false;
    expect(feedbackState(true)).toBe('not_set_up');
  });

  it('writes a share as a percentage, or a dash when there is nothing to divide by', () => {
    expect(share(1, 3)).toBe('33.3%');
    expect(share(3, 3)).toBe('100%');
    expect(share(0, 0)).toBe('–');
    expect(share(undefined, 5)).toBe('–');
  });
});
