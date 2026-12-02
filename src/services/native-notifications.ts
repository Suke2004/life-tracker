import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { randomUUID } from 'expo-crypto';
import type { Database } from '../db/types';
import { materialize } from './occurrences';
import { desiredReminders, fingerprint, MAX_JOBS, syncReminders, type Channel, type Reminder, type ReminderPort } from './reminders';
import { readSettings } from './settings';

export const channels: Record<Channel, string> = {
  medication: 'Medication', hydration: 'Hydration', schedule: 'Schedule', sleep: 'Sleep', safety: 'Safety check-ins',
  cycle: 'Personal reminders',
  money: 'Money review',
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let channelsReady: Promise<unknown> | undefined;
async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  channelsReady ??= Promise.all(Object.entries(channels).map(([id, name]) => Notifications.setNotificationChannelAsync(id, {
    name, importance: id === 'medication' || id === 'safety' ? Notifications.AndroidImportance.HIGH : Notifications.AndroidImportance.DEFAULT,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  }))).catch(error => { channelsReady = undefined; throw error; });
  await channelsReady;
}

export async function permissionStatus() {
  await ensureChannels();
  const permission = await Notifications.getPermissionsAsync();
  const blocked = new Set<Channel>();
  if (Platform.OS === 'android') {
    await Promise.all((Object.keys(channels) as Channel[]).map(async id => {
      const channel = await Notifications.getNotificationChannelAsync(id);
      if (channel?.importance === Notifications.AndroidImportance.NONE) blocked.add(id);
    }));
  }
  const exact = Platform.OS === 'android' ? await Notifications.getExactAlarmPermissionsAsync().catch(() => null) : null;
  return {
    allowed: permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL,
    permission: permission.status,
    canAskAgain: permission.canAskAgain, blocked,
    exact: exact?.granted ?? null,
  };
}

export async function requestPermission() {
  await ensureChannels();
  return Notifications.requestPermissionsAsync();
}

export function dismissSafetyCheckIn() {
  return Notifications.dismissNotificationAsync('lifetrack-safety:check-in');
}

const port: ReminderPort = {
  async pending() {
    const jobs = await Notifications.getAllScheduledNotificationsAsync();
    return jobs.flatMap(job => {
      const data = job.content.data;
      return data?.scope === 'lifetrack' && typeof data.key === 'string' && typeof data.fingerprint === 'string'
        ? [{ id: job.identifier, key: data.key, fingerprint: data.fingerprint }] : [];
    });
  },
  cancel: Notifications.cancelScheduledNotificationAsync,
  schedule(reminder, hash) {
    return Notifications.scheduleNotificationAsync({
      identifier: 'lifetrack-' + reminder.key,
      content: {
        title: reminder.title, body: reminder.body, sound: true,
        data: { scope: 'lifetrack', key: reminder.key, fingerprint: hash, target: reminder.target,
          occurrenceId: reminder.occurrenceId, reviewWeek: reminder.reviewWeek ?? null },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(reminder.at), channelId: reminder.channel },
    });
  },
};

export type ReminderStatus = Awaited<ReturnType<typeof runReconcile>>;
let tail: Promise<unknown> = Promise.resolve();
async function runReconcile(db: Database) {
  const now = Date.now();
  await materialize(db, randomUUID, now);
  const settings = await readSettings(db);
  const permission = await permissionStatus();
  const all = await desiredReminders(db, settings, now);
  const available = permission.allowed ? all.filter(job => !permission.blocked.has(job.channel)) : [];
  // Divide scarce OS slots across channels before filling the remaining slots chronologically.
  const reserved = new Set<Channel>(['safety', 'cycle', 'money']);
  const planned = new Set(available.filter(job => reserved.has(job.channel)));
  const channelBudget = Math.floor((MAX_JOBS - planned.size) / (Object.keys(channels).length - reserved.size));
  const assigned = new Map<Channel, number>();
  for (const job of available) {
    if (reserved.has(job.channel)) continue;
    const count = assigned.get(job.channel) ?? 0;
    if (count < channelBudget) {
      planned.add(job);
      assigned.set(job.channel, count + 1);
    }
  }
  for (const job of available) { if (planned.size === MAX_JOBS) break; planned.add(job); }
  const result = await syncReminders(db, port, [...planned], randomUUID, now);
  return { ...permission, ...result, limited: planned.size < available.length };
}

export function reconcile(db: Database) {
  const next = tail.then(() => runReconcile(db));
  tail = next.catch(() => undefined);
  return next;
}

export function resetNotifications(db: Database) {
  const next = tail.then(async () => {
    // Native identifiers and delivered notifications belong to the previous data set.
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
    return runReconcile(db);
  });
  tail = next.catch(() => undefined);
  return next;
}

export async function scheduleTest() {
  const permission = await permissionStatus();
  if (!permission.allowed || permission.blocked.has('schedule')) throw new Error('Allow notifications and enable the Schedule channel in Android settings.');
  await Notifications.cancelScheduledNotificationAsync('lifetrack-test');
  const reminder: Reminder = { key: 'test', at: Date.now() + 15_000, target: 'settings', occurrenceId: null,
    channel: 'schedule', title: 'LifeTrack test', body: 'This is a local test notification.' };
  // Test alerts are intentionally outside managed records and use one stable ID.
  await Notifications.scheduleNotificationAsync({
    identifier: 'lifetrack-test',
    content: { title: reminder.title, body: reminder.body, data: { target: 'settings' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(reminder.at), channelId: reminder.channel },
  });
}
