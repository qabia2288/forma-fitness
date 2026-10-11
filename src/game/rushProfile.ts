export const RUSH_STYLES = [
  { id: "lime", name: "Лайм", color: "#D0F75B", required: 0 },
  { id: "ice", name: "Лёд", color: "#81DDFB", required: 15 },
  { id: "ember", name: "Закат", color: "#FFA980", required: 40 },
] as const;
export type RushStyle = (typeof RUSH_STYLES)[number]["id"];
export interface RushProfile {
  best: number;
  delivered: number;
  rounds: number;
  style: RushStyle;
  lastRoundId: string;
}
export type RushResult = { id: string; score: number; delivered: number };
export const initialRushProfile = (): RushProfile => ({ best: 0, delivered: 0, rounds: 0, style: "lime", lastRoundId: "" });
const safeNumber = (value: unknown, max: number) => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0;
export function parseRushProfile(raw: string | null | undefined): RushProfile {
  try {
    const data = JSON.parse(raw ?? "null");
    if (!data || typeof data !== "object") return initialRushProfile();
    const delivered = safeNumber(data.delivered, 1_000_000_000);
    const style = RUSH_STYLES.find((s) => s.id === data.style && s.required <= delivered)?.id ?? "lime";
    return {
      best: safeNumber(data.best, 1_000_000), delivered, rounds: safeNumber(data.rounds, 100_000_000), style,
      lastRoundId: typeof data.lastRoundId === "string" ? data.lastRoundId.slice(0, 100) : "",
    };
  } catch { return initialRushProfile(); }
}
export function applyRushResult(profile: RushProfile, result: RushResult): RushProfile {
  if (!result.id || result.id.length > 100 || !Number.isInteger(result.score) || result.score < 0 || result.score > 1_000_000 || !Number.isInteger(result.delivered) || result.delivered < 0 || result.delivered > 10_000) {
    throw new Error("Не удалось проверить результат игры");
  }
  if (profile.lastRoundId === result.id) return profile;
  return { ...profile, best: Math.max(profile.best, result.score), delivered: profile.delivered + result.delivered, rounds: profile.rounds + 1, lastRoundId: result.id };
}
export function applyRushStyle(profile: RushProfile, style: RushStyle): RushProfile {
  const choice = RUSH_STYLES.find((s) => s.id === style);
  if (!choice || choice.required > profile.delivered) throw new Error("Этот стиль ещё не открыт");
  return { ...profile, style };
}
