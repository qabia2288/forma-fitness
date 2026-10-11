import { getDataScope } from '../auth/dataScope';
import { reminderKey, reminderCalendar, type ReminderSettings, type ReminderPermission } from '../domain/reminders';
let interval: ReturnType<typeof setInterval> | null = null;
export async function permission(request: boolean): Promise<ReminderPermission> {
  if (!window.isSecureContext || !('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  let result = Notification.permission;
  if (request && result === 'default') result = await Notification.requestPermission();
  return result === 'default' ? 'undetermined' : result;
}
async function show(title: string, body: string, tag: string) {
  const registration = await navigator.serviceWorker.register('/forma-reminders-sw.js');
  await navigator.serviceWorker.ready;
  await registration.showNotification(title, {body, tag, data: {url: window.location.origin}});
}
export async function replace(scope: string, value: ReminderSettings): Promise<void> {
  if (interval) clearInterval(interval);
  interval = null;
  if (!value.enabled) return;
  let checking = false;
  const tick = async () => {
    if (checking || scope !== getDataScope() || Notification.permission !== 'granted') return;
    const dateKey = reminderKey(value);
    if (!dateKey) return;
    checking = true;
    const deliver = async () => {
      const key = `forma-reminder-delivered:${scope}`;
      if (localStorage.getItem(key) === dateKey || scope !== getDataScope()) return;
      // Claim the occurrence before delivery, avoiding repeat alerts after tab reload.
      localStorage.setItem(key, dateKey);
      await show('Forma · время тренировки', 'Открой дневник и начни в своём темпе.', `forma-workout:${scope}:${dateKey}`);
    };
    try { if (navigator.locks) await navigator.locks.request('forma-workout-reminder', deliver); else await deliver(); }
    catch { /* The test button exposes permission/worker errors; never retry an alert repeatedly. */ }
    finally { checking = false; }
  };
  interval = setInterval(() => { void tick(); }, 15000);
  void tick();
}
export async function testReminder(): Promise<void> {
  if (await permission(true) !== 'granted') throw new Error('Разреши уведомления в настройках браузера.');
  await show('Forma · проверка уведомлений', 'Уведомления работают, пока Forma открыта.', 'forma-reminder-test');
}
export async function exportCalendar(value: ReminderSettings): Promise<void> {
  const url = URL.createObjectURL(new Blob([reminderCalendar(value)], {type: 'text/calendar;charset=utf-8'}));
  const link = document.createElement('a'); link.href = url; link.download = 'Forma-training-reminders.ics';
  document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
