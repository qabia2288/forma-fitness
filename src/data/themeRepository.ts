import { database, writeTransaction } from "./database";
import { parseThemeMode, type ThemeMode } from "../theme/palette";

const KEY = "appearance-theme-v1";

export const initialTheme = (): ThemeMode => "dark";

export async function loadTheme(): Promise<ThemeMode> {
  const row = await (await database("guest")).getFirstAsync<{ payload: string }>(
    "SELECT payload FROM settings WHERE key=?", KEY,
  );
  return parseThemeMode(row?.payload);
}

export async function saveTheme(mode: ThemeMode): Promise<void> {
  await writeTransaction(async (tx) => {
    await tx.runAsync(
      "INSERT INTO settings(key,payload) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload",
      KEY, mode,
    );
  }, "guest");
}
