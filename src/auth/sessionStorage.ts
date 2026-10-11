import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";

// SecureStore has a per-value size limit on some devices. Store small chunks,
// committing the index last so an interrupted write cannot expose a partial session.
type Index = { version: string; count: number };
async function index(key: string): Promise<Index | null> {
  const value = await SecureStore.getItemAsync(key);
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Index;
    return /^[a-zA-Z0-9-]+$/.test(parsed.version) && Number.isInteger(parsed.count) && parsed.count > 0 && parsed.count < 100 ? parsed : null;
  } catch { return null; }
}
async function removeChunks(key: string, value: Index | null) {
  if (value) await Promise.all(Array.from({ length: value.count }, (_, i) => SecureStore.deleteItemAsync(`${key}.${value.version}.${i}`)));
}
export const sessionStorage = {
  async getItem(key: string) {
    const value = await index(key);
    if (!value) return null;
    const chunks = await Promise.all(Array.from({ length: value.count }, (_, i) => SecureStore.getItemAsync(`${key}.${value.version}.${i}`)));
    return chunks.some(chunk => chunk === null) ? null : chunks.join("");
  },
  async setItem(key: string, text: string) {
    const old = await index(key);
    const value = { version: Crypto.randomUUID(), count: Math.ceil(text.length / 450) };
    if (value.count >= 100) throw new Error("Слишком большая сессия");
    await Promise.all(Array.from({ length: value.count }, (_, i) => SecureStore.setItemAsync(`${key}.${value.version}.${i}`, text.slice(i * 450, (i + 1) * 450))));
    await SecureStore.setItemAsync(key, JSON.stringify(value));
    await removeChunks(key, old);
  },
  async removeItem(key: string) {
    const old = await index(key);
    await SecureStore.deleteItemAsync(key);
    await removeChunks(key, old);
  },
};
