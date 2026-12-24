// Local reminders (no server needed). Rescheduled whenever the user changes their reminder settings.
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { Reminders } from '../store/AppStore';
import { SLOTS } from './dates';
import type { Nudge } from './personal';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('vybe', {
      name: 'VYBE reminders', importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

interface Planned { id: string; title: string; body: string; trigger: any }

// One at a time. New reminders are saved before old ones are removed, so none get lost if Android closes the app midway.
let queue: Promise<unknown> = Promise.resolve();
function plan(list: Planned[]) {
  queue = queue.then(async () => {
    const old = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(list.map(n => Notifications.scheduleNotificationAsync({
      identifier: n.id, content: { title: n.title, body: n.body }, trigger: { ...n.trigger, channelId: 'vybe' },
    })));
    const keep = new Set(list.map(n => n.id));
    await Promise.all(old.filter(o => !keep.has(o.identifier)).map(o => Notifications.cancelScheduledNotificationAsync(o.identifier)));
  }).catch(() => {});
  return queue;
}

/** Premium: one reminder per time, written from the person's own numbers */
export const applyNudges = (list: Nudge[]) =>
  plan(list.map(n => ({ ...n, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at } })));

/** Everyone else: the same texts every day */
export function applyReminders(r: Reminders, name: string, planTitle?: string) {
  const jobs: Planned[] = [];
  const add = (title: string, body: string, hour: number, minute: number) =>
    jobs.push({ id: `vybe-daily-${hour}-${minute}`, title, body, trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute } });

  if (r.water) {
    const msgs = ['Sip check 💧 Grab a glass of water', 'Hydration check! Your body will thank you 💦',
      'Water break, champ 🥤', 'Stay hydrated, stay unstoppable 💧', 'One more glass before dinner? 💧'];
    [10, 12, 15, 17, 19].forEach((h, i) => add('Hydration check', msgs[i], h, 0));
  }
  if (r.meals) {
    const msg: Record<string, [string, string]> = {
      breakfast: ["What's the breakfast scene? 🍳", `Log it in VYBE, ${name}. Two taps, done.`],
      morning_snack: ['Snack attack? 🍎', 'Had something mid-morning? Add it to your morning snack.'],
      lunch: ["What's for lunch? 🍛", 'Search, snap or type it. Mr. Vyb does the math.'],
      evening_snack: ['Chai-time snack? ☕', 'Samosa, biscuits, fruit? Log your evening snack.'],
      dinner: ["What's on the dinner menu? 🍲", "Log dinner and close today's rings 🔥"],
    };
    SLOTS.forEach(s => add(msg[s.key][0], msg[s.key][1], s.remind[0], s.remind[1]));
  }
  if (r.plan && planTitle) {
    add('Mr. Vyb ⚡', `Morning ${name}! Next step on "${planTitle}" is waiting. Let's go.`, 7, 0);
  }
  return plan(jobs);
}
