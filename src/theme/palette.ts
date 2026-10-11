export type ThemeMode = "light" | "dark";

export const darkColors = {
  bg: "#090B10",
  paper: "#141820",
  ink: "#F3F5FA",
  muted: "#A3AEC2",
  line: "#2B3342",
  green: "#83B4FF",
  lime: "#C7DDFF",
  soft: "#1A2B44",
  blue: "#1B304B",
  warm: "#36251F",
  red: "#FF9AA5",
  coral: "#FFAA91",
  onAccent: "#091525",
  successBg: "#17382C",
  success: "#8ED5BD",
  errorBg: "#3A2029",
};

export type Palette = typeof darkColors;

export const lightColors: Palette = {
  bg: "#F5F7FB",
  paper: "#FFFFFF",
  ink: "#162238",
  muted: "#5C6B80",
  line: "#DCE3ED",
  green: "#245FD6",
  lime: "#DBE8FF",
  soft: "#EAF1FF",
  blue: "#E8F2FD",
  warm: "#FFF0E8",
  red: "#BA3047",
  coral: "#A94724",
  onAccent: "#FFFFFF",
  successBg: "#E4F4EC",
  success: "#176348",
  errorBg: "#FFEBEF",
};

export const palettes = { dark: darkColors, light: lightColors };
export const parseThemeMode = (value: unknown): ThemeMode =>
  value === "light" ? "light" : "dark";
