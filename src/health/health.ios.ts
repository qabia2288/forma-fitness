import { isHealthDataAvailable, requestAuthorization, queryStatisticsForQuantity, queryCategorySamples } from '@kingstinct/react-native-healthkit';
import { metric, readMetric, sleepMetric, validateWindow, type HealthAdapter, type Metric } from './types';
export const health: HealthAdapter = {
  async authorize() {
    if (!isHealthDataAvailable()) return false;
    // Success does not establish that read permission was granted.
    return requestAuthorization({ toRead: ['HKQuantityTypeIdentifierStepCount', 'HKCategoryTypeIdentifierSleepAnalysis', 'HKQuantityTypeIdentifierActiveEnergyBurned'] });
  },
  async read(day, sleepWindow, source) {
    validateWindow(day); validateWindow(sleepWindow);
    if (!isHealthDataAvailable()) {
      const unavailable: Metric = { value: null, status: 'unavailable' };
      return { provider: 'healthkit', steps: unavailable, sleepMinutes: unavailable, activeKcal: unavailable, capturedAt: new Date().toISOString() };
    }
    const filter = { date: { startDate: day.start, endDate: day.end } };
    const [steps, activeKcal, sleepMinutes] = await Promise.all([
      readMetric(async () => metric((await queryStatisticsForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], { unit: 'count', filter })).sumQuantity?.quantity)),
      readMetric(async () => metric((await queryStatisticsForQuantity('HKQuantityTypeIdentifierActiveEnergyBurned', ['cumulativeSum'], { unit: 'kcal', filter })).sumQuantity?.quantity)),
      readMetric(async () => {
        const samples = await queryCategorySamples('HKCategoryTypeIdentifierSleepAnalysis', { limit: 0, filter: { date: { startDate: sleepWindow.start, endDate: sleepWindow.end } } });
        return sleepMetric(samples.filter(s => [1, 3, 4, 5].includes(s.value)).map(s => ({ start: s.startDate.getTime(), end: s.endDate.getTime(), source: s.sourceRevision?.source.bundleIdentifier ?? 'unknown' })), sleepWindow, source);
      }),
    ]);
    return { provider: 'healthkit', steps, activeKcal, sleepMinutes, capturedAt: new Date().toISOString() };
  },
};
