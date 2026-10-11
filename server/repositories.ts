import { createHash } from "node:crypto";
import { join } from "node:path";
import { codeLoader } from "../tests/loadCode.ts";

export function repositoryPool(directory: string, legacyDatabase?: string) {
  const cache = new Map<string, Promise<Record<string, (...args: any[]) => Promise<any>>>>();
  return function repositories(scope: string, name?: string) {
    let graph = cache.get(scope);
    if (!graph) {
      graph = (async () => {
        const file = scope === "guest" && legacyDatabase
          ? legacyDatabase
          : join(directory, `diary-${createHash("sha256").update(scope).digest("hex")}.sqlite`);
        const load = codeLoader(file);
        const scopeModule = await load<typeof import("../src/auth/dataScope")>("../src/auth/dataScope.ts");
        scopeModule.setDataScope(scope);
        const modules = await Promise.all([
          load<Record<string, (...args: any[]) => Promise<any>>>("../src/data/database.ts"),
          load<Record<string, (...args: any[]) => Promise<any>>>("../src/data/diaryRepository.ts"),
          load<Record<string, (...args: any[]) => Promise<any>>>("../src/data/fitnessRepository.ts"),
          load<Record<string, (...args: any[]) => Promise<any>>>("../src/data/gameRepository.ts"),
          load<Record<string, (...args: any[]) => Promise<any>>>("../src/data/workoutPlansRepository.ts"),
          load<Record<string, (...args: any[]) => Promise<any>>>("../src/data/rushRepository.ts"),
        ]);
        const result = Object.assign({}, ...modules);
        if (name) {
          const summary = await result.loadFitness();
          if (!summary.preferences.name && !summary.preferences.onboarded)
            await result.savePreferences({ ...summary.preferences, name: name.slice(0, 40), onboarded: true });
        }
        return result;
      })().catch((error) => { cache.delete(scope); throw error; });
      cache.set(scope, graph);
    }
    return graph;
  };
}
