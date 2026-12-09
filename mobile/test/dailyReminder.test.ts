import { dailyReminderRequest } from '@/services/notifications';

describe('dailyReminderRequest', () => {
  it('repeats daily at the chosen local time, with a gentle message', () => {
    expect(dailyReminderRequest('21:30', 'daily')).toMatchObject({
      trigger: { type: 'daily', hour: 21, minute: 30, channelId: 'study' },
      content: { title: 'A few minutes of study?' },
    });
    expect(dailyReminderRequest('07:05', 'daily')?.trigger).toMatchObject({ hour: 7, minute: 5 });
  });

  it('refuses malformed times', () => {
    for (const t of ['25:00', '7pm', '7:00', '12:60', '']) expect(dailyReminderRequest(t, 'daily')).toBeNull();
  });
});
