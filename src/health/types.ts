export interface Window { start: Date; end: Date }
export interface Metric {
  value: number | null;
  status: 'available' | 'unavailable' | 'denied' | 'empty-or-denied' | 'needs-source' | 'error';
  sources?: string[];
}
export interface HealthSnapshot {
  provider: 'healthkit' | 'healthconnect';
  steps: Metric; sleepMinutes: Metric; activeKcal: Metric;
  capturedAt: string;
}
export interface HealthAdapter {
  authorize(): Promise<boolean>;
  read(day: Window, sleepWindow: Window, sleepSource?: string): Promise<HealthSnapshot>;
}
export interface SleepInterval { start: number; end: number; source: string }
export function validateWindow(w: Window): void {
  if (!Number.isFinite(w.start.getTime()) || !Number.isFinite(w.end.getTime()) || w.start >= w.end || w.end.getTime() - w.start.getTime() > 48 * 3600000) throw new Error('Некорректный диапазон импорта (максимум 48 часов)');
}
export function sleepMetric(intervals: SleepInterval[], window: Window, source?: string): Metric {
  validateWindow(window);
  const sources = [...new Set(intervals.filter(i => i.end > window.start.getTime() && i.start < window.end.getTime()).map(i => i.source))];
  if (!source && sources.length > 1) return { value: null, status: 'needs-source', sources };
  const selected = source ?? sources[0];
  const clipped = intervals.filter(i => i.source === selected)
    .map(i => ({ start: Math.max(i.start, window.start.getTime()), end: Math.min(i.end, window.end.getTime()) }))
    .filter(i => Number.isFinite(i.start) && Number.isFinite(i.end) && i.end > i.start).sort((a, b) => a.start - b.start);
  if (!clipped.length) return { value: null, status: 'empty-or-denied', sources };
  let total = 0, start = clipped[0].start, end = clipped[0].end;
  for (const i of clipped.slice(1)) {
    if (i.start <= end) end = Math.max(end, i.end);
    else { total += end - start; start = i.start; end = i.end; }
  }
  return { value: Math.round((total + end - start) / 60000), status: 'available', sources };
}
export async function readMetric(task: () => Promise<Metric>): Promise<Metric> {
  try { return await task(); } catch { return { value: null, status: 'error' }; }
}
export function metric(value: number | undefined | null): Metric {
  return value != null && Number.isFinite(value) && value >= 0 ? { value, status: 'available' } : { value: null, status: 'empty-or-denied' };
}
