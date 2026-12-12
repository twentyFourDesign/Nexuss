import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatDate } from './dates';
import { familyDateLine, familyDatesOn } from './familyDates';
import { onThisDay } from './history';
import { useStore } from './store';

const PREFIX = 'today-in-history-';
const DAYS_AHEAD = 7;
export const notificationsSupported = Platform.OS !== 'web';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function askPermission(): Promise<boolean> {
  if (!notificationsSupported) return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Schedules one "Today in History" message for each of the next 7 days at the chosen time,
 * using what is known now. Run on start-up and whenever the settings change. Days with nothing
 * in the chosen subjects get no message.
 */
export async function scheduleTodayInHistory(): Promise<number> {
  if (!notificationsSupported) return 0;
  const { notify, people } = useStore.getState();
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(existing.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
  if (!notify.enabled) return 0;
  const granted = (await Notifications.getPermissionsAsync()).granted;
  if (!granted) return 0;

  let count = 0;
  const now = new Date();
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, notify.hour, notify.minute);
    if (at <= now) continue;
    const m = at.getMonth() + 1, d = at.getDate();
    let entries = await onThisDay(m, d).catch(() => []);
    if (notify.subjects.length) entries = entries.filter((e) => e.subjects.some((s) => notify.subjects.includes(s)));
    const fam = notify.familyDates ? familyDatesOn(m, d, Object.values(people)) : [];
    if (!entries.length && !fam.length) continue;
    const top = entries[0];
    const title = top ? `${formatDate(top.event_date)}: ${top.title}` : 'Today in your family';
    const more = entries.length - 1;
    const body = [fam[0] ? familyDateLine(fam[0]) : null, more > 0 ? `Plus ${more} more memorable date${more > 1 ? 's' : ''} today.` : null].filter(Boolean).join(' ') || 'Tap to read more.';
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}${at.toISOString().slice(0, 10)}`,
      content: { title: `Today in History · ${title}`.slice(0, 120), body, data: { url: '/history/today' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
    });
    count++;
  }
  return count;
}
