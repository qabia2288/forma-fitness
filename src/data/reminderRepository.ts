import { database, writeTransaction } from './database';
import { defaultReminders, validateReminders, type ReminderSettings } from '../domain/reminders';
const key = (scope: string) => { if (!/^[A-Za-z0-9_-]{1,128}$/.test(scope)) throw new Error('Неверный аккаунт'); return `device-reminders-v1:${scope}`; };
export async function loadReminderSettings(scope: string): Promise<ReminderSettings> {
  const row = await (await database('guest')).getFirstAsync<{payload: string}>('SELECT payload FROM settings WHERE key=?', key(scope));
  return row ? validateReminders(JSON.parse(row.payload)) : {...defaultReminders, days: [...defaultReminders.days]};
}
export async function saveReminderSettings(scope: string, value: ReminderSettings): Promise<void> {
  const normalized = validateReminders(value);
  await writeTransaction(async tx => { await tx.runAsync('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload', key(scope), JSON.stringify(normalized)); }, 'guest');
}
