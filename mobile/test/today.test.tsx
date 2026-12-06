import { newSrsState } from '@learnivo/shared';
import { act, renderHook } from '@testing-library/react-native';
import { useToday } from '@/hooks/useToday';
import { dueCards, dueCardsOn } from '@/services/learning';
import { getState } from '@/stores/db';
import { freshStore } from './helpers';

beforeEach(async () => {
  await freshStore(); // time zone Asia/Kolkata (UTC+5:30)
});
afterEach(() => jest.useRealTimers());

describe('useToday', () => {
  it('switches to the new date at midnight in the student’s time zone, without remounting', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-07T18:28:00Z') }); // 23:58 IST
    const { result } = await renderHook(() => useToday());
    expect(result.current).toBe('2026-12-07');
    await act(async () => jest.advanceTimersByTime(60_000)); // 23:59 IST
    expect(result.current).toBe('2026-12-07');
    await act(async () => jest.advanceTimersByTime(60_000)); // 00:00 IST
    expect(result.current).toBe('2026-12-08');
  });

  it('follows a change of time zone straight away', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-07T20:00:00Z') }); // 01:30 IST on the 8th, 20:00 in London on the 7th
    const { result } = await renderHook(() => useToday());
    expect(result.current).toBe('2026-12-08');
    await act(async () => getState().setProfile({ timeZone: 'Europe/London' }));
    expect(result.current).toBe('2026-12-07');
  });
});

describe('dueCardsOn', () => {
  it('matches the due rule for today and includes cards that fall due tomorrow', () => {
    const s = getState();
    const deck = s.create('decks', { title: 'Nets', subjectId: null, topicName: null, origin: 'manual', sourceDocId: null });
    const now = new Date();
    const later = new Date(now.getTime() + 24 * 3600 * 1000);
    s.createMany('cards', [
      { deckId: deck.id, front: 'TCP', back: 'Reliable', srs: newSrsState(now) },
      { deckId: deck.id, front: 'UDP', back: 'Fast', srs: { ...newSrsState(now), due: later.toISOString(), reps: 1 } },
    ]);
    const tz = s.profile.timeZone;
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(now);
    const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(later);
    const data = getState().data;
    expect(dueCardsOn(today, data, tz).map((c) => c.front)).toEqual(dueCards(now, data, tz).map((c) => c.front));
    expect(dueCardsOn(today, data, tz).map((c) => c.front)).toEqual(['TCP']);
    expect(dueCardsOn(tomorrow, data, tz).map((c) => c.front).sort()).toEqual(['TCP', 'UDP']);
  });
});
