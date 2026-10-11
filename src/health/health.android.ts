import { initialize, requestPermission, getGrantedPermissions, aggregateRecord, readRecords } from 'react-native-health-connect';
import { metric, readMetric, sleepMetric, validateWindow, type HealthAdapter, type Metric, type SleepInterval } from './types';
export const health: HealthAdapter = {
  async authorize() {
    if (!await initialize()) return false;
    const granted = await requestPermission([{ accessType: 'read', recordType: 'Steps' }, { accessType: 'read', recordType: 'SleepSession' }, { accessType: 'read', recordType: 'ActiveCaloriesBurned' }]);
    return granted.some(p => p.accessType === 'read');
  },
  async read(day, sleepWindow, source) {
    validateWindow(day); validateWindow(sleepWindow);
    if (!await initialize()) {
      const unavailable: Metric = { value: null, status: 'unavailable' };
      return { provider: 'healthconnect', steps: unavailable, sleepMinutes: unavailable, activeKcal: unavailable, capturedAt: new Date().toISOString() };
    }
    const granted = await getGrantedPermissions();
    const can = (type: string) => granted.some(p => p.accessType === 'read' && 'recordType' in p && p.recordType === type);
    const denied: Metric = { value: null, status: 'denied' };
    const timeRangeFilter = { operator: 'between' as const, startTime: day.start.toISOString(), endTime: day.end.toISOString() };
    const [steps, activeKcal, sleepMinutes] = await Promise.all([
      can('Steps') ? readMetric(async () => metric((await aggregateRecord({ recordType: 'Steps', timeRangeFilter })).COUNT_TOTAL)) : denied,
      can('ActiveCaloriesBurned') ? readMetric(async () => metric((await aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter })).ACTIVE_CALORIES_TOTAL?.inKilocalories)) : denied,
      can('SleepSession') ? readMetric(async () => {
        const intervals: SleepInterval[] = [];
        let pageToken: string | undefined;
        const seen = new Set<string>();
        do {
          const page = await readRecords('SleepSession', { timeRangeFilter: { operator: 'between', startTime: sleepWindow.start.toISOString(), endTime: sleepWindow.end.toISOString() }, pageSize: 1000, pageToken });
          for (const record of page.records) for (const stage of record.stages ?? []) {
            if ([2, 4, 5, 6].includes(stage.stage)) intervals.push({ start: Date.parse(stage.startTime), end: Date.parse(stage.endTime), source: record.metadata?.dataOrigin ?? 'unknown' });
          }
          pageToken = page.pageToken || undefined;
          if (pageToken && seen.has(pageToken)) throw new Error('Повтор токена пагинации');
          if (pageToken) seen.add(pageToken);
        } while (pageToken);
        return sleepMetric(intervals, sleepWindow, source);
      }) : denied,
    ]);
    return { provider: 'healthconnect', steps, activeKcal, sleepMinutes, capturedAt: new Date().toISOString() };
  },
};
