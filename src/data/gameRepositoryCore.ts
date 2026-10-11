import { writeTransaction } from "./database";

const BEST_KEY = "mini-game-rhythm-best";

function parseBest(payload: string | undefined): number {
  if (!payload) return 0;
  try {
    const value = JSON.parse(payload)?.best;
    return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  } catch {
    return 0;
  }
}

export async function loadMiniGameBest(): Promise<number> {
  let best = 0;
  await writeTransaction(async (tx) => {
    const row = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM settings WHERE key=?",
      BEST_KEY,
    );
    best = parseBest(row?.payload);
  });
  return best;
}

export async function saveMiniGameBest(score: number): Promise<number> {
  if (!Number.isFinite(score) || score < 0 || score > 1_000_000)
    throw new Error("Рекорд игры должен быть от 0 до 1 000 000");
  let best = Math.floor(score);
  await writeTransaction(async (tx) => {
    const row = await tx.getFirstAsync<{ payload: string }>(
      "SELECT payload FROM settings WHERE key=?",
      BEST_KEY,
    );
    best = Math.max(parseBest(row?.payload), Math.floor(score));
    await tx.runAsync(
      "INSERT INTO settings(key,payload) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload",
      BEST_KEY,
      JSON.stringify({ best }),
    );
  });
  return best;
}
