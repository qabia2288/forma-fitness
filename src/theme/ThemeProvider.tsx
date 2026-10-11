import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Appearance, Platform } from "react-native";
import { initialTheme, loadTheme, saveTheme } from "../data/themeRepository";
import { palettes, type Palette, type ThemeMode } from "./palette";

type ThemeContextValue = {
  mode: ThemeMode;
  colors: Palette;
  ready: boolean;
  saving: boolean;
  error: string | null;
  changeTheme(mode: ThemeMode): Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(initialTheme);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const writing = useRef(false);

  useEffect(() => {
    let mounted = true;
    void loadTheme()
      .then((saved) => { if (mounted) setMode(saved); })
      .catch(() => { if (mounted) setError("Не удалось загрузить тему. Выбери её ещё раз."); })
      .finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") {
      document.documentElement.style.colorScheme = mode;
      document.body.style.backgroundColor = palettes[mode].bg;
    } else {
      Appearance.setColorScheme(mode);
    }
  }, [mode]);

  const changeTheme = useCallback(async (next: ThemeMode) => {
    if (writing.current || !ready) return;
    writing.current = true;
    setMode(next);
    setSaving(true);
    setError(null);
    try { await saveTheme(next); }
    catch { setError("Тема изменена, но выбор не сохранился. Нажми на нужную тему ещё раз."); }
    finally { writing.current = false; setSaving(false); }
  }, [ready]);

  const value = useMemo(() => ({ mode, colors: palettes[mode], ready, saving, error, changeTheme }), [mode, ready, saving, error, changeTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("ThemeProvider is missing");
  return value;
}
