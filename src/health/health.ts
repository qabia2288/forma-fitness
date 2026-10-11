import type { HealthAdapter } from './types';
// Metro selects .ios.ts/.android.ts on devices; unsupported fallback for web.
export const health: HealthAdapter = {
  async authorize() { return false; },
  async read() { throw new Error('Health доступен только в нативной сборке iOS/Android'); },
};
