import { writeTransaction } from './database';
import { getDataScope } from '../auth/dataScope';
import { parseBackup, type Backup } from '../domain/backup';
import type { Workout } from '../types/fitness';
import type { RoutinePlan } from '../types/workout';

export async function exportBackup(): Promise<string> {
  const scope = getDataScope();
  let result!: string;
  await writeTransaction(async tx => {
    if (getDataScope() !== scope) throw new Error('Аккаунт изменился. Повторите действие.');
    const workouts = await tx.getAllAsync<{payload: string}>("SELECT payload FROM workouts WHERE json_extract(payload,'$.status')='completed'");
    const days = await tx.getAllAsync<{payload: string}>('SELECT payload FROM diary_days');
    const weights = await tx.getAllAsync<{local_day: string; kg: number; recorded_at: string}>('SELECT * FROM weight_entries');
    const plans = await tx.getFirstAsync<{payload: string}>("SELECT payload FROM settings WHERE key='workout-plans-v1'");
    const backup: Backup = { format: 'forma-journal', version: 1, createdAt: new Date().toISOString(), workouts: workouts.map(w => JSON.parse(w.payload)), days: days.map(d => JSON.parse(d.payload)), weights: weights.map(w => ({localDay: w.local_day, kg: w.kg, recordedAt: w.recorded_at})), plans: plans ? JSON.parse(plans.payload) : [] };
    result = JSON.stringify(parseBackup(JSON.stringify(backup)), null, 2);
    parseBackup(result); // The downloadable representation must fit the import limit too.
  }, scope);
  return result;
}

export async function restoreBackup(raw: string, expectedScope: string) {
  const backup = parseBackup(raw);
  const counts = { added: 0, skipped: 0 };
  await writeTransaction(async tx => {
    if (getDataScope() !== expectedScope) throw new Error('Аккаунт изменился. Выберите файл заново.');
    const rows = await tx.getAllAsync<{id: string; payload: string}>('SELECT id,payload FROM workouts');
    const existing: Workout[] = rows.map(r => JSON.parse(r.payload));
    if (existing.some(w => w.status === 'active')) throw new Error('Сначала завершите текущую тренировку.');
    const ids = new Set(rows.map(r => r.id));
    const setIds = new Set(existing.flatMap(w => w.sets.map(s => s.id)));
    for (const w of backup.workouts) {
      if (ids.has(w.id)) { counts.skipped++; continue; }
      if (w.sets.some(s => setIds.has(s.id))) throw new Error('В копии есть подходы, конфликтующие с текущей историей. Импорт отменён.');
      await tx.runAsync('INSERT INTO workouts VALUES(?,?,?)', w.id, w.localDay, JSON.stringify({...w, userId: expectedScope === 'guest' ? 'local-guest' : expectedScope}));
      counts.added++;
    }
    for (const d of backup.days) {
      const r = await tx.runAsync('INSERT INTO diary_days VALUES(?,?) ON CONFLICT(local_day) DO NOTHING', d.localDay, JSON.stringify(d));
      r.changes ? counts.added++ : counts.skipped++;
    }
    for (const w of backup.weights) {
      const r = await tx.runAsync('INSERT INTO weight_entries VALUES(?,?,?) ON CONFLICT(local_day) DO NOTHING', w.localDay, w.kg, w.recordedAt);
      r.changes ? counts.added++ : counts.skipped++;
    }
    const row = await tx.getFirstAsync<{payload: string}>("SELECT payload FROM settings WHERE key='workout-plans-v1'");
    const plans: RoutinePlan[] = row ? JSON.parse(row.payload) : [];
    for (const p of backup.plans) {
      if (plans.some(old => old.id === p.id)) counts.skipped++;
      else { plans.push(p); counts.added++; }
    }
    if (backup.plans.length) await tx.runAsync("INSERT INTO settings VALUES('workout-plans-v1',?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload", JSON.stringify(plans));
  }, expectedScope);
  return counts;
}
