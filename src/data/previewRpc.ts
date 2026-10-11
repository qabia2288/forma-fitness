// Development-only web preview transport. Native builds use SQLite repositories.
import { supabase } from "../auth/supabase";
import { getDataScope, getScopeGeneration, sessionInvalid } from "../auth/dataScope";
export async function rpc<T>(method: string, ...args: unknown[]): Promise<T> {
  const generation = getScopeGeneration();
  const scope = getDataScope();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (generation !== getScopeGeneration()) throw new Error('Аккаунт изменился');
  if ((data.session?.user.id ?? 'guest') !== scope) throw new Error('Сессия обновляется. Повторите действие.');
  const response = await fetch('/api/preview', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forma-Account': scope, ...(data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}) }, body: JSON.stringify({ method, args }) });
  const body = await response.json();
  if (generation !== getScopeGeneration()) throw new Error('Аккаунт изменился');
  if (response.status === 401 || response.status === 409) sessionInvalid();
  if (!response.ok) throw new Error(body.error ?? 'Не удалось сохранить данные');
  return body.result as T;
}
