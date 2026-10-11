import { defaultReminders, validateReminders, type ReminderSettings } from '../domain/reminders';
const key = (scope: string) => `forma-device-reminders-v1:${scope}`;
export async function loadReminderSettings(scope: string): Promise<ReminderSettings> {
  const raw = localStorage.getItem(key(scope));
  return raw ? validateReminders(JSON.parse(raw)) : {...defaultReminders, days: [...defaultReminders.days]};
}
export async function saveReminderSettings(scope: string, value: ReminderSettings): Promise<void> {
  localStorage.setItem(key(scope), JSON.stringify(validateReminders(value)));
}
