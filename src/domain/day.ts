import { finiteRange } from './algorithms.ts';
import type { Window } from '../health/types.ts';

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function parseDay(day: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Неверная дата');
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12);
  if (localDay(date) !== day) throw new Error('Несуществующая дата');
  return date;
}
export function shiftDay(day: string, delta: number): string {
  const date = parseDay(day); date.setDate(date.getDate() + delta); return localDay(date);
}
// Calendar operations deliberately preserve 23/25-hour days at DST transitions.
export function healthWindows(day: string, now = new Date()): { day: Window; sleep: Window } {
  const start = parseDay(day); start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(end.getDate() + 1);
  if (start.getTime() >= now.getTime()) throw new Error('Этот день ещё не начался');
  const sleepStart = new Date(start); sleepStart.setDate(sleepStart.getDate() - 1); sleepStart.setHours(18);
  const sleepEnd = new Date(start); sleepEnd.setHours(12);
  return { day: { start, end: new Date(Math.min(end.getTime(), now.getTime())) }, sleep: { start: sleepStart, end: new Date(Math.min(sleepEnd.getTime(), now.getTime())) } };
}
export function parseInput(text: string, label: string, min: number, max: number, integer = false): number {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) throw new Error(`${label}: введите число`);
  const value = finiteRange(Number(normalized), min, max, label);
  if (integer && !Number.isInteger(value)) throw new Error(`${label}: нужно целое число`);
  return value;
}
