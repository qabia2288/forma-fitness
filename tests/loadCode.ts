import fs from 'node:fs';
import { URL } from 'node:url';
import ts from 'typescript';
import { randomUUID } from 'node:crypto';
// Transpile the real repository graph; use the Node SQLite platform bridge.
export function codeLoader(databasePath?: string) {
  const urls = new Map<string, string>();
  const salt = randomUUID();
  function build(url: URL): string {
    const cached = urls.get(url.href); if (cached) return cached;
    let js = ts.transpileModule(fs.readFileSync(url, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    js = js.replace(/from\s+(['"])([^'"]+)\1/g, (full, _quote, specifier: string) => {
      let target = specifier;
      if (specifier === 'expo-sqlite' || specifier === './sqliteDriver') {
        const bridge = new URL('./sqlite-node.ts', import.meta.url).href;
        target = databasePath
          ? 'data:text/javascript;base64,' + Buffer.from(`import { openDatabaseAt } from ${JSON.stringify(bridge)}; export const openDatabaseAsync = () => openDatabaseAt(${JSON.stringify(databasePath)});`).toString('base64')
          : bridge;
      }
      else if (specifier === 'expo-crypto') target = 'node:crypto';
      else if (specifier.startsWith('.')) target = build(new URL(specifier.endsWith('.ts') ? specifier : `${specifier}.ts`, url));
      return `from ${JSON.stringify(target)}`;
    });
    const output = 'data:text/javascript;base64,' + Buffer.from(`${js}\n// ${salt}\n//# sourceURL=${url.pathname}`).toString('base64');
    urls.set(url.href, output); return output;
  }
  return async <T>(relativePath: string): Promise<T> => import(build(new URL(relativePath, import.meta.url))) as Promise<T>;
}
