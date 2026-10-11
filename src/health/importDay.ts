import { healthWindows } from '../domain/day.ts';
import type { HealthAdapter, HealthSnapshot } from './types';
export async function importHealthDay(adapter: HealthAdapter, day: string, source: string | null, authorize: boolean, persist: (day: string, snapshot: HealthSnapshot) => Promise<void>): Promise<HealthSnapshot> {
  const windows = healthWindows(day);
  if (authorize) await adapter.authorize(); // false can mean partial/no access; read reports per metric
  const snapshot = await adapter.read(windows.day, windows.sleep, source ?? undefined);
  await persist(day, snapshot);
  return snapshot;
}
