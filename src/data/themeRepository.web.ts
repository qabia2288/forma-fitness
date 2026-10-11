import { parseThemeMode, type ThemeMode } from "../theme/palette";

const KEY = "forma-theme-v1";

export function initialTheme(): ThemeMode {
  try { return parseThemeMode(localStorage.getItem(KEY)); }
  catch { return "dark"; }
}

export async function loadTheme(): Promise<ThemeMode> {
  return parseThemeMode(localStorage.getItem(KEY));
}

export async function saveTheme(mode: ThemeMode): Promise<void> {
  localStorage.setItem(KEY, mode);
}
