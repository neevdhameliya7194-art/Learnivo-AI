/**
 * Local study reminders (no push server, no tracking). Permission is requested
 * only when the student turns reminders on. Not available on web.
 */
import { Platform } from 'react-native';

export const remindersSupported = Platform.OS !== 'web';

type NotificationsModule = typeof import('expo-notifications');
let mod: NotificationsModule | null = null;

async function load(): Promise<NotificationsModule | null> {
  if (!remindersSupported) return null;
  if (!mod) {
    mod = await import('expo-notifications');
    mod.setNotificationHandler({
      handleNotification: async () => ({ shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
    });
    if (Platform.OS === 'android') {
      await mod.setNotificationChannelAsync('study', { name: 'Study reminders', importance: mod.AndroidImportance.DEFAULT });
    }
  }
  return mod;
}

export async function requestReminderPermission(): Promise<boolean> {
  const n = await load();
  if (!n) return false;
  const current = await n.getPermissionsAsync();
  if (current.granted) return true;
  const req = await n.requestPermissionsAsync();
  return req.granted;
}

/** Schedules a reminder at a local date/time. Returns its id, or null if not possible. */
export async function scheduleReminder(title: string, body: string, at: Date): Promise<string | null> {
  if (at.getTime() <= Date.now()) return null;
  const n = await load();
  if (!n) return null;
  const perm = await n.getPermissionsAsync();
  if (!perm.granted) return null;
  return n.scheduleNotificationAsync({
    content: { title, body },
    trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'study' },
  });
}

/** The notification request for the daily study nudge at HH:mm local time (ADR-163), or null for a bad time. */
export function dailyReminderRequest(time: string, dailyType: string) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!m) return null;
  return {
    content: { title: 'A few minutes of study?', body: 'A short review today keeps what you learned. Open Learnivo when you’re ready.' },
    trigger: { type: dailyType, hour: Number(m[1]), minute: Number(m[2]), channelId: 'study' },
  };
}

/** Schedules the daily study nudge, repeating. Returns its id, or null if not possible. */
export async function scheduleDailyReminder(time: string): Promise<string | null> {
  const n = await load();
  if (!n) return null;
  const req = dailyReminderRequest(time, n.SchedulableTriggerInputTypes.DAILY);
  if (!req) return null;
  const perm = await n.getPermissionsAsync();
  if (!perm.granted) return null;
  return n.scheduleNotificationAsync(req as Parameters<typeof n.scheduleNotificationAsync>[0]);
}

export async function cancelReminder(id: string | null | undefined): Promise<void> {
  if (!id) return;
  const n = await load();
  if (n) await n.cancelScheduledNotificationAsync(id);
}

/** Build a local Date from YYYY-MM-DD and HH:mm in the device's time zone. */
export function localDateTime(dateKey: string, time: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1, hh ?? 9, mm ?? 0, 0, 0);
}
