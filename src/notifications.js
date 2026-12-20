// Native Android notifications via Capacitor LocalNotifications.
// Real system-tray delivery (AlarmManager-scheduled), tapped notifications deep-link.
import { LocalNotifications } from '@capacitor/local-notifications';

const CHANNEL_ID = 'kuraani_reminders';
const CHANNEL_NAME = 'KuraAni Reminders';

let tapHandler = null;

export function setReminderTapHandler(fn) {
  tapHandler = fn;
}

async function ensureChannel() {
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: CHANNEL_NAME,
      description: 'KuraAni episode and premiere reminders',
      importance: 3,
      visibility: 0, // public -> visible on lock screen
      vibration: true,
    });
  } catch { /* channel already exists */ }
}

export async function requestNotificationPermission() {
  try {
    const res = await LocalNotifications.requestPermissions();
    return Boolean(res?.display && res.display !== 'denied');
  } catch {
    return false;
  }
}

export async function checkNotificationPermission() {
  try {
    const res = await LocalNotifications.checkPermissions();
    if (res?.display) return res.display !== 'denied';
  } catch { /* native bridge unavailable */ }
  return false;
}

function notifIdFor(r) {
  // Unique per anime + mode (Weekly / Premiere); stays within int32 range.
  return Number(r.mediaId) * 2 + (r.mode === 'Premiere' ? 1 : 0);
}

export async function scheduleReminderNotification(r) {
  if (!r?.enabled) return;
  if (!(await checkNotificationPermission())) return;
  const at = new Date(`${r.date || ''}T${r.time || '00:00'}:00`);
  const id = notifIdFor(r);
  try {
    const result = await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title: r.title || 'KuraAni reminder',
          body: r.mode === 'Premiere'
            ? `Premiere of ${r.title || 'this title'}`
            : `New episode of ${r.title || 'this title'} is airing`,
          schedule: { at, repeats: r.mode === 'Weekly', allowWhileIdle: true },
          channelId: CHANNEL_ID,
          extra: { mediaId: Number(r.mediaId) },
        },
      ],
    });
    return result;
  } catch { /* permission denied / unsupported */ }
}

export async function cancelReminderNotification(r) {
  if (!r) return;
  const id = notifIdFor(r);
  try {
    await LocalNotifications.cancel({ notifications: [{ id }] });
  } catch { /* ignore */ }
}

export async function initLocalNotifications() {
  await ensureChannel();
  await LocalNotifications.addListener('localNotificationActionPerformed', async (action) => {
    const mediaId = Number(action?.notification?.extra?.mediaId);
    if (tapHandler) tapHandler(mediaId ? `/anime/${mediaId}` : '/schedule');
  });
}
