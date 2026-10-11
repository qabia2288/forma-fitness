import { localDay, parseDay } from './day';
import type { Workout } from '../types/fitness';

export function monthStart(day: string): string {
  const date = parseDay(day);
  date.setDate(1);
  return localDay(date);
}

export function shiftMonth(month: string, delta: number): string {
  const date = parseDay(monthStart(month));
  date.setMonth(date.getMonth() + delta);
  return localDay(date);
}

/** Monday first; local calendar arithmetic avoids UTC and DST date shifts. */
export function monthCells(month: string): (string | null)[] {
  const date = parseDay(monthStart(month));
  const offset = (date.getDay() + 6) % 7;
  const cells: (string | null)[] = Array(offset).fill(null);
  const key = localDay(date).slice(0, 7);
  while (localDay(date).slice(0, 7) === key) {
    cells.push(localDay(date));
    date.setDate(date.getDate() + 1);
  }
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function calendarWorkouts(workouts: Workout[], month: string, day: string | null = null): Workout[] {
  const key = monthStart(month).slice(0, 7);
  return workouts.filter(w => w.status === 'completed' && w.localDay.slice(0, 7) === key && (!day || w.localDay === day))
    .sort((a, b) => b.localDay.localeCompare(a.localDay) || b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
}

export function calendarStats(workouts: Workout[], month: string) {
  const sessions = calendarWorkouts(workouts, month);
  const counts = new Map<string, number>();
  let workingSets = 0;
  for (const session of sessions) {
    counts.set(session.localDay, (counts.get(session.localDay) ?? 0) + 1);
    workingSets += session.sets.filter(set => set.kind === 'working').length;
  }
  return { sessions: sessions.length, days: counts.size, workingSets, counts };
}
