import * as SQLite from 'expo-sqlite';
import { getDataScope } from '../auth/dataScope';
import { migrate } from './migrations';
import { parseBackup } from '../domain/backup';

/** Read the previous on-device account file directly, without altering or deleting its records. */
export async function readLegacyBackup(): Promise<string> {
  const scope = getDataScope();
  if (scope === 'guest') throw new Error('Сначала войдите в аккаунт.');
  const db = await SQLite.openDatabaseAsync(`forma-account-${scope}.db`);
  await migrate(db);
  let result!: string;
  await db.withTransactionAsync(async () => {
    if (getDataScope() !== scope) throw new Error('Аккаунт изменился. Повторите действие.');
    const workouts = await db.getAllAsync<{payload: string}>("SELECT payload FROM workouts WHERE json_extract(payload,'$.status')='completed'");
    const days = await db.getAllAsync<{payload: string}>('SELECT payload FROM diary_days');
    const weights = await db.getAllAsync<{local_day: string; kg: number; recorded_at: string}>('SELECT * FROM weight_entries');
    const plans = await db.getFirstAsync<{payload: string}>("SELECT payload FROM settings WHERE key='workout-plans-v1'");
    result = JSON.stringify(parseBackup(JSON.stringify({format: 'forma-journal', version: 1, createdAt: new Date().toISOString(), workouts: workouts.map(w => JSON.parse(w.payload)), days: days.map(d => JSON.parse(d.payload)), weights: weights.map(w => ({localDay: w.local_day, kg: w.kg, recordedAt: w.recorded_at})), plans: plans ? JSON.parse(plans.payload) : []})));
  });
  return result;
}
