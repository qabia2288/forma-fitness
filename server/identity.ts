import { createClient } from "@supabase/supabase-js";
import { supabaseUrl, supabasePublishableKey } from "../src/auth/config.ts";
const client = createClient(supabaseUrl, supabasePublishableKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
export class IdentityError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export function verificationError(error: { status?: number } | null) {
  const status = error?.status;
  const unavailable = status === 0 || status === 429 || (status ?? 0) >= 500;
  return new IdentityError(unavailable ? 503 : 401, unavailable
    ? "Сервис проверки сессии временно недоступен. Нажмите «Повторить»."
    : "Сессия истекла. Войдите снова.");
}
export async function identity(authorization: string | undefined, expected: string | undefined) {
  if (!authorization) {
    if (expected !== "guest") throw new IdentityError(401, "Войдите в аккаунт");
    return { id: "guest", name: undefined };
  }
  if (!authorization.startsWith("Bearer ")) throw new IdentityError(401, "Неверная сессия");
  const { data, error } = await client.auth.getUser(authorization.slice(7));
  if (error || !data.user) {
    throw verificationError(error);
  }
  if (expected !== data.user.id) throw new IdentityError(409, "Аккаунт изменился. Обновите страницу.");
  // Metadata is display-only. Only the verified ID selects a database.
  return { id: data.user.id, name: typeof data.user.user_metadata.name === "string" ? data.user.user_metadata.name : undefined };
}
