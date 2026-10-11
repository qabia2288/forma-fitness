import { writeTransaction } from "./database";
import { applyRushResult, applyRushStyle, parseRushProfile, type RushProfile, type RushResult, type RushStyle } from "../game/rushProfile";
const KEY = "mini-game-gym-rush-v1";
async function update(change?: (profile: RushProfile) => RushProfile): Promise<RushProfile> {
  let result = parseRushProfile(null);
  await writeTransaction(async (tx) => {
    const row = await tx.getFirstAsync<{ payload: string }>("SELECT payload FROM settings WHERE key=?", KEY);
    result = parseRushProfile(row?.payload);
    if (change) {
      result = change(result);
      await tx.runAsync("INSERT INTO settings(key,payload) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload", KEY, JSON.stringify(result));
    }
  });
  return result;
}
export const loadRushProfile = () => update();
export const saveRushResult = (result: RushResult) => update((profile) => applyRushResult(profile, result));
export const saveRushStyle = (style: RushStyle) => update((profile) => applyRushStyle(profile, style));
