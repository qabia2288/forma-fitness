import { createServer } from "node:http";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { repositoryPool } from "../server/repositories.ts";
import { identity, IdentityError } from "../server/identity.ts";
await mkdir(resolve("preview/private"), { recursive: true, mode: 0o700 });
const repositories = repositoryPool(resolve("preview/private"), resolve("preview/local-preview.db"));
const allowed = [
  "loadActive",
  "startWorkout",
  "matterBalance",
  "saveSet",
  "finishWorkout",
  "loadRealm",
  "applyHealth",
  "saveManualActivity",
  "addWater",
  "addMeal",
  "editMeal",
  "deleteEntry",
  "saveCheckIn",
  "saveGoals",
  "saveSleepSource",
  "clearActivity",
  "loadFitness",
  "savePreferences",
  "saveWeight",
  "deleteWeight",
  "loadMiniGameBest",
  "saveMiniGameBest",
  "changeSet",
  "setRest",
  "selectExercise",
  "cancelEmptyWorkout",
];
const root = resolve(".preview");
const portFlag = process.argv.indexOf("--port");
const hostFlag = process.argv.indexOf("--host");
const port = portFlag >= 0 ? Number(process.argv[portFlag + 1]) : 8082;
const host = hostFlag >= 0 ? process.argv[hostFlag + 1] : "127.0.0.1";
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".ttf": "font/ttf",
  ".json": "application/json",
  ".ico": "image/x-icon",
};
createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
    if (pathname === "/api/qa-screenshot" && req.method === "POST") {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of req) {
        const value = Buffer.from(chunk);
        size += value.length;
        if (size > 5000000) throw new Error("Слишком большой скриншот");
        chunks.push(value);
      }
      await writeFile("design-qa-implementation.png", Buffer.concat(chunks));
      res.writeHead(204, { "Access-Control-Allow-Origin": "*" });
      res.end();
      return;
    }
    if (pathname === "/api/preview") {
      if (req.method !== "POST") {
        res.writeHead(405);
        res.end();
        return;
      }
      if (
        req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host
      ) {
        res.writeHead(403);
        res.end();
        return;
      }
      const account = await identity(req.headers.authorization, typeof req.headers['x-forma-account'] === 'string' ? req.headers['x-forma-account'] : undefined);
      const modules = await repositories(account.id, account.name);
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 100000) throw new Error("Слишком большой запрос");
      }
      const { method, args } = JSON.parse(body);
      if (!allowed.includes(method) || !Array.isArray(args))
        throw new Error("Неизвестное действие");
      const result = await modules[method](...args);
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ result: result ?? null }));
      return;
    }
    const file = resolve(
      root,
      "." + decodeURIComponent(pathname === "/" ? "/index.html" : pathname),
    );
    if (!file.startsWith(root + sep)) throw new Error("Неверный путь");
    const info = await stat(file);
    if (!info.isFile()) throw new Error("Не найдено");
    res.writeHead(200, {
      "Content-Type": mime[extname(file)] ?? "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(await readFile(file));
  } catch (e) {
    res.writeHead(e instanceof IdentityError ? e.status : 400, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(
      JSON.stringify({ error: e instanceof Error ? e.message : "Ошибка" }),
    );
  }
}).listen(port, host, () =>
  console.log(`Local preview listening on ${host}:${port}; development data only.`),
);
